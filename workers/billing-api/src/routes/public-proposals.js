// Página pública da proposta (sem cadastro): ver, aceitar ou recusar.
import { json, readJson, corsHeaders } from '../lib/http.js';
import { nowIso, sha256Hex, otpCode, addMinutes, isExpired, uuid } from '../lib/crypto.js';
import { audit, checkRateLimit } from '../lib/audit.js';
import { deliverEmail, isDevMail, proposalAcceptedEmailHtml, proposalAcceptCodeEmailHtml, ownerCopyEmails } from '../lib/email.js';
import { resolveIssuer } from '../lib/issuer.js';
import { convertAcceptedProposal } from '../lib/proposals.js';
import { siteBase, maskEmail } from '../lib/signature.js';

const ACCEPT_OTP_MINUTES = 10;
const ACCEPT_OTP_MAX_ATTEMPTS = 5;

async function loadByToken(db, token) {
  if (!/^[a-f0-9]{64}$/.test(String(token || ''))) return null;
  return db
    .prepare(
      `SELECT p.*, s.name AS service_name, s.deliverables AS service_deliverables, s.description AS service_description,
              s.delivery_weeks AS service_delivery_weeks
       FROM proposals p LEFT JOIN services s ON s.id = p.service_id WHERE p.access_token_hash = ?`
    )
    .bind(await sha256Hex(token))
    .first();
}

function publicView(row, issuer) {
  const expired = row.valid_until && row.valid_until < nowIso().slice(0, 10) && !['aceita', 'recusada'].includes(row.status);
  return {
    number: row.number,
    title: row.title,
    status: expired ? 'expirada' : row.status,
    prospectName: row.prospect_name,
    prospectCompany: row.prospect_company || '',
    prospectEmail: row.prospect_email,
    prospectEmailMasked: maskEmail(row.prospect_email),
    hasLogo: Boolean(row.logo_key),
    bodyText: row.body_text,
    serviceName: row.service_name || row.title,
    deliveryWeeks: row.service_delivery_weeks || null,
    setupFeeCents: row.setup_fee_cents || 0,
    recurringFeeCents: row.recurring_fee_cents || 0,
    recurringPeriod: row.recurring_period || null,
    validUntil: row.valid_until,
    createdAt: row.created_at,
    acceptedAt: row.accepted_at,
    declinedAt: row.declined_at,
    issuer: {
      name: issuer?.name || 'Henrique Rotsen',
      email: issuer?.email || 'contato@henriquerotsen.com.br',
      phone: issuer?.phone || '',
      site: issuer?.site || 'henriquerotsen.com.br',
    },
  };
}

