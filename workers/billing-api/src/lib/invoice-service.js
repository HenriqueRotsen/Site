// Criação e emissão de faturas, compartilhadas pela tela do admin, pelo fluxo
// "contrato assinado -> cobranças" e pelo agendador (cron).
import { uuid, nowIso } from './crypto.js';
import { audit } from './audit.js';
import { generateInvoicePdf, sha256Bytes } from './pdf.js';
import { buildInvoiceHtml } from './invoice-template.js';
import { deliverEmail, invoiceEmailHtml, formatBRL, formatDateBR, ownerCopyEmails, mergeCcEmails } from './email.js';
import { invoicePdfFilename } from './invoice-files.js';
import { resolveIssuer, issuerForInvoice } from './issuer.js';
import { buildPixPayload, cityFromCityUf } from './pix.js';

export async function nextInvoiceNumber(db) {
  const year = new Date().getFullYear();
  const row = await db.prepare('SELECT last_number FROM invoice_sequences WHERE year = ?').bind(year).first();
  let next = 1;
  if (row) {
    next = row.last_number + 1;
    await db.prepare('UPDATE invoice_sequences SET last_number = ? WHERE year = ?').bind(next, year).run();
  } else {
    await db.prepare('INSERT INTO invoice_sequences (year, last_number) VALUES (?, ?)').bind(year, next).run();
  }
  return `NF-${year}-${String(next).padStart(4, '0')}`;
}

export async function loadInvoice(db, id) {
  const row = await db
    .prepare(
      `SELECT i.*, c.legal_name as client_name, c.cnpj_last4, c.cnpj_formatted, c.billing_email, c.contact_phone,
              c.address_street, c.address_number, c.address_complement, c.address_neighborhood,
              c.address_city, c.address_state, c.address_zip
       FROM invoices i JOIN clients c ON c.id = i.client_id WHERE i.id = ?`
    )
    .bind(id)
    .first();
  if (!row) return null;
  const { results: items } = await db
    .prepare('SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY sort_order')
    .bind(id)
    .all();
  return { row, items };
}

export function calcTotals(items) {
  const subtotal = items.reduce((sum, i) => sum + Math.round(i.quantity * i.unit_price_cents), 0);
  return { subtotal, total: subtotal };
}

export function clientAddressFromRow(row) {
  const zip = String(row.address_zip || '').replace(/\D/g, '');
  const zipFormatted = zip.length === 8 ? `${zip.slice(0, 5)}-${zip.slice(5)}` : null;
  const parts = [
    row.address_street,
    row.address_number ? `nº ${row.address_number}` : null,
    row.address_complement,
    row.address_neighborhood,
    row.address_city && row.address_state ? `${row.address_city} - ${row.address_state}` : row.address_city,
    zipFormatted,
  ].filter(Boolean);
  return parts.join(', ');
}

export async function invoiceTemplateData(env, row, items) {
  const profile = await resolveIssuer(env, env.DB);
  return {
    issuer: issuerForInvoice(profile),
    clientName: row.client_name,
    clientCnpj: row.cnpj_formatted || null,
    clientPhone: row.contact_phone,
    clientAddress: clientAddressFromRow(row),
    invoiceNumber: row.number,
    issueDate: row.issue_date,
    dueDate: row.due_date,
    items,
    totalCents: row.total_cents,
    paymentLink: row.payment_link,
    notes: row.notes,
  };
}

export async function generateInvoicePdfBytes(env, row, items) {
  return generateInvoicePdf(env, await invoiceTemplateData(env, row, items));
}

export async function generateInvoiceHtml(env, row, items) {
  return buildInvoiceHtml(await invoiceTemplateData(env, row, items));
}

/** Código Pix com o valor da fatura, a partir da chave cadastrada em "Meus dados". */
export async function autoPixCode(env, { number, totalCents }) {
  const issuer = await resolveIssuer(env, env.DB);
  if (!issuer?.pixKey) return null;
  return buildPixPayload({
    key: issuer.pixKey,
    name: issuer.civilName || issuer.legalName || issuer.name,
    city: cityFromCityUf(issuer.cityUf),
    amountCents: totalCents,
    txid: String(number || '').replace(/[^A-Za-z0-9]/g, ''),
  });
}

/**
 * Cria a fatura (rascunho). `paymentLink`:
 *   - 'auto' (ou vazio com autoPix) -> gera o código Pix pela chave cadastrada
 *   - texto -> usa o código/link informado
 */
