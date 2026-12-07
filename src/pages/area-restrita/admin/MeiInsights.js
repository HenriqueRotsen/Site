import React, { useEffect, useMemo, useState } from 'react';
import { MoneyInput, formatCents } from './money';

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const STORE_KEY = 'portal-mei-forecast';

const monthShort = (ym) => MONTHS[Number(String(ym).slice(5, 7)) - 1] || ym;
const monthYear = (ym) => `${monthShort(ym)}/${String(ym).slice(2, 4)}`;

/** Valor curto para o topo das barras: 14,6 mil · 950. */
function compact(cents) {
  const reais = (Number(cents) || 0) / 100;
  if (reais >= 1000) return `${(reais / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`;
  return reais.toLocaleString('pt-BR', { maximumFractionDigits: 0 });
}

function addMonths(ym, n) {
  const [y, m] = String(ym).split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

function monthsBetween(from, to) {
  const out = [];
  for (let ym = from; ym <= to; ym = addMonths(ym, 1)) out.push(ym);
  return out;
}

function readStore() {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {};
  } catch {
    return {};
  }
}

function writeStore(value) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(value));
  } catch {
    /* sem armazenamento: só não lembra a escolha */
  }
}

/**
 * Gráfico de barras próprio. Cada barra pode ter uma parte realizada (sólida) e uma
 * prevista (hachurada). `refLine` desenha uma linha tracejada de referência.
 */
export function BarChart({ bars, refLine, emptyText = 'Sem valores no período.', height = 190 }) {
  const sum = (b) => (b.actual || 0) + (b.pending || 0) + (b.forecast || 0);
  const max = Math.max(1, refLine?.value || 0, ...bars.map(sum));
  const hasAny = bars.some((b) => sum(b) > 0);
  return (
    <div className="hx-chart" style={{ '--chart-h': `${height}px` }}>
      {!hasAny && <p className="hx-chart__empty">{emptyText}</p>}
      <div className="hx-chart__plot">
        {refLine && refLine.value > 0 && (
          <div className="hx-chart__ref" style={{ bottom: `${(refLine.value / max) * 100}%` }}>
            <span>{refLine.label}</span>
          </div>
        )}
        {bars.map((b) => {
          const total = sum(b);
          return (
            <div key={b.key} className={`hx-chart__col${b.muted ? ' is-muted' : ''}${b.current ? ' is-current' : ''}`}>
              <div className="hx-chart__stack" style={{ height: `${(total / max) * 100}%` }}>
                {total > 0 && <span className="hx-chart__value">{compact(total)}</span>}
                {b.forecast > 0 && <div className="hx-chart__seg hx-chart__seg--forecast" style={{ flexGrow: b.forecast }} />}
                {b.pending > 0 && <div className="hx-chart__seg hx-chart__seg--pending" style={{ flexGrow: b.pending }} />}
                {b.actual > 0 && <div className="hx-chart__seg" style={{ flexGrow: b.actual }} />}
              </div>
              <div className="hx-chart__tip" role="tooltip">
                <strong>{b.tipTitle || b.label}</strong>
                {b.actual > 0 && <span>{b.actualLabel || 'Realizado'}: {formatCents(b.actual)}</span>}
                {b.pending > 0 && <span>Faturado sem NFS-e: {formatCents(b.pending)}</span>}
                {b.forecast > 0 && <span>Previsto: {formatCents(b.forecast)}</span>}
                {!total && <span>Sem valores</span>}
                {b.extra && <span>{b.extra}</span>}
              </div>
            </div>
          );
        })}
      </div>
      <div className="hx-chart__axis">
        {bars.map((b) => (
          <span key={b.key} className={b.current ? 'is-current' : ''}>
            {b.label}
          </span>
        ))}
      </div>
    </div>
  );
}

const MODES = [
  ['media', 'Média recente', 'Repete a média dos últimos 3 meses com faturamento'],
  ['recorrente', 'Só recorrente', 'Considera só as mensalidades dos contratos vigentes'],
  ['manual', 'Eu informo', 'Você diz quanto espera faturar por mês'],
];

