import { json } from '../lib/http.js';
import { requireAdmin } from '../lib/session.js';
import { parsePagination, paginationMeta } from '../lib/pagination.js';

const PERIOD_MONTHS = { mensal: 1, trimestral: 3, semestral: 6, anual: 12 };

function addMonthsYm(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

/**
 * Teto MEI do ano. No ano de abertura é proporcional: limite anual ÷ 12 por mês de
 * atividade, contando o mês de abertura inteiro (LC 123/2006, art. 18-A, § 2º).
 */
export function meiLimitForYear(env, year) {
  const annual = Math.max(0, parseInt(env.MEI_ANNUAL_LIMIT_CENTS || '8100000', 10) || 8100000);
  const opening = String(env.MEI_OPENING_DATE || '').slice(0, 10);
  const openingYear = Number(opening.slice(0, 4));
  const openingMonth = Number(opening.slice(5, 7));
  if (openingYear && Number(year) === openingYear && openingMonth >= 1) {
    const activeMonths = 12 - openingMonth + 1;
    return {
      limitCents: Math.round((annual / 12) * activeMonths),
      annualLimitCents: annual,
      proportional: activeMonths < 12,
      activeMonths,
      firstMonth: `${year}-${String(openingMonth).padStart(2, '0')}`,
      openingDate: opening,
    };
  }
  return {
    limitCents: annual,
    annualLimitCents: annual,
    proportional: false,
    activeMonths: 12,
    firstMonth: `${year}-01`,
    openingDate: opening || null,
  };
}

/** Mensalidades previstas por mês (contratos vigentes), normalizadas para o mês em que são cobradas. */
async function recurringSchedule(db, fromYm, toYm) {
  const { results } = await db
    .prepare(
      `SELECT c.subscription_fee_cents, c.subscription_period, c.start_date, c.duration_months, c.billing_status,
              cl.legal_name AS client_name
       FROM contracts c JOIN clients cl ON cl.id = c.client_id
       WHERE c.status NOT IN ('rascunho', 'cancelado')
         AND COALESCE(c.signature_status, '') != 'cancelada'
         AND COALESCE(c.billing_status, '') NOT IN ('pausado', 'encerrado')
         AND c.subscription_fee_cents > 0`
    )
    .all();
  const months = [];
  for (let ym = fromYm; ym <= toYm; ym = addMonthsYm(ym, 1)) months.push(ym);
  const byMonth = Object.fromEntries(months.map((m) => [m, 0]));
  const contracts = [];
  for (const r of results || []) {
    const start = String(r.start_date || '').slice(0, 7);
    if (!start) continue;
    const step = PERIOD_MONTHS[r.subscription_period] || 1;
    const duration = Number(r.duration_months) || 12;
    const end = addMonthsYm(start, duration - 1);
    let active = false;
    for (let i = 0; i < duration; i += step) {
      const ym = addMonthsYm(start, i);
      if (ym in byMonth) {
        byMonth[ym] += Number(r.subscription_fee_cents) || 0;
        active = true;
      }
    }
    if (active) {
      contracts.push({
        clientName: r.client_name,
        feeCents: Number(r.subscription_fee_cents) || 0,
        period: r.subscription_period || 'mensal',
        endsOn: end,
      });
    }
  }
  return { byMonth: months.map((m) => ({ month: m, totalCents: byMonth[m] })), contracts };
}

export async function handleAdminDashboard(request, env, origin, path) {
  if (path !== '/admin/dashboard') return null;

  const session = await requireAdmin(env.DB, request);
  if (!session) return json({ error: 'Não autenticado.' }, 401, origin);

  if (path === '/admin/dashboard' && request.method === 'GET') {
    const url = new URL(request.url);
    const recent = parsePagination(url, 10);
    const overdue = parsePagination(url, 10);
    const recentPage = Math.max(1, parseInt(url.searchParams.get('recentPage') || String(recent.page), 10) || 1);
    const overduePage = Math.max(1, parseInt(url.searchParams.get('overduePage') || String(overdue.page), 10) || 1);
    const limit = recent.limit;
    const recentOffset = (recentPage - 1) * limit;
    const overdueOffset = (overduePage - 1) * limit;

    const today = new Date().toISOString().slice(0, 10);
    const monthStart = `${today.slice(0, 7)}-01`;

    const totals = await env.DB.prepare(
      `SELECT
        COUNT(*) as total_invoices,
        SUM(CASE WHEN status = 'paga' THEN total_cents ELSE 0 END) as paid_cents,
        SUM(CASE WHEN status IN ('enviada', 'atrasada') THEN total_cents ELSE 0 END) as pending_cents,
        SUM(CASE WHEN status = 'atrasada' THEN 1 ELSE 0 END) as overdue_count,
        SUM(CASE WHEN status = 'paga' AND paid_at >= ? THEN total_cents ELSE 0 END) as paid_this_month_cents
       FROM invoices WHERE status != 'cancelada'`
    )
      .bind(monthStart)
      .first();

    const recentCount = await env.DB.prepare(
      `SELECT COUNT(*) as total FROM invoices i`
    ).first();

    const overdueCount = await env.DB.prepare(
      `SELECT COUNT(*) as total
       FROM invoices i
       WHERE i.status IN ('enviada', 'atrasada') AND i.due_date < ?`
    )
      .bind(today)
      .first();

    const { results: recentRows } = await env.DB.prepare(
      `SELECT i.id, i.number, i.status, i.total_cents, i.due_date, c.legal_name as client_name
       FROM invoices i JOIN clients c ON c.id = i.client_id
       ORDER BY i.created_at DESC LIMIT ? OFFSET ?`
    )
      .bind(limit, recentOffset)
      .all();

    const { results: overdueRows } = await env.DB.prepare(
      `SELECT i.id, i.number, i.total_cents, i.due_date, c.legal_name as client_name, c.billing_email
       FROM invoices i JOIN clients c ON c.id = i.client_id
       WHERE i.status IN ('enviada', 'atrasada') AND i.due_date < ?
       ORDER BY i.due_date ASC LIMIT ? OFFSET ?`
    )
      .bind(today, limit, overdueOffset)
      .all();

    const { results: byMonth } = await env.DB.prepare(
      `SELECT strftime('%Y-%m', paid_at) as month, SUM(total_cents) as total_cents, COUNT(*) as count
       FROM invoices WHERE status = 'paga' AND paid_at IS NOT NULL AND paid_at >= ?
       GROUP BY month ORDER BY month ASC`
    )
      .bind(`${addMonthsYm(today.slice(0, 7), -11)}-01`)
      .all();

    const clientCount = await env.DB.prepare(
      `SELECT COUNT(*) as c FROM clients WHERE status = 'active'`
    ).first();

    const year = today.slice(0, 4);
    const yearStart = `${year}-01-01`;
    const nextYearStart = `${Number(year) + 1}-01-01`;
    const nextMonthDate = new Date(`${monthStart}T00:00:00Z`);
    nextMonthDate.setUTCMonth(nextMonthDate.getUTCMonth() + 1);
    const nextMonthStart = nextMonthDate.toISOString().slice(0, 10);
    const meiLimit = meiLimitForYear(env, year);
    const meiLimitCents = meiLimit.limitCents;
    const currentYm = today.slice(0, 7);
    const recurring = await recurringSchedule(env.DB, currentYm, `${year}-12`);

    const nfseYear = await env.DB.prepare(
      `SELECT COUNT(*) as count, COALESCE(SUM(amount_cents), 0) as total_cents
       FROM nfse_documents
       WHERE competence_date >= ? AND competence_date < ?`
    )
      .bind(yearStart, nextYearStart)
      .first();

    const nfseMonth = await env.DB.prepare(
      `SELECT COUNT(*) as count, COALESCE(SUM(amount_cents), 0) as total_cents
       FROM nfse_documents
       WHERE competence_date >= ? AND competence_date < ?`
    )
      .bind(monthStart, nextMonthStart)
      .first();

    const nfseAll = await env.DB.prepare(
      `SELECT COUNT(*) as count, COALESCE(SUM(amount_cents), 0) as total_cents
       FROM nfse_documents`
    ).first();

    const { results: nfseByMonth } = await env.DB.prepare(
      `SELECT strftime('%Y-%m', competence_date) as month,
              COUNT(*) as count,
              COALESCE(SUM(amount_cents), 0) as total_cents
       FROM nfse_documents
       WHERE competence_date >= ? AND competence_date < ?
       GROUP BY month
       ORDER BY month ASC`
    )
      .bind(yearStart, nextYearStart)
      .all();

    // Faturas emitidas no ano sem NFS-e vinculada: receita que ainda vai entrar no teto.
    const { results: pendingRows } = await env.DB.prepare(
      // Mês de referência: o do pagamento; sem pagamento, o do vencimento.
      `SELECT i.id, i.number, i.status, i.total_cents, i.issue_date, i.due_date, i.paid_at, i.nfse_waived_at, c.legal_name AS client_name,
              COALESCE(substr(i.paid_at, 1, 10), i.due_date, i.issue_date) AS ref_date
       FROM invoices i JOIN clients c ON c.id = i.client_id
       WHERE i.status IN ('enviada', 'paga', 'atrasada')
         AND COALESCE(substr(i.paid_at, 1, 10), i.due_date, i.issue_date) >= ?
         AND COALESCE(substr(i.paid_at, 1, 10), i.due_date, i.issue_date) < ?
         AND NOT EXISTS (SELECT 1 FROM nfse_documents n WHERE n.invoice_id = i.id)
       ORDER BY ref_date ASC`
    )
      .bind(yearStart, nextYearStart)
      .all();
    const withoutNfse = (pendingRows || []).map((r) => ({
      id: r.id,
      number: r.number,
      status: r.status,
      totalCents: Number(r.total_cents || 0),
      issueDate: r.issue_date,
      paidAt: r.paid_at,
      dueDate: r.due_date,
      clientName: r.client_name,
      month: String(r.ref_date || '').slice(0, 7),
      waived: Boolean(r.nfse_waived_at),
    }));
    // Pendentes: falta emitir a nota. Dispensadas: não terão nota, mas a receita conta no teto.
    const pendingNfse = withoutNfse.filter((r) => !r.waived);
    const waivedNfse = withoutNfse.filter((r) => r.waived);
    const pendingNfseCents = pendingNfse.reduce((sum, r) => sum + r.totalCents, 0);
    const waivedNfseCents = waivedNfse.reduce((sum, r) => sum + r.totalCents, 0);

    const yearCents = Number(nfseYear?.total_cents || 0);
    const remainingCents = Math.max(0, meiLimitCents - yearCents);

    return json(
      {
        summary: {
          activeClients: clientCount.c,
          totalInvoices: totals.total_invoices,
          paidCents: totals.paid_cents || 0,
          pendingCents: totals.pending_cents || 0,
          overdueCount: totals.overdue_count || 0,
          paidThisMonthCents: totals.paid_this_month_cents || 0,
        },
        mei: {
          year,
          limitCents: meiLimitCents,
          annualLimitCents: meiLimit.annualLimitCents,
          proportional: meiLimit.proportional,
          activeMonths: meiLimit.activeMonths,
          firstMonth: meiLimit.firstMonth,
          openingDate: meiLimit.openingDate,
          currentMonth: currentYm,
          recurringByMonth: recurring.byMonth,
          pendingNfse,
          pendingNfseCents,
          waivedNfse,
          waivedNfseCents,
          recurringContracts: recurring.contracts,
          yearCents,
          yearCount: Number(nfseYear?.count || 0),
          monthCents: Number(nfseMonth?.total_cents || 0),
          monthCount: Number(nfseMonth?.count || 0),
          allTimeCents: Number(nfseAll?.total_cents || 0),
          allTimeCount: Number(nfseAll?.count || 0),
          remainingCents,
          usedPercent: meiLimitCents ? Math.min(100, (yearCents / meiLimitCents) * 100) : 0,
          byMonth: (nfseByMonth || []).map((r) => ({
            month: r.month,
            count: Number(r.count || 0),
            totalCents: Number(r.total_cents || 0),
          })),
        },
        recentInvoices: recentRows.map((r) => ({
          id: r.id,
          number: r.number,
          status: r.status,
          totalCents: r.total_cents,
          dueDate: r.due_date,
          clientName: r.client_name,
        })),
        recentPagination: paginationMeta(recentPage, limit, recentCount.total),
        overdueInvoices: overdueRows.map((r) => ({
          id: r.id,
          number: r.number,
          totalCents: r.total_cents,
          dueDate: r.due_date,
          clientName: r.client_name,
          billingEmail: r.billing_email,
        })),
        overduePagination: paginationMeta(overduePage, limit, overdueCount.total),
        revenueByMonth: Array.from({ length: 12 }, (_, i) => {
          const month = addMonthsYm(today.slice(0, 7), i - 11);
          const row = byMonth.find((r) => r.month === month);
          return { month, totalCents: Number(row?.total_cents || 0), count: Number(row?.count || 0) };
        }),
      },
      200,
      origin
    );
  }

  return null;
}