export async function createInvoice(env, {
  clientId,
  items,
  dueDate,
  issueDate,
  paymentLink,
  autoPix = false,
  notes,
  contractId = null,
  kind = 'avulsa',
  billingCycle = null,
  actor = {},
}) {
  const normalized = items.map((item, idx) => ({
    description: String(item.description || '').trim(),
    quantity: parseFloat(item.quantity) || 1,
    unit_price_cents: Math.round(parseFloat(item.unitPriceCents ?? item.unit_price_cents) || 0),
    sort_order: idx,
  }));
  if (!normalized.length || normalized.some((i) => !i.description || i.unit_price_cents < 0)) {
    throw Object.assign(new Error('Itens inválidos.'), { status: 400 });
  }

  const { subtotal, total } = calcTotals(normalized);
  const id = uuid();
  const number = await nextInvoiceNumber(env.DB);
  const now = nowIso();

  const wantsAuto = autoPix || paymentLink === 'auto';
  let link = wantsAuto ? null : String(paymentLink || '').trim() || null;
  if (wantsAuto) link = await autoPixCode(env, { number, totalCents: total });

  await env.DB.prepare(
    `INSERT INTO invoices (id, number, client_id, status, issue_date, due_date, subtotal_cents, total_cents, payment_link,
       notes, contract_id, kind, billing_cycle, pix_auto, created_at, updated_at)
     VALUES (?, ?, ?, 'rascunho', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      number,
      clientId,
      issueDate || now.slice(0, 10),
      dueDate,
      subtotal,
      total,
      link,
      notes ? String(notes).trim() : null,
      contractId,
      kind,
      billingCycle,
      wantsAuto && link ? 1 : 0,
      now,
      now
    )
    .run();

  for (const item of normalized) {
    await env.DB.prepare(
      `INSERT INTO invoice_items (id, invoice_id, description, quantity, unit_price_cents, sort_order)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
      .bind(uuid(), id, item.description, item.quantity, item.unit_price_cents, item.sort_order)
      .run();
  }

  await audit(env.DB, {
    actorRole: actor.role || 'admin',
    actorId: actor.id || null,
    action: 'invoice_created',
    resourceType: 'invoice',
    resourceId: id,
    ip: actor.ip,
    metadata: contractId ? { contractId, kind, billingCycle } : undefined,
  });
  return id;
}

/** Gera o PDF, marca como enviada e manda o e-mail ao cliente. */
export async function emitInvoice(env, invoiceId, { actor = {} } = {}) {
  const loaded = await loadInvoice(env.DB, invoiceId);
  if (!loaded) throw Object.assign(new Error('Fatura não encontrada.'), { status: 404 });
  const { row, items } = loaded;
  if (row.status === 'cancelada') throw Object.assign(new Error('Fatura cancelada.'), { status: 400 });

  const pdfBytes = await generateInvoicePdfBytes(env, row, items);
  const checksum = await sha256Bytes(pdfBytes);
  const pdfFilename = invoicePdfFilename(row.number);
  const pdfKey = `invoices/${row.client_id}/${pdfFilename}`;
  await env.PDFS.put(pdfKey, pdfBytes, {
    httpMetadata: { contentType: 'application/pdf' },
    customMetadata: { checksum, invoiceId: row.id },
  });

  const now = nowIso();
  await env.DB.prepare(
    `UPDATE invoices SET status = CASE WHEN status = 'paga' THEN 'paga' ELSE 'enviada' END,
       pdf_key = ?, pdf_checksum = ?, sent_at = ?, updated_at = ? WHERE id = ?`
  )
    .bind(pdfKey, checksum, now, now, invoiceId)
    .run();

  const html = invoiceEmailHtml({
    clientName: row.client_name,
    invoiceNumber: row.number,
    dueDate: formatDateBR(row.due_date),
    totalFormatted: formatBRL(row.total_cents),
    portalUrl: `${env.SITE_URL}/#/area-restrita/cliente`,
    paymentLink: row.payment_link,
    siteUrl: env.SITE_URL,
    pdfFilename,
  });
  let binary = '';
  for (let i = 0; i < pdfBytes.length; i += 0x8000) binary += String.fromCharCode(...pdfBytes.subarray(i, i + 0x8000));
  const cc = mergeCcEmails(row.billing_email, ownerCopyEmails(env));
  if (env.RESEND_API_KEY || env.DEV_BOOTSTRAP_ADMIN === 'true') {
    await deliverEmail(env, {
      from: env.FROM_EMAIL,
      to: row.billing_email,
      cc: cc.length ? cc : undefined,
      subject: `Sua fatura ${row.number} chegou — Henrique Rotsen`,
      html,
      attachments: [{ filename: pdfFilename, content: btoa(binary) }],
    });
  }

  await audit(env.DB, {
    actorRole: actor.role || 'admin',
    actorId: actor.id || null,
    action: 'invoice_emitted',
    resourceType: 'invoice',
    resourceId: invoiceId,
    ip: actor.ip,
  });
  return loadInvoice(env.DB, invoiceId);
}
