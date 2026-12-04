import { json, readJson } from '../lib/http.js';
import { requireAdmin } from '../lib/session.js';
import { audit } from '../lib/audit.js';
import { uuid, nowIso } from '../lib/crypto.js';

const PERIODS = ['mensal', 'trimestral', 'semestral', 'anual'];

export function serviceDto(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    category: row.category || '',
    description: row.description || '',
    deliverables: row.deliverables || '',
    billingType: row.billing_type,
    setupFeeCents: row.setup_fee_cents || 0,
    recurringFeeCents: row.recurring_fee_cents || 0,
    recurringPeriod: row.recurring_period || null,
    deliveryWeeks: row.delivery_weeks ?? null,
    contractTemplateId: row.contract_template_id || null,
    proposalTemplateId: row.proposal_template_id || null,
    sortOrder: row.sort_order || 0,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toCents(value) {
  if (value === null || value === undefined || value === '') return 0;
  if (typeof value === 'number') return Math.max(0, Math.round(value));
  const n = Number(String(value).replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) ? Math.max(0, Math.round(n * 100)) : 0;
}

function parseServiceInput(body = {}) {
  const name = String(body.name || '').trim();
  const billingType = body.billingType === 'unico' ? 'unico' : 'recorrente';
  const setupFeeCents = body.setupFeeCents !== undefined ? toCents(body.setupFeeCents) : 0;
  const recurringFeeCents = billingType === 'recorrente' ? toCents(body.recurringFeeCents) : 0;
  const recurringPeriod = billingType === 'recorrente' ? (PERIODS.includes(body.recurringPeriod) ? body.recurringPeriod : 'mensal') : null;
  const weeks = parseInt(body.deliveryWeeks, 10);

  const errors = [];
  if (!name) errors.push('Informe o nome do serviço.');
  if (name.length > 120) errors.push('Nome muito longo (máx. 120 caracteres).');
  if (billingType === 'unico' && setupFeeCents <= 0) errors.push('Informe o valor do serviço.');
  if (billingType === 'recorrente' && recurringFeeCents <= 0) errors.push('Informe o valor da mensalidade.');

  return {
    errors,
    data: {
      name,
      category: String(body.category || '').trim().slice(0, 60) || null,
      description: String(body.description || '').trim().slice(0, 2000) || null,
      deliverables: String(body.deliverables || '').trim().slice(0, 4000) || null,
      billingType,
      setupFeeCents,
      recurringFeeCents,
      recurringPeriod,
      deliveryWeeks: Number.isFinite(weeks) && weeks > 0 ? weeks : null,
      contractTemplateId: body.contractTemplateId || null,
      proposalTemplateId: body.proposalTemplateId || null,
      sortOrder: parseInt(body.sortOrder, 10) || 0,
    },
  };
}

export async function loadService(db, id) {
  return db.prepare('SELECT * FROM services WHERE id = ?').bind(id).first();
}

export async function handleAdminServices(request, env, origin, path) {
  if (!path.startsWith('/admin/services')) return null;

  const session = await requireAdmin(env.DB, request);
  if (!session) return json({ error: 'Não autenticado.' }, 401, origin);
  const ip = request.headers.get('CF-Connecting-IP') || '';

  if (path === '/admin/services' && request.method === 'GET') {
    const url = new URL(request.url);
    const all = url.searchParams.get('all') === '1';
    const { results } = await env.DB.prepare(
      `SELECT * FROM services ${all ? '' : 'WHERE is_active = 1'} ORDER BY is_active DESC, sort_order ASC, name ASC`
    ).all();
    return json({ services: results.map(serviceDto) }, 200, origin);
  }

  if (path === '/admin/services' && request.method === 'POST') {
    const { errors, data } = parseServiceInput((await readJson(request)) || {});
    if (errors.length) return json({ error: errors.join(' ') }, 400, origin);
    const id = uuid();
    const now = nowIso();
    await env.DB.prepare(
      `INSERT INTO services (id, name, category, description, deliverables, billing_type, setup_fee_cents,
        recurring_fee_cents, recurring_period, delivery_weeks, contract_template_id, proposal_template_id,
        sort_order, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
    )
      .bind(id, data.name, data.category, data.description, data.deliverables, data.billingType, data.setupFeeCents,
        data.recurringFeeCents, data.recurringPeriod, data.deliveryWeeks, data.contractTemplateId,
        data.proposalTemplateId, data.sortOrder, now, now)
      .run();
    await audit(env.DB, { actorRole: 'admin', actorId: session.admin_id, action: 'service_created', resourceType: 'service', resourceId: id, ip });
    return json({ service: serviceDto(await loadService(env.DB, id)) }, 201, origin);
  }

  const match = path.match(/^\/admin\/services\/([^/]+)(\/restore)?$/);
  if (!match) return null;
  const id = decodeURIComponent(match[1]);
  const row = await loadService(env.DB, id);
  if (!row) return json({ error: 'Serviço não encontrado.' }, 404, origin);

  if (match[2] && request.method === 'POST') {
    await env.DB.prepare('UPDATE services SET is_active = 1, updated_at = ? WHERE id = ?').bind(nowIso(), id).run();
    return json({ service: serviceDto(await loadService(env.DB, id)) }, 200, origin);
  }

  if (!match[2] && request.method === 'GET') {
    return json({ service: serviceDto(row) }, 200, origin);
  }

  if (!match[2] && request.method === 'PUT') {
    const { errors, data } = parseServiceInput((await readJson(request)) || {});
    if (errors.length) return json({ error: errors.join(' ') }, 400, origin);
    await env.DB.prepare(
      `UPDATE services SET name = ?, category = ?, description = ?, deliverables = ?, billing_type = ?,
        setup_fee_cents = ?, recurring_fee_cents = ?, recurring_period = ?, delivery_weeks = ?,
        contract_template_id = ?, proposal_template_id = ?, sort_order = ?, updated_at = ?
       WHERE id = ?`
    )
      .bind(data.name, data.category, data.description, data.deliverables, data.billingType, data.setupFeeCents,
        data.recurringFeeCents, data.recurringPeriod, data.deliveryWeeks, data.contractTemplateId,
        data.proposalTemplateId, data.sortOrder, nowIso(), id)
      .run();
    await audit(env.DB, { actorRole: 'admin', actorId: session.admin_id, action: 'service_updated', resourceType: 'service', resourceId: id, ip });
    return json({ service: serviceDto(await loadService(env.DB, id)) }, 200, origin);
  }

  if (!match[2] && request.method === 'DELETE') {
    await env.DB.prepare('UPDATE services SET is_active = 0, updated_at = ? WHERE id = ?').bind(nowIso(), id).run();
    await audit(env.DB, { actorRole: 'admin', actorId: session.admin_id, action: 'service_archived', resourceType: 'service', resourceId: id, ip });
    return json({ ok: true }, 200, origin);
  }

  return null;
}
