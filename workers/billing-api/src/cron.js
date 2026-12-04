import { nowIso } from './lib/crypto.js';
import {
  deliverEmail,
  reminderEmailHtml,
  ownerDigestEmailHtml,
  formatBRL,
  formatDateBR,
  ownerCopyEmails,
  mergeCcEmails,
} from './lib/email.js';
import { audit } from './lib/audit.js';
import { runRecurringBilling } from './lib/billing-flow.js';

const DUE_SOON_DAYS = 3;

function addDays(iso, days) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

async function sendReminder(env, inv, stage) {
  const cc = mergeCcEmails(inv.billing_email, ownerCopyEmails(env));
  await deliverEmail(env, {
    from: env.FROM_EMAIL,
    to: inv.billing_email,
    cc: cc.length ? cc : undefined,
    subject: stage === 'antes' ? `Lembrete: fatura ${inv.number} vence em ${formatDateBR(inv.due_date)}` : `Lembrete: fatura ${inv.number} em aberto`,
    html: reminderEmailHtml({
      clientName: inv.legal_name,
      invoiceNumber: inv.number,
      dueDate: formatDateBR(inv.due_date),
      totalFormatted: formatBRL(inv.total_cents),
      portalUrl: `${env.SITE_URL}/#/area-restrita/cliente`,
      paymentLink: inv.payment_link,
      siteUrl: env.SITE_URL,
      stage,
    }),
  });
}

export async function handleCron(env) {
  const today = nowIso().slice(0, 10);
  const canEmail = Boolean(env.RESEND_API_KEY) || env.DEV_BOOTSTRAP_ADMIN === 'true';

  // 1) Mensalidades dos contratos ativos (gera e envia antes do vencimento)
  try {
    await runRecurringBilling(env);
  } catch (err) {
    console.error('recurring billing failed', err.message);
  }

  // 2) Marca faturas vencidas
  await env.DB.prepare(
    `UPDATE invoices SET status = 'atrasada', updated_at = ?
     WHERE status = 'enviada' AND due_date < ?`
  )
    .bind(nowIso(), today)
    .run();

  if (!canEmail) return;

  // 3) Lembrete antes do vencimento (uma vez)
  const { results: dueSoon } = await env.DB.prepare(
    `SELECT i.id, i.number, i.due_date, i.total_cents, i.payment_link, c.legal_name, c.billing_email
     FROM invoices i JOIN clients c ON c.id = i.client_id
     WHERE i.status = 'enviada' AND i.due_date BETWEEN ? AND ? AND i.due_reminder_sent_at IS NULL`
  )
    .bind(today, addDays(today, DUE_SOON_DAYS))
    .all();
  for (const inv of dueSoon) {
    try {
      await sendReminder(env, inv, 'antes');
      await env.DB.prepare('UPDATE invoices SET due_reminder_sent_at = ? WHERE id = ?').bind(nowIso(), inv.id).run();
      await audit(env.DB, { action: 'reminder_due_sent', resourceType: 'invoice', resourceId: inv.id, metadata: { number: inv.number } });
    } catch (err) {
      console.error('due reminder failed', inv.id, err.message);
    }
  }

  // 4) Lembrete de atraso (semanal)
  const { results: overdue } = await env.DB.prepare(
    `SELECT i.id, i.number, i.due_date, i.total_cents, i.payment_link, i.reminder_sent_at,
            c.legal_name, c.billing_email
     FROM invoices i JOIN clients c ON c.id = i.client_id
     WHERE i.status = 'atrasada' AND (i.reminder_sent_at IS NULL OR i.reminder_sent_at < date('now', '-7 days'))`
  ).all();
  for (const inv of overdue) {
    try {
      await sendReminder(env, inv, 'atraso');
      await env.DB.prepare(`UPDATE invoices SET reminder_sent_at = ? WHERE id = ?`).bind(nowIso(), inv.id).run();
      await audit(env.DB, { action: 'reminder_sent', resourceType: 'invoice', resourceId: inv.id, metadata: { number: inv.number } });
    } catch (err) {
      console.error('reminder failed', inv.id, err.message);
    }
  }

  // 5) Resumo para você
  try {
    const owner = ownerCopyEmails(env)[0];
    if (!owner) return;
    const { results: today_ } = await env.DB.prepare(
      `SELECT i.number, i.total_cents, c.legal_name FROM invoices i JOIN clients c ON c.id = i.client_id
       WHERE i.status = 'enviada' AND i.due_date = ?`
    )
      .bind(today)
      .all();
    const { results: late } = await env.DB.prepare(
      `SELECT i.number, i.total_cents, i.due_date, c.legal_name FROM invoices i JOIN clients c ON c.id = i.client_id
       WHERE i.status = 'atrasada' ORDER BY i.due_date`
    ).all();
    const { results: signed } = await env.DB.prepare(
      `SELECT c.number, cl.legal_name FROM contracts c JOIN clients cl ON cl.id = c.client_id
       WHERE c.signed_at >= date('now', '-1 day')`
    ).all();
    if (!today_.length && !late.length && !signed.length) return;
    await deliverEmail(env, {
      from: env.FROM_EMAIL,
      to: owner,
      subject: `Portal: ${today_.length} vencendo hoje · ${late.length} em atraso`,
      html: ownerDigestEmailHtml({
        siteUrl: env.SITE_URL,
        adminUrl: `${env.SITE_URL}/#/area-restrita/admin`,
        dueToday: today_.map((r) => `${r.number} · ${r.legal_name} · ${formatBRL(r.total_cents)}`),
        overdue: late.map((r) => `${r.number} · ${r.legal_name} · ${formatBRL(r.total_cents)} (venceu ${formatDateBR(r.due_date)})`),
        signedToday: signed.map((r) => `Contrato ${r.number} · ${r.legal_name}`),
      }),
    });
  } catch (err) {
    console.error('owner digest failed', err.message);
  }
}
