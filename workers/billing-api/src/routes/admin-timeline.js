// Linha do tempo do cliente: proposta -> contrato -> assinatura -> faturas -> pagamento.
import { json } from '../lib/http.js';
import { requireAdmin } from '../lib/session.js';
import { formatBRL } from '../lib/email.js';

export async function handleAdminTimeline(request, env, origin, path) {
  const match = path.match(/^\/admin\/clients\/([^/]+)\/timeline$/);
  if (!match || request.method !== 'GET') return null;
  const session = await requireAdmin(env.DB, request);
  if (!session) return json({ error: 'Não autenticado.' }, 401, origin);
  const clientId = decodeURIComponent(match[1]);

  const [{ results: proposals }, { results: contracts }, { results: invoices }] = await Promise.all([
    env.DB.prepare('SELECT * FROM proposals WHERE client_id = ? ORDER BY created_at').bind(clientId).all(),
    env.DB.prepare(
      `SELECT id, number, status, signature_status, sent_at, signed_at, created_at, billing_status, next_billing_date,
              billing_cycles_done, duration_months, subscription_fee_cents, implementation_fee_cents, subscription_period
       FROM contracts WHERE client_id = ? ORDER BY created_at`
    )
      .bind(clientId)
      .all(),
    env.DB.prepare(
      `SELECT id, number, status, kind, billing_cycle, due_date, total_cents, sent_at, paid_at, reminder_sent_at,
              due_reminder_sent_at, created_at, contract_id
       FROM invoices WHERE client_id = ? ORDER BY created_at`
    )
      .bind(clientId)
      .all(),
  ]);

  const events = [];
  const push = (at, type, title, detail, ref) => at && events.push({ at, type, title, detail, ref });

  for (const p of proposals) {
    push(p.sent_at, 'proposal', `Proposta ${p.number} enviada`, p.title, { proposalId: p.id });
    push(p.viewed_at, 'proposal-view', `Proposta ${p.number} visualizada`, p.view_count > 1 ? `${p.view_count} acessos` : null, { proposalId: p.id });
    push(p.accepted_at, 'proposal-accept', `Proposta ${p.number} aceita`, p.title, { proposalId: p.id });
    push(p.declined_at, 'proposal-decline', `Proposta ${p.number} recusada`, p.decline_reason, { proposalId: p.id });
  }
  for (const c of contracts) {
    if (c.status === 'rascunho') {
      push(c.created_at, 'contract-draft', 'Rascunho de contrato criado', 'Aguardando sua revisão', { contractId: c.id });
      continue;
    }
    push(
      c.sent_at,
      'contract-sent',
      c.signature_status ? `Contrato ${c.number} enviado para assinatura` : `Contrato ${c.number} enviado`,
      null,
      { contractId: c.id }
    );
    push(c.signed_at, 'contract-signed', `Contrato ${c.number} assinado`, 'Faturas geradas automaticamente', { contractId: c.id });
  }
  for (const i of invoices) {
    const label = i.kind === 'implantacao' ? 'implantação' : i.kind === 'recorrente' ? `mensalidade ${i.billing_cycle}` : 'avulsa';
    push(i.sent_at, 'invoice-sent', `Fatura ${i.number} emitida`, `${label} · ${formatBRL(i.total_cents)}`, { invoiceId: i.id });
    push(i.due_reminder_sent_at, 'reminder', `Lembrete de vencimento · ${i.number}`, null, { invoiceId: i.id });
    push(i.reminder_sent_at, 'reminder-late', `Lembrete de atraso · ${i.number}`, null, { invoiceId: i.id });
    push(i.paid_at, 'invoice-paid', `Fatura ${i.number} paga`, formatBRL(i.total_cents), { invoiceId: i.id });
  }
  events.sort((a, b) => (a.at < b.at ? 1 : -1));

  // Próximos passos
  const next = [];
  for (const c of contracts) {
    if (c.status === 'rascunho') next.push({ type: 'action', title: 'Revisar e enviar o contrato para assinatura', ref: { contractId: c.id } });
    if (c.signature_status === 'pendente') next.push({ type: 'waiting', title: `Aguardando a assinatura do contrato ${c.number}`, ref: { contractId: c.id } });
    if (c.billing_status === 'ativo' && c.next_billing_date) {
      next.push({ type: 'scheduled', title: `Próxima mensalidade em ${c.next_billing_date.split('-').reverse().join('/')}`, detail: formatBRL(c.subscription_fee_cents), ref: { contractId: c.id } });
    }
  }
  for (const i of invoices) {
    if (i.status === 'enviada') next.push({ type: 'waiting', title: `Fatura ${i.number} vence em ${i.due_date.split('-').reverse().join('/')}`, detail: formatBRL(i.total_cents), ref: { invoiceId: i.id } });
    if (i.status === 'atrasada') next.push({ type: 'late', title: `Fatura ${i.number} em atraso desde ${i.due_date.split('-').reverse().join('/')}`, detail: formatBRL(i.total_cents), ref: { invoiceId: i.id } });
  }

  // Etapas da jornada (para a barra de progresso)
  const stage = {
    proposta: proposals.length > 0,
    aceita: proposals.some((p) => p.status === 'aceita') || contracts.length > 0,
    contrato: contracts.some((c) => c.status !== 'rascunho'),
    assinado: contracts.some((c) => c.signature_status === 'assinado'),
    faturado: invoices.length > 0,
    pago: invoices.some((i) => i.status === 'paga'),
  };

  const openCents = invoices.filter((i) => ['enviada', 'atrasada'].includes(i.status)).reduce((s, i) => s + i.total_cents, 0);
  const paidCents = invoices.filter((i) => i.status === 'paga').reduce((s, i) => s + i.total_cents, 0);
  return json({ events, next, stage, totals: { openCents, paidCents } }, 200, origin);
}