/** Teto MEI (proporcional no ano de abertura), barras por mês e previsão até dezembro. */
export function MeiInsights({ mei }) {
  const saved = useMemo(readStore, []);
  const [mode, setMode] = useState(saved.mode || 'media');
  const [manualCents, setManualCents] = useState(saved.manualCents || 0);

  useEffect(() => {
    writeStore({ mode, manualCents });
  }, [mode, manualCents]);

  const data = useMemo(() => {
    const year = String(mei.year);
    const first = mei.firstMonth || `${year}-01`;
    const current = mei.currentMonth || new Date().toISOString().slice(0, 7);
    const isCurrentYear = current.slice(0, 4) === year;
    const months = monthsBetween(first, `${year}-12`);
    const actualBy = Object.fromEntries((mei.byMonth || []).map((r) => [r.month, r.totalCents || 0]));
    const countBy = Object.fromEntries((mei.byMonth || []).map((r) => [r.month, r.count || 0]));
    const recurringBy = Object.fromEntries((mei.recurringByMonth || []).map((r) => [r.month, r.totalCents || 0]));
    // Faturas emitidas sem NFS-e: já são receita do ano, só falta a nota.
    const pendingBy = {};
    for (const r of [...(mei.pendingNfse || []), ...(mei.waivedNfse || [])]) {
      const m = r.month < first ? first : r.month;
      pendingBy[m] = (pendingBy[m] || 0) + (r.totalCents || 0);
    }
    const pendingTotal = Object.values(pendingBy).reduce((a, b) => a + b, 0);

    // Média dos últimos 3 meses (antes do atual) que tiveram faturamento.
    const past = months.filter((m) => m < current && (actualBy[m] || 0) > 0).slice(-3);
    const averageCents = past.length ? Math.round(past.reduce((s, m) => s + actualBy[m], 0) / past.length) : 0;

    const expectedFor = (m) => {
      if (mode === 'recorrente') return recurringBy[m] || 0;
      if (mode === 'manual') return manualCents || 0;
      return averageCents;
    };

    const futureMonths = isCurrentYear ? months.filter((m) => m >= current) : [];
    let forecastTotal = 0;
    const bars = months.map((m) => {
      const actual = actualBy[m] || 0;
      const pending = pendingBy[m] || 0;
      let forecast = 0;
      if (futureMonths.includes(m)) {
        forecast = Math.max(0, expectedFor(m) - actual - pending);
        forecastTotal += forecast;
      }
      return {
        key: m,
        label: monthShort(m),
        tipTitle: monthYear(m),
        actual,
        pending,
        forecast,
        current: m === current,
        actualLabel: 'NFS-e',
        extra: countBy[m] ? `${countBy[m]} nota${countBy[m] === 1 ? '' : 's'}` : null,
      };
    });

    const committed = (mei.yearCents || 0) + pendingTotal;
    const projected = committed + forecastTotal;
    const limit = mei.limitCents || 0;
    const remainingMonths = futureMonths.length;
    const room = Math.max(0, limit - committed);
    return {
      bars,
      pendingTotal,
      committed,
      room,
      committedPercent: limit ? (committed / limit) * 100 : 0,
      averageCents,
      averageMonths: past,
      projected,
      limit,
      diff: limit - projected,
      projectedPercent: limit ? (projected / limit) * 100 : 0,
      remainingMonths,
      maxPerMonth: remainingMonths ? Math.floor(room / remainingMonths) : 0,
      monthlyAllowance: mei.activeMonths ? Math.round(limit / mei.activeMonths) : 0,
      recurringNext: recurringBy[current] || 0,
    };
  }, [mei, mode, manualCents]);

  const used = Math.min(100, Number(mei.usedPercent || 0));
  const projectedPct = Math.min(100, data.projectedPercent);
  const over = data.diff < 0;
  const tone = over ? 'is-danger' : data.projectedPercent >= 85 ? 'is-warning' : 'is-ok';

  return (
    <div className="mei-insights">
      <div className="mei-meter">
        <div className="mei-meter__labels">
          <span>
            Uso do teto {mei.proportional ? 'proporcional' : 'anual'}
            {mei.proportional && (
              <em>
                {' '}· {mei.activeMonths} meses de atividade (abertura em {String(mei.openingDate || '').split('-').reverse().join('/')})
              </em>
            )}
          </span>
          <strong>
            {formatCents(mei.yearCents)} / {formatCents(mei.limitCents)}
          </strong>
        </div>
        <div
          className={`mei-meter__track ${tone}`}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(used)}
          aria-label="Percentual do teto MEI utilizado"
        >
          <span className="mei-meter__forecast" style={{ width: `${projectedPct}%` }} />
          <span className="mei-meter__pending" style={{ width: `${Math.min(100, data.committedPercent)}%` }} />
          <span className="mei-meter__used" style={{ width: `${used}%` }} />
        </div>
        <div className="mei-meter__legend">
          <span><i className="dot dot--used" /> NFS-e emitidas {used.toFixed(1).replace('.', ',')}%</span>
          {data.pendingTotal > 0 && (
            <span><i className="dot dot--pending" /> + faturas sem NFS-e {formatCents(data.pendingTotal)}</span>
          )}
          <span><i className="dot dot--forecast" /> Previsto até dez. {data.projectedPercent.toFixed(1).replace('.', ',')}%</span>
        </div>
      </div>

      {(mei.pendingNfse || []).length > 0 && (
        <div className="mei-pending">
          <p className="mei-pending__title">
            <strong>{mei.pendingNfse.length} fatura{mei.pendingNfse.length === 1 ? '' : 's'} sem NFS-e</strong> · entram no teto
            pela data da nota; com elas, sobram {formatCents(data.room)} até o teto
          </p>
          <ul>
            {mei.pendingNfse.map((r) => (
              <li key={r.id}>
                <span>
                  {r.number} · {r.clientName}
                </span>
                <span className="mei-pending__meta">
                  {r.status === 'paga' ? 'paga' : 'em aberto'} · {formatCents(r.totalCents)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <BarChart
        bars={data.bars}
        refLine={{ value: data.monthlyAllowance, label: `média permitida ${compact(data.monthlyAllowance)}/mês` }}
        emptyText="Nenhuma NFS-e no ano ainda."
      />

      <div className="mei-forecast">
        <div className="mei-forecast__ask">
          <p className="mei-forecast__q">Como você espera faturar até dezembro?</p>
          <div className="mei-forecast__modes" role="radiogroup" aria-label="Base da previsão">
            {MODES.map(([key, label, hint]) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={mode === key}
                className={`mei-mode${mode === key ? ' is-active' : ''}`}
                onClick={() => setMode(key)}
              >
                <strong>{label}</strong>
                <small>
                  {key === 'media'
                    ? data.averageMonths.length
                      ? `${formatCents(data.averageCents)}/mês (${data.averageMonths.map(monthShort).join(', ')})`
                      : 'Ainda sem meses com faturamento'
                    : key === 'recorrente'
                      ? `${formatCents(data.recurringNext)}/mês em contratos vigentes`
                      : hint}
                </small>
              </button>
            ))}
          </div>
          {mode === 'manual' && (
            <label className="mei-forecast__manual">
              <span>Faturamento esperado por mês</span>
              <MoneyInput value={manualCents} onChange={setManualCents} placeholder="R$ 0,00" />
            </label>
          )}
          {mode === 'recorrente' && (mei.recurringContracts || []).length > 0 && (
            <ul className="mei-forecast__contracts">
              {mei.recurringContracts.map((c, i) => (
                <li key={i}>
                  <span>{c.clientName}</span>
                  <strong>
                    {formatCents(c.feeCents)}
                    {c.period === 'mensal' ? '/mês' : ` (${c.period})`}
                  </strong>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={`mei-forecast__result ${tone}`}>
          <p className="mei-forecast__label">Previsão para {mei.year}</p>
          <p className="mei-forecast__value">{formatCents(data.projected)}</p>
          <p className="mei-forecast__line">
            {over ? (
              <>Ultrapassa o teto em <strong>{formatCents(-data.diff)}</strong>.</>
            ) : (
              <>Folga de <strong>{formatCents(data.diff)}</strong> até o teto.</>
            )}
          </p>
          {data.remainingMonths > 0 && (
            <p className="mei-forecast__hint">
              Para ficar dentro do teto, fature até <strong>{formatCents(data.maxPerMonth)}/mês</strong> nos{' '}
              {data.remainingMonths} {data.remainingMonths === 1 ? 'mês restante' : 'meses restantes'} (incluindo o atual).
            </p>
          )}
          {mei.proportional && (
            <p className="mei-forecast__hint">
              No próximo ano, sem estourar o teto, o limite volta a ser o anual cheio: {formatCents(mei.annualLimitCents)}.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/** Receita recebida (faturas pagas) nos últimos 12 meses. */
export function RevenueChart({ months }) {
  const current = new Date().toISOString().slice(0, 7);
  const bars = (months || []).map((m) => ({
    key: m.month,
    label: monthShort(m.month),
    tipTitle: monthYear(m.month),
    actual: m.totalCents || 0,
    actualLabel: 'Recebido',
    current: m.month === current,
    extra: m.count ? `${m.count} fatura${m.count === 1 ? '' : 's'} paga${m.count === 1 ? '' : 's'}` : null,
  }));
  const total = bars.reduce((s, b) => s + b.actual, 0);
  return (
    <div className="mei-insights">
      <p className="hx-chart__total">
        {formatCents(total)} recebidos em 12 meses
      </p>
      <BarChart bars={bars} emptyText="Nenhuma fatura paga nos últimos 12 meses." height={160} />
    </div>
  );
}
