import { json, readJson, corsHeaders } from '../lib/http.js';
import { isEmail } from '../lib/validate.js';
import { uuid, nowIso, randomToken, sha256Hex } from '../lib/crypto.js';
import { requireAdmin } from '../lib/session.js';
import { audit } from '../lib/audit.js';
import { deliverEmail, isDevMail, proposalEmailHtml, ownerSentCopyEmailHtml, formatDateBR, ownerCopyEmails } from '../lib/email.js';
import { resolveIssuer } from '../lib/issuer.js';
import { nextProposalNumber, proposalVariables, renderProposalBody, proposalDto, priceLines } from '../lib/proposals.js';
import { siteBase } from '../lib/signature.js';

const LOGO_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
const MAX_LOGO_BYTES = 1.5 * 1024 * 1024;

export function proposalUrl(env, token) {
  return `${siteBase(env)}/#/proposta/${token}`;
}

function addDaysIso(days) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function toCents(v) {
  if (v === null || v === undefined || v === '') return 0;
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function parseInput(body = {}) {
  return {
    templateId: String(body.templateId || '').trim(),
    serviceId: String(body.serviceId || '').trim() || null,
    title: String(body.title || '').trim().slice(0, 140),
    prospectName: String(body.prospectName || '').trim().slice(0, 120),
    prospectCompany: String(body.prospectCompany || '').trim().slice(0, 160),
    prospectEmail: String(body.prospectEmail || '').trim().toLowerCase(),
    prospectPhone: String(body.prospectPhone || '').trim().slice(0, 30),
    variables: body.variables && typeof body.variables === 'object' ? body.variables : {},
    setupFeeCents: toCents(body.setupFeeCents),
    recurringFeeCents: toCents(body.recurringFeeCents),
    recurringPeriod: ['mensal', 'trimestral', 'semestral', 'anual'].includes(body.recurringPeriod) ? body.recurringPeriod : 'mensal',
    validUntil: /^\d{4}-\d{2}-\d{2}$/.test(body.validUntil || '') ? body.validUntil : addDaysIso(15),
    logo: body.logo || null,
    send: body.send !== false,
  };
}

function customValues(vars) {
  const out = {};
  for (const [k, v] of Object.entries(vars || {})) {
    if (/^[a-zA-Z0-9_]+$/.test(k) && (typeof v === 'string' || typeof v === 'number')) out[k] = String(v).slice(0, 5000);
  }
  return out;
}

async function buildBody(env, input, numberPreview) {
  const tpl = await env.DB.prepare(`SELECT * FROM contract_templates WHERE id = ? AND kind = 'proposta'`).bind(input.templateId).first();
  if (!tpl) throw Object.assign(new Error('Modelo de proposta não encontrado.'), { status: 404 });
  const service = input.serviceId ? await env.DB.prepare('SELECT * FROM services WHERE id = ?').bind(input.serviceId).first() : null;
  const issuer = await resolveIssuer(env, env.DB);
  const pseudo = {
    number: numberPreview,
    prospect_name: input.prospectName || 'Nome do contato',
    prospect_company: input.prospectCompany || input.prospectName || 'Empresa',
    created_at: nowIso(),
    valid_until: input.validUntil,
    setup_fee_cents: input.setupFeeCents,
    recurring_fee_cents: input.recurringFeeCents,
    recurring_period: input.recurringPeriod,
    title: input.title,
  };
  const vars = proposalVariables({ proposal: pseudo, service, issuer, custom: customValues(input.variables) });
  return {
    bodyText: renderProposalBody(tpl.body_template, vars),
    title: input.title || service?.name || tpl.name.replace(/^Proposta\s*·\s*/, ''),
    service,
  };
}

async function loadProposal(db, id) {
  return db
    .prepare('SELECT p.*, s.name AS service_name FROM proposals p LEFT JOIN services s ON s.id = p.service_id WHERE p.id = ?')
    .bind(id)
    .first();
}

async function storeLogo(env, proposalId, logo) {
  const match = String(logo?.dataUrl || '').match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) throw Object.assign(new Error('Logo inválida: use PNG, JPG ou WebP.'), { status: 400 });
  const bytes = Uint8Array.from(atob(match[2]), (c) => c.charCodeAt(0));
  if (bytes.length > MAX_LOGO_BYTES) throw Object.assign(new Error('Logo muito grande (máx. 1,5 MB).'), { status: 400 });
  const key = `proposals/${proposalId}/logo.${LOGO_TYPES[match[1]]}`;
  await env.PDFS.put(key, bytes, { httpMetadata: { contentType: match[1] } });
  return { key, type: match[1] };
}

