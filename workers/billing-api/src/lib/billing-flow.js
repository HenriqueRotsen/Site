// Fluxo comercial: contrato assinado -> faturas (implantação + mensalidades) -> cobrança e lembretes.
import { nowIso } from './crypto.js';
import { audit } from './audit.js';
import { createInvoice, emitInvoice } from './invoice-service.js';

const PERIOD_MONTHS = { mensal: 1, trimestral: 3, semestral: 6, anual: 12 };
export const GENERATE_DAYS_BEFORE_DUE = 10;
const SETUP_DUE_DAYS = 7;

function isoDate(d) {
  return d.toISOString().slice(0, 10);
}

function addDays(iso, days) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return isoDate(d);
}

/** Soma meses mantendo o dia de pagamento (ajusta para o último dia do mês quando preciso). */
export function addMonthsKeepDay(iso, months, day) {
  const d = new Date(`${iso}T12:00:00Z`);
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1, 12));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0, 12)).getUTCDate();
  target.setUTCDate(Math.min(day || d.getUTCDate(), lastDay));
  return isoDate(target);
}

/** Primeira data com o dia de pagamento a partir de `fromIso`. */
export function nextPaymentDate(fromIso, day) {
  const d = new Date(`${fromIso}T12:00:00Z`);
  const lastDay = (y, m) => new Date(Date.UTC(y, m + 1, 0, 12)).getUTCDate();
  let candidate = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), Math.min(day, lastDay(d.getUTCFullYear(), d.getUTCMonth())), 12));
  if (candidate < d) {
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth() + 1;
    candidate = new Date(Date.UTC(y, m, Math.min(day, lastDay(y, m)), 12));
  }
  return isoDate(candidate);
}

function periodLabel(period) {
  return { mensal: 'mensalidade', trimestral: 'trimestre', semestral: 'semestre', anual: 'anuidade' }[period] || 'mensalidade';
}

function monthLabel(iso) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function totalCycles(contract) {
  const months = PERIOD_MONTHS[contract.subscription_period] || 1;
  const duration = Number(contract.duration_months) || 12;
  return Math.max(1, Math.ceil(duration / months));
}

async function serviceName(db, contract) {
  if (contract.service_id) {
    const svc = await db.prepare('SELECT name FROM services WHERE id = ?').bind(contract.service_id).first();
    if (svc?.name) return svc.name;
  }
  return contract.scope ? String(contract.scope).split('\n')[0].slice(0, 80) : 'Prestação de serviços';
}

async function issueRecurring(env, contract, cycle, dueDate) {
  const name = await serviceName(env.DB, contract);
  const id = await createInvoice(env, {
    clientId: contract.client_id,
    items: [
      {
        description: `${name} · ${periodLabel(contract.subscription_period)} ${cycle}/${totalCycles(contract)} (${monthLabel(dueDate)})`,
        quantity: 1,
        unitPriceCents: contract.subscription_fee_cents,
      },
    ],
    dueDate,
    autoPix: true,
    notes: `Referente ao contrato ${contract.number}.`,
    contractId: contract.id,
    kind: 'recorrente',
    billingCycle: cycle,
    actor: { role: 'system' },
  });
  if (contract.auto_send_invoices !== 0) await emitInvoice(env, id, { actor: { role: 'system' } });
  return id;
}

/** Chamado quando o contratante assina: gera a implantação e a 1ª mensalidade. */
export async function onContractSigned(env, contractId) {
  const contract = await env.DB.prepare('SELECT * FROM contracts WHERE id = ?').bind(contractId).first();
  if (!contract || contract.billing_status) return null;

  const today = nowIso().slice(0, 10);
  const invoices = [];
  const name = await serviceName(env.DB, contract);

  if (contract.implementation_fee_cents > 0) {
    const id = await createInvoice(env, {
      clientId: contract.client_id,
      items: [{ description: `Implantação · ${name}`, quantity: 1, unitPriceCents: contract.implementation_fee_cents }],
      dueDate: addDays(today, SETUP_DUE_DAYS),
      autoPix: true,
      notes: `Referente ao contrato ${contract.number}.`,
      contractId: contract.id,
      kind: 'implantacao',
      billingCycle: 0,
      actor: { role: 'system' },
    });
    if (contract.auto_send_invoices !== 0) await emitInvoice(env, id, { actor: { role: 'system' } });
    invoices.push(id);
  }

  let billingStatus = 'encerrado';
  let nextDate = null;
  let cycles = 0;
  if (contract.subscription_fee_cents > 0) {
    const start = contract.start_date && contract.start_date > today ? contract.start_date : today;
    const firstDue = nextPaymentDate(addDays(start, SETUP_DUE_DAYS), Number(contract.payment_day) || 10);
    invoices.push(await issueRecurring(env, contract, 1, firstDue));
    cycles = 1;
    const months = PERIOD_MONTHS[contract.subscription_period] || 1;
    nextDate = addMonthsKeepDay(firstDue, months, Number(contract.payment_day) || 10);
    billingStatus = cycles >= totalCycles(contract) ? 'encerrado' : 'ativo';
  }

  await env.DB.prepare(
    'UPDATE contracts SET billing_status = ?, next_billing_date = ?, billing_cycles_done = ?, updated_at = ? WHERE id = ?'
  )
    .bind(billingStatus, billingStatus === 'ativo' ? nextDate : null, cycles, nowIso(), contract.id)
    .run();
  await audit(env.DB, {
    actorRole: 'system',
    action: 'contract_billing_started',
    resourceType: 'contract',
    resourceId: contract.id,
    metadata: { invoices: invoices.length, nextDate },
  });
  return { invoices, nextDate };
}

/** Cron diário: gera as próximas mensalidades dos contratos ativos. */
export async function runRecurringBilling(env) {
  const horizon = addDays(nowIso().slice(0, 10), GENERATE_DAYS_BEFORE_DUE);
  const { results } = await env.DB.prepare(
    `SELECT * FROM contracts WHERE billing_status = 'ativo' AND next_billing_date IS NOT NULL AND next_billing_date <= ?`
  )
    .bind(horizon)
    .all();

  const created = [];
  for (const contract of results) {
    try {
      const cycle = (contract.billing_cycles_done || 0) + 1;
      const exists = await env.DB.prepare(
        `SELECT id FROM invoices WHERE contract_id = ? AND kind = 'recorrente' AND billing_cycle = ?`
      )
        .bind(contract.id, cycle)
        .first();
      if (!exists) created.push(await issueRecurring(env, contract, cycle, contract.next_billing_date));
      const months = PERIOD_MONTHS[contract.subscription_period] || 1;
      const next = addMonthsKeepDay(contract.next_billing_date, months, Number(contract.payment_day) || 10);
      const done = cycle >= totalCycles(contract);
      await env.DB.prepare(
        'UPDATE contracts SET billing_cycles_done = ?, next_billing_date = ?, billing_status = ?, updated_at = ? WHERE id = ?'
      )
        .bind(cycle, done ? null : next, done ? 'encerrado' : 'ativo', nowIso(), contract.id)
        .run();
    } catch (err) {
      console.error('recurring billing failed', contract.id, err.message);
    }
  }
  return created;
}
