import React, { useEffect, useState } from 'react';
import { billingApi } from '../../../api/billing';
import { formatCents } from './money';

const STAGES = [
  ['proposta', 'Proposta'],
  ['aceita', 'Aceite'],
  ['contrato', 'Contrato'],
  ['assinado', 'Assinatura'],
  ['faturado', 'Cobrança'],
  ['pago', 'Pagamento'],
];

const ICONS = {
  proposal: 'fas fa-paper-plane',
  'proposal-view': 'far fa-eye',
  'proposal-accept': 'fas fa-handshake',
  'proposal-decline': 'fas fa-xmark',
  'contract-draft': 'far fa-file',
  'contract-sent': 'fas fa-file-signature',
  'contract-signed': 'fas fa-shield-halved',
  'invoice-sent': 'fas fa-file-invoice-dollar',
  'invoice-paid': 'fas fa-circle-check',
  reminder: 'far fa-bell',
  'reminder-late': 'fas fa-bell',
};

const NEXT_ICONS = {
  action: 'fas fa-hand-pointer',
  waiting: 'far fa-clock',
  scheduled: 'far fa-calendar',
  late: 'fas fa-triangle-exclamation',
};

/** Acompanhamento do cliente: etapas da jornada, próximos passos e histórico. */
export function ClientJourney({ clientId, onOpen }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    setData(null);
    billingApi
      .clientTimeline(clientId)
      .then((res) => alive && setData(res))
      .catch((err) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, [clientId]);

  if (error) return <div className="admin-alert admin-alert--error">{error}</div>;
  if (!data) return <div className="admin-panel jr-loading">Carregando acompanhamento…</div>;

  const reached = STAGES.filter(([key]) => data.stage[key]).length;

  return (
    <section className="admin-panel jr">
      <div className="jr__head">
        <h2>Acompanhamento</h2>
        <div className="jr__totals">
          <span>
            Em aberto <strong>{formatCents(data.totals.openCents)}</strong>
          </span>
          <span>
            Recebido <strong>{formatCents(data.totals.paidCents)}</strong>
          </span>
        </div>
      </div>

      <ol className="jr-stages" aria-label="Etapas">
        {STAGES.map(([key, label], index) => (
          <li key={key} className={data.stage[key] ? 'is-done' : index === reached ? 'is-current' : ''}>
            <span className="jr-stages__dot" aria-hidden="true">
              {data.stage[key] ? <i className="fas fa-check" /> : index + 1}
            </span>
            <span>{label}</span>
          </li>
        ))}
      </ol>

      <div className="jr__grid">
        <div>
          <h3 className="jr__title">Próximos passos</h3>
          {data.next.length === 0 ? (
            <p className="admin-muted">Nada pendente.</p>
          ) : (
            <ul className="jr-next">
              {data.next.map((item, i) => (
                <li key={i} className={`jr-next__item jr-next__item--${item.type}`}>
                  <i className={NEXT_ICONS[item.type]} aria-hidden="true" />
                  <span>
                    {item.ref && onOpen ? (
                      <button type="button" onClick={() => onOpen(item.ref)}>{item.title}</button>
                    ) : (
                      item.title
                    )}
                    {item.detail && <small>{item.detail}</small>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h3 className="jr__title">Histórico</h3>
          {data.events.length === 0 ? (
            <p className="admin-muted">Ainda sem movimentações.</p>
          ) : (
            <ol className="jr-events">
              {data.events.slice(0, 12).map((ev, i) => (
                <li key={i} className={`jr-events__item jr-events__item--${ev.type}`}>
                  <span className="jr-events__icon" aria-hidden="true">
                    <i className={ICONS[ev.type] || 'fas fa-circle'} />
                  </span>
                  <span>
                    <strong>{ev.title}</strong>
                    {ev.detail && <small>{ev.detail}</small>}
                    <time>{new Date(ev.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</time>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </section>
  );
}