async function sendProposal(env, row, token) {
  const priceSummary = priceLines({
    setupFeeCents: row.setup_fee_cents,
    recurringFeeCents: row.recurring_fee_cents,
    recurringPeriod: row.recurring_period,
  }).replace(/^- /gm, '').replace(/\n/g, ' · ');
  // O link pessoal vai só para o interessado; o dono recebe uma cópia sem o link.
  await deliverEmail(env, {
    from: 'Henrique Rotsen <contato@henriquerotsen.com.br>',
    to: row.prospect_email,
    replyTo: 'contato@henriquerotsen.com.br',
    subject: `Proposta ${row.number}: ${row.title}`,
    html: proposalEmailHtml({
      prospectName: row.prospect_name,
      company: row.prospect_company,
      title: row.title,
      priceSummary,
      validUntil: row.valid_until ? formatDateBR(row.valid_until) : '',
      proposalUrl: proposalUrl(env, token),
      siteUrl: env.SITE_URL,
    }),
  });
  const owners = ownerCopyEmails(env).filter((e) => e !== String(row.prospect_email || '').toLowerCase());
  if (owners.length) {
    await deliverEmail(env, {
      from: 'Henrique Rotsen <contato@henriquerotsen.com.br>',
      to: owners[0],
      cc: owners.length > 1 ? owners.slice(1) : undefined,
      subject: `Cópia: proposta ${row.number} enviada para ${row.prospect_company || row.prospect_name}`,
      html: ownerSentCopyEmailHtml({
        kind: 'proposta',
        number: row.number,
        title: row.title,
        recipient: `${row.prospect_name} <${row.prospect_email}>`,
        adminUrl: `${siteBase(env)}/#/area-restrita/admin`,
        siteUrl: env.SITE_URL,
        extraLines: [priceSummary],
      }),
    });
  }
}

