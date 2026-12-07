import { json, readJson, corsHeaders } from '../lib/http.js';
import { uuid, nowIso } from '../lib/crypto.js';
import { requireAdmin } from '../lib/session.js';
import { audit } from '../lib/audit.js';
import { sendEmail, invoiceEmailHtml, formatBRL, formatDateBR, ownerCopyEmails, mergeCcEmails } from '../lib/email.js';
import { parsePagination, paginationMeta } from '../lib/pagination.js';
import { invoicePdfFilename } from '../lib/invoice-files.js';
import {
  loadInvoice,
  calcTotals,
  generateInvoicePdfBytes,
  generateInvoiceHtml as generateInvoiceHtmlBytes,
  createInvoice,
  emitInvoice,
  autoPixCode,
} from '../lib/invoice-service.js';

function bytesToBase64(bytes) {
  const arr = new Uint8Array(bytes);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < arr.length; i += chunk) {
    binary += String.fromCharCode(...arr.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function invoiceDto(row, items = []) {
  return {
    id: row.id,
    number: row.number,
    clientId: row.client_id,
    clientName: row.client_name,
    status: row.status,
    issueDate: row.issue_date,
    dueDate: row.due_date,
    subtotalCents: row.subtotal_cents,
    totalCents: row.total_cents,
    paymentLink: row.payment_link,
    pixAuto: Boolean(row.pix_auto),
    contractId: row.contract_id || null,
    kind: row.kind || 'avulsa',
    billingCycle: row.billing_cycle ?? null,
    notes: row.notes,
    nfseId: row.nfse_id || null,
    nfseNumber: row.nfse_number || null,
    // Fatura emitida sem NFS-e: pendente, a menos que a nota tenha sido dispensada.
    nfseStatus: row.nfse_id
      ? 'vinculada'
      : !['enviada', 'paga', 'atrasada'].includes(row.status)
        ? null
        : row.nfse_waived_at
          ? 'dispensada'
          : 'pendente',
    nfseWaivedAt: row.nfse_waived_at || null,
    nfseWaivedReason: row.nfse_waived_reason || null,
    hasPdf: !!row.pdf_key,
    sentAt: row.sent_at,
    paidAt: row.paid_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items: items.map((i) => ({
      id: i.id,
      description: i.description,
      quantity: i.quantity,
      unitPriceCents: i.unit_price_cents,
      lineTotalCents: Math.round(i.quantity * i.unit_price_cents),
    })),
  };
}

function normalizeInvoiceItems(bodyItems) {
  return bodyItems.map((item, idx) => ({
    description: String(item.description || '').trim(),
    quantity: parseFloat(item.quantity) || 1,
    unit_price_cents: Math.round(parseFloat(item.unitPriceCents ?? item.unit_price_cents) || 0),
    sort_order: idx,
  }));
}

function htmlResponse(html, origin) {
  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      ...corsHeaders(origin),
    },
  });
}