export async function handlePublicProposals(request, env, origin, path) {
  const match = path.match(/^\/public\/proposals\/([a-f0-9]{64})(\/logo|\/accept|\/decline|\/code)?$/);
  if (!match) return null;
  const [, token, action] = match;
  const ip = request.headers.get('CF-Connecting-IP') || '';
  const row = await loadByToken(env.DB, token);
  if (!row) return json({ error: 'Proposta não encontrada ou link substituído.' }, 404, origin);
  const issuer = await resolveIssuer(env, env.DB);

  if (!action && request.method === 'GET') {
    if (['enviada', 'visualizada'].includes(row.status)) {
      await env.DB.prepare(
        `UPDATE proposals SET status = 'visualizada', viewed_at = COALESCE(viewed_at, ?), view_count = view_count + 1 WHERE id = ?`
      )
        .bind(nowIso(), row.id)
        .run();
    }
    return json({ proposal: publicView(row, issuer) }, 200, origin);
  }

  if (action === '/logo' && request.method === 'GET') {
    const obj = row.logo_key ? await env.PDFS.get(row.logo_key) : null;
    if (!obj) return new Response('', { status: 404, headers: corsHeaders(origin) });
    return new Response(obj.body, { headers: { 'Content-Type': row.logo_type || 'image/png', 'Cache-Control': 'private, max-age=3600', ...corsHeaders(origin) } });
  }

  if (!['enviada', 'visualizada'].includes(row.status)) {
    return json({ error: row.status === 'aceita' ? 'Esta proposta já foi aceita.' : 'Esta proposta não está mais disponível.' }, 409, origin);
  }
  if (row.valid_until && row.valid_until < nowIso().slice(0, 10)) {
    return json({ error: 'Esta proposta expirou. Peça uma versão atualizada.' }, 410, origin);
  }
  const limit = await checkRateLimit(env.DB, `proposal:${ip}`, 10, 15);
  if (!limit.allowed) return json({ error: 'Muitas tentativas. Aguarde alguns minutos.' }, 429, origin);
  const body = (await readJson(request)) || {};

  if (action === '/decline' && request.method === 'POST') {
    await env.DB.prepare(`UPDATE proposals SET status = 'recusada', declined_at = ?, decline_reason = ?, updated_at = ? WHERE id = ?`)
      .bind(nowIso(), String(body.reason || '').slice(0, 1000) || null, nowIso(), row.id)
      .run();
    await audit(env.DB, { actorRole: 'prospect', action: 'proposal_declined', resourceType: 'proposal', resourceId: row.id, ip });
    return json({ ok: true }, 200, origin);
  }

  // ---------- Código de confirmação: sempre para o e-mail a quem a proposta foi enviada ----------
  if (action === '/code' && request.method === 'POST') {
    const byProposal = await checkRateLimit(env.DB, `proposal-code:${row.id}`, 5, 15);
    if (!byProposal.allowed) return json({ error: 'Muitos códigos pedidos. Aguarde alguns minutos.' }, 429, origin);
    const code = otpCode();
    await env.DB.prepare('DELETE FROM proposal_accept_otp WHERE proposal_id = ?').bind(row.id).run();
    await env.DB.prepare(
      'INSERT INTO proposal_accept_otp (id, proposal_id, code_hash, expires_at, ip_address) VALUES (?, ?, ?, ?, ?)'
    )
      .bind(uuid(), row.id, await sha256Hex(code), addMinutes(nowIso(), ACCEPT_OTP_MINUTES), ip)
      .run();
    await deliverEmail(env, {
      from: 'Henrique Rotsen <contato@henriquerotsen.com.br>',
      to: row.prospect_email,
      subject: `${code} é o seu código para aceitar a proposta ${row.number}`,
      html: proposalAcceptCodeEmailHtml({ code, number: row.number, siteUrl: env.SITE_URL }),
    });
    await audit(env.DB, { actorRole: 'prospect', action: 'proposal_accept_code_sent', resourceType: 'proposal', resourceId: row.id, ip });
    return json(
      { ok: true, emailMasked: maskEmail(row.prospect_email), ...(isDevMail(env) ? { devCode: code } : {}) },
      200,
      origin
    );
  }

  if (action === '/accept' && request.method === 'POST') {
    const name = String(body.name || '').replace(/\s+/g, ' ').trim();
    if (name.split(' ').length < 2) return json({ error: 'Informe seu nome completo.' }, 400, origin);
    if (body.accepted !== true) return json({ error: 'Confirme que aceita a proposta.' }, 400, origin);
    if (!String(body.legalName || '').trim()) return json({ error: 'Informe a razão social da empresa.' }, 400, origin);
    const code = String(body.code || '').replace(/\D/g, '');
    if (!/^\d{6}$/.test(code)) return json({ error: 'Informe o código de 6 dígitos enviado ao seu e-mail.' }, 400, origin);
    const otp = await env.DB.prepare(
      'SELECT * FROM proposal_accept_otp WHERE proposal_id = ? ORDER BY created_at DESC LIMIT 1'
    )
      .bind(row.id)
      .first();
    if (!otp || isExpired(otp.expires_at)) return json({ error: 'Código expirado. Peça um novo código.' }, 401, origin);
    if (otp.attempts >= ACCEPT_OTP_MAX_ATTEMPTS) return json({ error: 'Muitas tentativas. Peça um novo código.' }, 429, origin);
    if ((await sha256Hex(code)) !== otp.code_hash) {
      await env.DB.prepare('UPDATE proposal_accept_otp SET attempts = attempts + 1 WHERE id = ?').bind(otp.id).run();
      return json({ error: 'Código incorreto.' }, 401, origin);
    }

    const now = nowIso();
    const acceptance = {
      name,
      role: String(body.role || '').trim().slice(0, 80),
      company: String(body.legalName).trim().slice(0, 160),
      cnpj: body.cnpj,
      email: String(body.email || row.prospect_email).trim().toLowerCase(),
      phone: String(body.phone || '').trim().slice(0, 30),
      ip,
      user_agent: String(request.headers.get('User-Agent') || '').slice(0, 300),
      content_hash: await sha256Hex(`${row.number}\n${row.title}\n${row.body_text}`),
      verified_email: String(row.prospect_email || '').toLowerCase(),
      otp_verified_at: now,
      accepted_at: now,
    };

    let converted;
    try {
      converted = await convertAcceptedProposal(env, row, { ...acceptance, legalName: acceptance.company });
    } catch (err) {
      return json({ error: err.message || 'Não foi possível registrar o aceite.' }, err.status || 500, origin);
    }
    const { client, contractId } = converted;
    const result = await env.DB.prepare(
      `UPDATE proposals SET status = 'aceita', accepted_at = ?, acceptance_json = ?, client_id = ?, contract_id = ?, updated_at = ?
       WHERE id = ? AND status IN ('enviada', 'visualizada')`
    )
      .bind(now, JSON.stringify({ ...acceptance, cnpj: undefined }), client.id, contractId, now, row.id)
      .run();
    if (!result.meta?.changes) return json({ error: 'Esta proposta já foi respondida.' }, 409, origin);
    await env.DB.prepare('DELETE FROM proposal_accept_otp WHERE proposal_id = ?').bind(row.id).run();

    await audit(env.DB, { actorRole: 'prospect', action: 'proposal_accepted', resourceType: 'proposal', resourceId: row.id, ip, metadata: { name, clientId: client.id, contractId } });

    try {
      const owner = ownerCopyEmails(env)[0];
      if (owner) {
        await deliverEmail(env, {
          from: env.FROM_EMAIL,
          to: owner,
          subject: `Proposta ${row.number} aceita por ${acceptance.company}`,
          html: proposalAcceptedEmailHtml({ prospectName: row.prospect_name, company: acceptance.company, number: row.number, title: row.title, acceptedBy: name, adminUrl: `${siteBase(env)}/#/area-restrita/admin`, siteUrl: env.SITE_URL, forAdmin: true }),
        });
      }
      await deliverEmail(env, {
        from: 'Henrique Rotsen <contato@henriquerotsen.com.br>',
        to: acceptance.email,
        subject: `Recebi o seu aceite da proposta ${row.number}`,
        html: proposalAcceptedEmailHtml({ prospectName: name.split(' ')[0], company: acceptance.company, number: row.number, title: row.title, acceptedBy: name, siteUrl: env.SITE_URL, forAdmin: false }),
      });
    } catch (err) {
      console.error('proposal accept email failed', err.message);
    }
    return json({ ok: true }, 200, origin);
  }

  return null;
}