export async function handleAdminProposals(request, env, origin, path) {
  if (!path.startsWith('/admin/proposals')) return null;
  const session = await requireAdmin(env.DB, request);
  if (!session) return json({ error: 'Não autenticado.' }, 401, origin);
  const ip = request.headers.get('CF-Connecting-IP') || '';

  try {
    if (path === '/admin/proposals' && request.method === 'GET') {
      const status = new URL(request.url).searchParams.get('status');
      const { results } = await env.DB.prepare(
        `SELECT p.*, s.name AS service_name FROM proposals p LEFT JOIN services s ON s.id = p.service_id
         ${status ? 'WHERE p.status = ?' : ''} ORDER BY p.created_at DESC LIMIT 200`
      )
        .bind(...(status ? [status] : []))
        .all();
      return json({ proposals: results.map((r) => proposalDto(r, { includeBody: false })) }, 200, origin);
    }

    if (path === '/admin/proposals/preview' && request.method === 'POST') {
      const input = parseInput((await readJson(request)) || {});
      if (!input.templateId) return json({ error: 'Escolha um modelo de proposta.' }, 400, origin);
      const built = await buildBody(env, input, 'PR-XXXX-XXXX');
      return json({ bodyText: built.bodyText, title: built.title }, 200, origin);
    }

    if (path === '/admin/proposals' && request.method === 'POST') {
      const input = parseInput((await readJson(request)) || {});
      if (!input.templateId) return json({ error: 'Escolha um modelo de proposta.' }, 400, origin);
      if (!input.prospectName) return json({ error: 'Informe o nome do contato.' }, 400, origin);
      if (!isEmail(input.prospectEmail)) return json({ error: 'E-mail do contato inválido.' }, 400, origin);
      if (!input.setupFeeCents && !input.recurringFeeCents) return json({ error: 'Informe o valor da proposta.' }, 400, origin);

      const id = uuid();
      const number = await nextProposalNumber(env.DB);
      const built = await buildBody(env, input, number);
      const logo = input.logo?.dataUrl ? await storeLogo(env, id, input.logo) : null;
      const token = randomToken(32);
      const now = nowIso();

      await env.DB.prepare(
        `INSERT INTO proposals (id, number, template_id, service_id, status, title, prospect_name, prospect_company,
           prospect_email, prospect_phone, logo_key, logo_type, body_text, variables_json, setup_fee_cents,
           recurring_fee_cents, recurring_period, valid_until, access_token_hash, sent_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          id,
          number,
          input.templateId,
          input.serviceId,
          input.send ? 'enviada' : 'rascunho',
          built.title,
          input.prospectName,
          input.prospectCompany || null,
          input.prospectEmail,
          input.prospectPhone || null,
          logo?.key || null,
          logo?.type || null,
          built.bodyText,
          JSON.stringify(customValues(input.variables)),
          input.setupFeeCents,
          input.recurringFeeCents,
          input.recurringFeeCents ? input.recurringPeriod : null,
          input.validUntil,
          await sha256Hex(token),
          input.send ? now : null,
          now,
          now
        )
        .run();

      const row = await loadProposal(env.DB, id);
      if (input.send) await sendProposal(env, row, token);
      await audit(env.DB, { actorRole: 'admin', actorId: session.admin_id, action: input.send ? 'proposal_sent' : 'proposal_created', resourceType: 'proposal', resourceId: id, ip, metadata: { number, email: input.prospectEmail } });
      return json(
        { proposal: proposalDto(row), url: proposalUrl(env, token), ...(isDevMail(env) ? { devProposalUrl: proposalUrl(env, token) } : {}) },
        201,
        origin
      );
    }

    const match = path.match(/^\/admin\/proposals\/([^/]+)(\/send|\/cancel|\/logo|\/link)?$/);
    if (!match) return null;
    const [, id, action] = match;
    const row = await loadProposal(env.DB, id);
    if (!row) return json({ error: 'Proposta não encontrada.' }, 404, origin);

    if (!action && request.method === 'GET') return json({ proposal: proposalDto(row) }, 200, origin);

    if (action === '/logo' && request.method === 'GET') {
      const obj = row.logo_key ? await env.PDFS.get(row.logo_key) : null;
      if (!obj) return json({ error: 'Sem logo.' }, 404, origin);
      return new Response(obj.body, { headers: { 'Content-Type': row.logo_type || 'image/png', ...corsHeaders(origin) } });
    }

    if ((action === '/send' || action === '/link') && request.method === 'POST') {
      if (['aceita', 'recusada', 'cancelada'].includes(row.status)) {
        return json({ error: 'Esta proposta já foi encerrada.' }, 409, origin);
      }
      const token = randomToken(32);
      const now = nowIso();
      await env.DB.prepare(
        `UPDATE proposals SET access_token_hash = ?, status = CASE WHEN status = 'rascunho' AND ? THEN 'enviada' ELSE status END,
           sent_at = CASE WHEN ? THEN ? ELSE sent_at END, updated_at = ? WHERE id = ?`
      )
        .bind(await sha256Hex(token), action === '/send' ? 1 : 0, action === '/send' ? 1 : 0, now, now, id)
        .run();
      if (action === '/send') await sendProposal(env, await loadProposal(env.DB, id), token);
      await audit(env.DB, { actorRole: 'admin', actorId: session.admin_id, action: action === '/send' ? 'proposal_resent' : 'proposal_link_created', resourceType: 'proposal', resourceId: id, ip });
      return json({ proposal: proposalDto(await loadProposal(env.DB, id)), url: proposalUrl(env, token), ...(isDevMail(env) ? { devProposalUrl: proposalUrl(env, token) } : {}) }, 200, origin);
    }

    if (action === '/cancel' && request.method === 'POST') {
      if (row.status === 'aceita') return json({ error: 'Proposta já aceita não pode ser cancelada.' }, 409, origin);
      await env.DB.prepare(`UPDATE proposals SET status = 'cancelada', access_token_hash = NULL, updated_at = ? WHERE id = ?`).bind(nowIso(), id).run();
      await audit(env.DB, { actorRole: 'admin', actorId: session.admin_id, action: 'proposal_cancelled', resourceType: 'proposal', resourceId: id, ip });
      return json({ proposal: proposalDto(await loadProposal(env.DB, id)) }, 200, origin);
    }
  } catch (err) {
    return json({ error: err.message || 'Erro na proposta.' }, err.status || 500, origin);
  }
  return null;
}
