// Propostas comerciais: preenchimento, visão pública e conversão em cliente + rascunho de contrato.
import { uuid, nowIso } from './crypto.js';
import { formatBRL, formatDateBR } from './email.js';
import { fillTemplate } from './contract-template.js';
import { validateCnpj, cnpjHash, normalizeCnpj, cnpjLast4, formatCnpj } from './cnpj.js';
import { uniqueClientSlug } from './slug.js';

export const PERIOD_SUFFIX = { mensal: '/mês', trimestral: '/trimestre', semestral: '/semestre', anual: '/ano' };
export const PERIOD_LABEL = { mensal: 'mensal', trimestral: 'trimestral', semestral: 'semestral', anual: 'anual' };

export async function nextProposalNumber(db) {
  const year = new Date().getFullYear();
  const row = await db.prepare('SELECT last_number FROM proposal_sequences WHERE year = ?').bind(year).first();
  const next = (row?.last_number || 0) + 1;
  if (row) await db.prepare('UPDATE proposal_sequences SET last_number = ? WHERE year = ?').bind(next, year).run();
  else await db.prepare('INSERT INTO proposal_sequences (year, last_number) VALUES (?, ?)').bind(year, next).run();
  return `P-${year}-${String(next).padStart(3, '0')}`;
}

export function priceLines({ setupFeeCents, recurringFeeCents, recurringPeriod }) {
  const lines = [];
  if (recurringFeeCents) {
    if (setupFeeCents) lines.push(`- Implantação: ${formatBRL(setupFeeCents)} (pagamento único)`);
    lines.push(`- Mensalidade: ${formatBRL(recurringFeeCents)}${PERIOD_SUFFIX[recurringPeriod || 'mensal'] || ''}`);
  } else if (setupFeeCents) {
    lines.push(`- Valor do projeto: ${formatBRL(setupFeeCents)}`);
  }
  return lines.join('\n');
}

export function proposalVariables({ proposal, service, issuer, custom = {} }) {
  const deliverables = String(service?.deliverables || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => `- ${l.replace(/^[-•]\s*/, '')}`)
    .join('\n');
  return {
    ...custom,
    prospectName: proposal.prospect_name,
    prospectCompany: proposal.prospect_company || proposal.prospect_name,
    proposalNumber: proposal.number,
    proposalDate: formatDateBR((proposal.created_at || nowIso()).slice(0, 10)),
    validUntil: proposal.valid_until ? formatDateBR(proposal.valid_until) : '',
    serviceName: service?.name || proposal.title,
    serviceDescription: service?.description || '',
    serviceDeliverables: deliverables,
    setupFee: proposal.setup_fee_cents ? formatBRL(proposal.setup_fee_cents) : '',
    recurringFee: proposal.recurring_fee_cents ? formatBRL(proposal.recurring_fee_cents) : '',
    recurringPeriodLabel: PERIOD_LABEL[proposal.recurring_period] || '',
    priceSummary: priceLines({
      setupFeeCents: proposal.setup_fee_cents,
      recurringFeeCents: proposal.recurring_fee_cents,
      recurringPeriod: proposal.recurring_period,
    }),
    deliveryWeeks: service?.delivery_weeks ? String(service.delivery_weeks) : '',
    issuerName: issuer?.name || 'Henrique Rotsen',
    issuerEmail: issuer?.email || 'contato@henriquerotsen.com.br',
  };
}