function pdfResponse(bytes, filename, origin, inline = false) {
  const disposition = inline ? 'inline' : 'attachment';
  return new Response(bytes, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${disposition}; filename="${filename}"`,
      ...corsHeaders(origin),
    },
  });
}

export async function handleAdminInvoices(request, env, origin, path) {
  if (!path.startsWith('/admin/invoices')) return null;

  const session = await requireAdmin(env.DB, request);
  if (!session) return json({ error: 'Não autenticado.' }, 401, origin);
  const ip = request.headers.get('CF-Connecting-IP') || '';

  if (path === '/admin/invoices' && request.method === 'GET') {
    const url = new URL(request.url);
    const clientId = url.searchParams.get('clientId');
    const status = url.searchParams.get('status');
    const { page, limit, offset } = parsePagination(url);

    let countQuery = `SELECT COUNT(*) as total FROM invoices i WHERE 1=1`;
    let query = `SELECT i.*, c.legal_name as client_name, n.id AS nfse_id, n.number AS nfse_number
                 FROM invoices i JOIN clients c ON c.id = i.client_id
                 LEFT JOIN nfse_documents n ON n.invoice_id = i.id
                 WHERE 1=1`;
    const binds = [];

    if (clientId) {
      countQuery += ' AND i.client_id = ?';
      query += ' AND i.client_id = ?';
      binds.push(clientId);
    }
    if (status) {
      countQuery += ' AND i.status = ?';
      query += ' AND i.status = ?';
      binds.push(status);
    }

    query += ' ORDER BY i.created_at DESC LIMIT ? OFFSET ?';
    const countRow = binds.length
      ? await env.DB.prepare(countQuery).bind(...binds).first()
      : await env.DB.prepare(countQuery).first();

    const listBinds = [...binds, limit, offset];
    const { results } = await env.DB.prepare(query).bind(...listBinds).all();

    return json(
      {
        invoices: results.map((r) => invoiceDto(r)),
        pagination: paginationMeta(page, limit, countRow.total),
      },
      200,
      origin
    );
  }

  if (path === '/admin/invoices' && request.method === 'POST') {
    const body = await readJson(request);
    if (!body?.clientId || !body?.dueDate || !Array.isArray(body.items) || body.items.length === 0) {
      return json({ error: 'Cliente, vencimento e itens são obrigatórios.' }, 400, origin);
    }
    const client = await env.DB.prepare('SELECT id FROM clients WHERE id = ? AND status = ?')
      .bind(body.clientId, 'active')
      .first();
    if (!client) return json({ error: 'Cliente não encontrado.' }, 404, origin);

    try {
      const id = await createInvoice(env, {
        clientId: body.clientId,
        items: body.items,
        dueDate: body.dueDate,
        issueDate: body.issueDate,
        paymentLink: body.paymentLink,
        autoPix: body.autoPix === true,
        notes: body.notes,
        contractId: body.contractId || null,
        actor: { role: 'admin', id: session.admin_id, ip },
      });
      const loaded = await loadInvoice(env.DB, id);
      return json({ invoice: invoiceDto(loaded.row, loaded.items) }, 201, origin);
    } catch (err) {
      return json({ error: err.message }, err.status || 500, origin);
    }
  }

  if (path === '/admin/invoices/preview' && request.method === 'POST') {
    const body = await readJson(request);
    if (!body?.clientId || !body?.dueDate || !Array.isArray(body.items) || body.items.length === 0) {
      return json({ error: 'Cliente, vencimento e itens são obrigatórios.' }, 400, origin);
    }

    const client = await env.DB.prepare('SELECT * FROM clients WHERE id = ? AND status = ?')
      .bind(body.clientId, 'active')
      .first();
    if (!client) return json({ error: 'Cliente não encontrado.' }, 404, origin);

    const items = normalizeInvoiceItems(body.items);
    if (items.some((i) => !i.description || i.unit_price_cents < 0)) {
      return json({ error: 'Itens inválidos.' }, 400, origin);
    }

    const { total } = calcTotals(items);
    const issueDate = body.issueDate || nowIso().slice(0, 10);
    const previewRow = {
      client_name: client.legal_name,
      cnpj_formatted: client.cnpj_formatted,
      cnpj_last4: client.cnpj_last4,
      contact_phone: client.contact_phone,
      address_street: client.address_street,
      address_number: client.address_number,
      address_complement: client.address_complement,
      address_neighborhood: client.address_neighborhood,
      address_city: client.address_city,
      address_state: client.address_state,
      address_zip: client.address_zip,
      number: 'PRÉVIA',
      issue_date: issueDate,
      due_date: body.dueDate,
      total_cents: total,
      payment_link:
        body.paymentLink === 'auto'
          ? await autoPixCode(env, { number: 'PREVIA', totalCents: total })
          : body.paymentLink?.trim() || null,
      notes: body.notes?.trim() || null,
    };

    const html = await generateInvoiceHtmlBytes(env, previewRow, items);
    return htmlResponse(html, origin);
  }

  const previewMatch = path.match(/^\/admin\/invoices\/([^/]+)\/preview$/);
  if (previewMatch && request.method === 'GET') {
    const invoiceId = previewMatch[1];
    const loaded = await loadInvoice(env.DB, invoiceId);
    if (!loaded) return json({ error: 'Fatura não encontrada.' }, 404, origin);
    if (loaded.row.status !== 'rascunho') {
      return json({ error: 'Somente rascunhos podem ser visualizados como prévia.' }, 400, origin);
    }

    const html = await generateInvoiceHtmlBytes(env, loaded.row, loaded.items);
    return htmlResponse(html, origin);
  }

  const emitMatch = path.match(/^\/admin\/invoices\/([^/]+)\/emit$/);
  if (emitMatch && request.method === 'POST') {
    try {
      const updated = await emitInvoice(env, emitMatch[1], { actor: { role: 'admin', id: session.admin_id, ip } });
      return json({ invoice: invoiceDto(updated.row, updated.items) }, 200, origin);
    } catch (err) {
      return json({ error: err.message }, err.status || 500, origin);
    }
  }

  // Dispensar (ou voltar a exigir) a NFS-e da fatura. Exige confirmação explícita.
  const waiverMatch = path.match(/^\/admin\/invoices\/([^/]+)\/nfse-waiver$/);
  if (waiverMatch && request.method === 'POST') {
    const invoiceId = waiverMatch[1];
    const body = (await readJson(request)) || {};
    const row = await env.DB.prepare('SELECT * FROM invoices WHERE id = ?').bind(invoiceId).first();
    if (!row) return json({ error: 'Fatura não encontrada.' }, 404, origin);
    const waive = body.waive === true;
    if (waive) {
      if (body.confirm !== true) return json({ error: 'Confirme que esta fatura não terá NFS-e.' }, 400, origin);
      const linked = await env.DB.prepare('SELECT number FROM nfse_documents WHERE invoice_id = ?').bind(invoiceId).first();
      if (linked) return json({ error: `Esta fatura já tem a NFS-e ${linked.number} vinculada.` }, 409, origin);
    }
    const reason = waive ? String(body.reason || '').trim().slice(0, 300) || null : null;
    await env.DB.prepare('UPDATE invoices SET nfse_waived_at = ?, nfse_waived_reason = ?, updated_at = ? WHERE id = ?')
      .bind(waive ? nowIso() : null, reason, nowIso(), invoiceId)
      .run();
    await audit(env.DB, {
      actorRole: 'admin',
      actorId: session.admin_id,
      action: waive ? 'invoice_nfse_waived' : 'invoice_nfse_waiver_removed',
      resourceType: 'invoice',
      resourceId: invoiceId,
      ip,
      metadata: { reason },
    });
    const loaded = await loadInvoice(env.DB, invoiceId);
    return json({ invoice: invoiceDto(loaded.row, loaded.items) }, 200, origin);
  }

  const statusMatch = path.match(/^\/admin\/invoices\/([^/]+)\/status$/);
  if (statusMatch && request.method === 'PATCH') {
    const invoiceId = statusMatch[1];
    const body = await readJson(request);
    const allowed = ['rascunho', 'enviada', 'paga', 'atrasada', 'cancelada'];
    if (!allowed.includes(body?.status)) {
      return json({ error: 'Status inválido.' }, 400, origin);
    }

    const row = await env.DB.prepare('SELECT * FROM invoices WHERE id = ?').bind(invoiceId).first();
    if (!row) return json({ error: 'Fatura não encontrada.' }, 404, origin);

    const paidAt = body.status === 'paga' ? nowIso() : row.paid_at;
    await env.DB.prepare(`UPDATE invoices SET status = ?, paid_at = ?, updated_at = ? WHERE id = ?`)
      .bind(body.status, paidAt, nowIso(), invoiceId)
      .run();

    await audit(env.DB, {
      actorRole: 'admin',
      actorId: session.admin_id,
      action: 'invoice_status_changed',
      resourceType: 'invoice',
      resourceId: invoiceId,
      ip,
      metadata: { status: body.status },
    });

    const loaded = await loadInvoice(env.DB, invoiceId);
    return json({ invoice: invoiceDto(loaded.row, loaded.items) }, 200, origin);
  }

  const pdfMatch = path.match(/^\/admin\/invoices\/([^/]+)\/pdf$/);
  if (pdfMatch && request.method === 'GET') {
    const invoiceId = pdfMatch[1];
    const row = await env.DB.prepare('SELECT pdf_key, number FROM invoices WHERE id = ?').bind(invoiceId).first();
    if (!row?.pdf_key) return json({ error: 'PDF não disponível.' }, 404, origin);
    const obj = await env.PDFS.get(row.pdf_key);
    if (!obj) return json({ error: 'PDF não encontrado.' }, 404, origin);
    const bytes = await obj.arrayBuffer();
    return pdfResponse(bytes, invoicePdfFilename(row.number), origin, false);
  }

  const match = path.match(/^\/admin\/invoices\/([^/]+)$/);
  if (match) {
    const invoiceId = match[1];
    if (request.method === 'GET') {
      const loaded = await loadInvoice(env.DB, invoiceId);
      if (!loaded) return json({ error: 'Fatura não encontrada.' }, 404, origin);
      return json({ invoice: invoiceDto(loaded.row, loaded.items) }, 200, origin);
    }

    if (request.method === 'PUT') {
      const body = await readJson(request);
      const loaded = await loadInvoice(env.DB, invoiceId);
      if (!loaded) return json({ error: 'Fatura não encontrada.' }, 404, origin);
      if (!['rascunho'].includes(loaded.row.status)) {
        return json({ error: 'Somente rascunhos podem ser editados.' }, 400, origin);
      }

      if (Array.isArray(body.items) && body.items.length > 0) {
        await env.DB.prepare('DELETE FROM invoice_items WHERE invoice_id = ?').bind(invoiceId).run();
        const items = body.items.map((item, idx) => ({
          description: String(item.description || '').trim(),
          quantity: parseFloat(item.quantity) || 1,
          unit_price_cents: Math.round(parseFloat(item.unitPriceCents ?? item.unit_price_cents) || 0),
          sort_order: idx,
        }));
        for (const item of items) {
          await env.DB.prepare(
            `INSERT INTO invoice_items (id, invoice_id, description, quantity, unit_price_cents, sort_order) VALUES (?, ?, ?, ?, ?, ?)`
          )
            .bind(uuid(), invoiceId, item.description, item.quantity, item.unit_price_cents, item.sort_order)
            .run();
        }
        const { subtotal, total } = calcTotals(items);
        await env.DB.prepare(
          `UPDATE invoices SET subtotal_cents = ?, total_cents = ?, due_date = ?, payment_link = ?, notes = ?, updated_at = ? WHERE id = ?`
        )
          .bind(
            subtotal,
            total,
            body.dueDate || loaded.row.due_date,
            body.paymentLink?.trim() ?? loaded.row.payment_link,
            body.notes?.trim() ?? loaded.row.notes,
            nowIso(),
            invoiceId
          )
          .run();
      }

      const updated = await loadInvoice(env.DB, invoiceId);
      return json({ invoice: invoiceDto(updated.row, updated.items) }, 200, origin);
    }

    if (request.method === 'DELETE') {
      const loaded = await loadInvoice(env.DB, invoiceId);
      if (!loaded) return json({ error: 'Fatura não encontrada.' }, 404, origin);
      if (loaded.row.status !== 'rascunho') {
        return json({ error: 'Somente faturas não enviadas podem ser excluídas.' }, 400, origin);
      }

      if (loaded.row.pdf_key) {
        await env.PDFS.delete(loaded.row.pdf_key);
      }

      await env.DB.prepare('DELETE FROM invoices WHERE id = ?').bind(invoiceId).run();

      await audit(env.DB, {
        actorRole: 'admin',
        actorId: session.admin_id,
        action: 'invoice_deleted',
        resourceType: 'invoice',
        resourceId: invoiceId,
        ip,
        metadata: { number: loaded.row.number },
      });

      return json({ ok: true }, 200, origin);
    }
  }

  return null;
}