/** Preenche o modelo e remove linhas que ficaram vazias por variável sem valor. */
export function renderProposalBody(template, vars) {
  return String(template || '')
    .split('\n')
    .map((line) => {
      const hadVar = /\{\{\s*[a-zA-Z0-9_]+\s*\}\}/.test(line);
      const filled = fillTemplate(line, vars);
      return hadVar && !filled.replace(/[\s.,:;-]/g, '') ? null : filled;
    })
    .filter((line) => line !== null)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function proposalDto(row, { includeBody = true } = {}) {
  let acceptance = null;
  try {
    acceptance = row.acceptance_json ? JSON.parse(row.acceptance_json) : null;
  } catch {
    acceptance = null;
  }
  return {
    id: row.id,
    number: row.number,
    status: row.status,
    title: row.title,
    templateId: row.template_id || null,
    serviceId: row.service_id || null,
    serviceName: row.service_name || null,
    prospectName: row.prospect_name,
    prospectCompany: row.prospect_company || '',
    prospectEmail: row.prospect_email,
    prospectPhone: row.prospect_phone || '',
    hasLogo: Boolean(row.logo_key),
    bodyText: includeBody ? row.body_text : undefined,
    setupFeeCents: row.setup_fee_cents || 0,
    recurringFeeCents: row.recurring_fee_cents || 0,
    recurringPeriod: row.recurring_period || null,
    validUntil: row.valid_until || null,
    sentAt: row.sent_at,
    viewedAt: row.viewed_at,
    viewCount: row.view_count || 0,
    acceptedAt: row.accepted_at,
    acceptance: acceptance
      ? { name: acceptance.name, role: acceptance.role, company: acceptance.company, acceptedAt: acceptance.accepted_at }
      : null,
    declinedAt: row.declined_at,
    declineReason: row.decline_reason || null,
    clientId: row.client_id || null,
    contractId: row.contract_id || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Aceite: cadastra (ou reaproveita) o cliente pelo CNPJ e cria um rascunho de contrato com
 * os valores da proposta, usando o modelo de contrato do serviço.
 */
export async function convertAcceptedProposal(env, proposal, acceptance) {
  const cnpj = normalizeCnpj(acceptance.cnpj);
  if (!validateCnpj(cnpj)) throw Object.assign(new Error('CNPJ inválido.'), { status: 400 });
  const hash = await cnpjHash(env.CNPJ_HMAC_SECRET, cnpj);
  const now = nowIso();

  let client = await env.DB.prepare('SELECT * FROM clients WHERE cnpj_hash = ?').bind(hash).first();
  if (!client) {
    const id = uuid();
    const legalName = String(acceptance.legalName || proposal.prospect_company || proposal.prospect_name).trim();
    await env.DB.prepare(
      `INSERT INTO clients (id, slug, legal_name, cnpj_hash, cnpj_last4, cnpj_formatted, billing_email, contact_name,
         contact_phone, notes, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`
    )
      .bind(
        id,
        await uniqueClientSlug(env.DB, legalName, cnpj),
        legalName,
        hash,
        cnpjLast4(cnpj),
        formatCnpj(cnpj),
        String(acceptance.email || proposal.prospect_email).trim().toLowerCase(),
        acceptance.name,
        acceptance.phone || proposal.prospect_phone || null,
        `Cadastrado pelo aceite da proposta ${proposal.number}.`,
        now,
        now
      )
      .run();
    client = await env.DB.prepare('SELECT * FROM clients WHERE id = ?').bind(id).first();
  }

  const service = proposal.service_id
    ? await env.DB.prepare('SELECT * FROM services WHERE id = ?').bind(proposal.service_id).first()
    : null;
  let templateId = service?.contract_template_id || null;
  if (!templateId) {
    const fallback = await env.DB.prepare(
      `SELECT id FROM contract_templates WHERE kind = 'contrato' AND is_active = 1
       ORDER BY CASE id WHEN 'tpl-servicos-generico' THEN 0 ELSE 1 END, name LIMIT 1`
    ).first();
    templateId = fallback?.id || null;
  }

  const reais = (cents) => (cents ? (cents / 100).toFixed(2).replace('.', ',') : '');
  const scope = [service?.name || proposal.title, service?.description].filter(Boolean).join(' — ');
  const variables = {
    contractDate: now.slice(0, 10),
    startDate: now.slice(0, 10),
    scope,
    implementationFee: reais(proposal.setup_fee_cents),
    subscriptionFee: reais(proposal.recurring_fee_cents),
    subscriptionPeriod: proposal.recurring_period || 'mensal',
    durationMonths: '12',
    paymentDay: '10',
    deliveryWeeks: service?.delivery_weeks ? String(service.delivery_weeks) : '',
    clientRepresentativeName: acceptance.name,
    clientRepresentativeRole: acceptance.role || '',
    proposalDate: proposal.created_at.slice(0, 10),
    proposalValidityDays: proposal.valid_until
      ? String(Math.max(1, Math.round((new Date(`${proposal.valid_until}T12:00:00Z`) - new Date(`${proposal.created_at.slice(0, 10)}T12:00:00Z`)) / 86400000)))
      : '15',
  };

  const contractId = uuid();
  await env.DB.prepare(
    `INSERT INTO contracts (id, client_id, template_id, number, status, revision, send_email, contract_date, start_date,
       duration_months, payment_day, subscription_period, implementation_fee_cents, subscription_fee_cents, scope,
       client_legal_name, client_cnpj_formatted, variables_json, body_html, proposal_id, service_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'rascunho', 0, ?, ?, ?, 12, 10, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?)`
  )
    .bind(
      contractId,
      client.id,
      templateId,
      `RASC-${contractId.slice(0, 8).toUpperCase()}`,
      String(acceptance.email || proposal.prospect_email).trim().toLowerCase(),
      now.slice(0, 10),
      now.slice(0, 10),
      proposal.recurring_period || 'mensal',
      proposal.setup_fee_cents || 0,
      proposal.recurring_fee_cents || 0,
      scope,
      client.legal_name,
      client.cnpj_formatted || formatCnpj(cnpj),
      JSON.stringify(variables),
      proposal.id,
      proposal.service_id || null,
      now,
      now
    )
    .run();

  return { client, contractId };
}
