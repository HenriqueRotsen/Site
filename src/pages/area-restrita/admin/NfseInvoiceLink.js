import React, { useEffect, useRef, useState } from 'react';
import { billingApi, formatBRL, formatDate } from '../../../api/billing';
import { SearchableSelect } from './SearchableSelect';

const STATUS_LABEL = { enviada: 'em aberto', paga: 'paga', atrasada: 'atrasada' };

function optionFor(inv) {
  const parts = [
    formatBRL(inv.totalCents),
    `emitida em ${formatDate(inv.issueDate)}`,
    STATUS_LABEL[inv.status] || inv.status,
  ];
  return {
    value: inv.id,
    label: `${inv.number} · ${parts.join(' · ')}`,
    searchText: `${inv.number} ${formatBRL(inv.totalCents)}`,
  };
}

/**
 * Escolhe a fatura de uma NFS-e. Lista só as faturas do cliente que ainda não têm nota.
 * Com `autoPickCents`, sugere sozinha a fatura de mesmo valor (se houver só uma).
 */
export function InvoiceLinkSelect({ id, clientId, value, onChange, autoPickCents = 0, includeId = '' }) {
  const [state, setState] = useState({ loading: false, invoices: [] });
  const picked = useRef(false);

  useEffect(() => {
    picked.current = false;
    if (!clientId) {
      setState({ loading: false, invoices: [] });
      return undefined;
    }
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    billingApi
      .linkableInvoices(clientId, includeId)
      .then((data) => alive && setState({ loading: false, invoices: data.invoices || [] }))
      .catch(() => alive && setState({ loading: false, invoices: [] }));
    return () => {
      alive = false;
    };
  }, [clientId, includeId]);

  useEffect(() => {
    if (picked.current || value || !autoPickCents) return;
    const same = state.invoices.filter((inv) => inv.totalCents === autoPickCents);
    if (same.length === 1) {
      picked.current = true;
      onChange(same[0].id);
    }
  }, [state.invoices, autoPickCents, value, onChange]);

  if (!clientId) return <p className="nfse-link__hint">Escolha o cliente para ver as faturas dele.</p>;

  const options = [{ value: '', label: 'Sem fatura (vincular depois)' }, ...state.invoices.map(optionFor)];
  const selected = state.invoices.find((inv) => inv.id === value);
  const mismatch = selected && autoPickCents && selected.totalCents !== autoPickCents;

  return (
    <div className="nfse-link">
      <SearchableSelect
        id={id}
        value={value || ''}
        onChange={(v) => {
          picked.current = true;
          onChange(v || '');
        }}
        options={options}
        placeholder={state.loading ? 'Carregando faturas…' : 'Sem fatura (vincular depois)'}
        searchPlaceholder="Buscar por número ou valor..."
      />
      {!state.loading && !state.invoices.length && (
        <p className="nfse-link__hint">Este cliente não tem fatura emitida sem NFS-e.</p>
      )}
      {mismatch && (
        <p className="nfse-link__warn">
          O valor da nota ({formatBRL(autoPickCents)}) é diferente do valor da fatura ({formatBRL(selected.totalCents)}).
        </p>
      )}
    </div>
  );
}

/** Janela para vincular uma NFS-e já enviada a uma fatura (ou desfazer o vínculo). */
export function NfseLinkModal({ doc, onClose, onSaved }) {
  const [invoiceId, setInvoiceId] = useState(doc.invoiceId || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const data = await billingApi.linkNfse(doc.id, invoiceId || null);
      onSaved(data.document);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="admin-modal-overlay" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="admin-modal nfse-link-modal" role="dialog" aria-modal="true" aria-labelledby="nfse-link-title">
        <h2 id="nfse-link-title">Vincular NFS-e {doc.number}</h2>
        <p className="admin-modal__lead">
          {doc.clientName} · {formatBRL(doc.amountCents)} · competência {formatDate(doc.competenceDate)}
        </p>
        <InvoiceLinkSelect
          id="nfse-link-select"
          clientId={doc.clientId}
          value={invoiceId}
          onChange={setInvoiceId}
          autoPickCents={doc.invoiceId ? 0 : doc.amountCents}
          includeId={doc.invoiceId || ''}
        />
        {error && <p className="admin-alert admin-alert--error">{error}</p>}
        <div className="admin-modal__actions">
          <button type="button" className="admin-btn admin-btn--secondary" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button type="button" className="admin-btn" onClick={save} disabled={busy || invoiceId === (doc.invoiceId || '')}>
            {busy ? 'Salvando…' : !invoiceId && doc.invoiceId ? 'Remover vínculo' : 'Vincular'}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Dispensar a NFS-e de uma fatura: confirmação dupla (botão + caixa de confirmação).
 * A fatura sai da lista de pendências, mas a receita continua contando no teto MEI.
 */
export function NfseWaiverModal({ invoice, onClose, onSaved }) {
  const [confirmed, setConfirmed] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const data = await billingApi.setNfseWaiver(invoice.id, { waive: true, confirm: true, reason });
      onSaved(data.invoice);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="admin-modal-overlay" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="admin-modal nfse-link-modal" role="dialog" aria-modal="true" aria-labelledby="nfse-waiver-title">
        <h2 id="nfse-waiver-title">Dispensar NFS-e da fatura {invoice.number}</h2>
        <p className="admin-modal__lead">
          {invoice.clientName} · {formatBRL(invoice.totalCents)}
        </p>
        <div className="nfse-waiver__warn">
          <strong>Esta fatura deixa de cobrar uma nota fiscal.</strong>
          <span>
            Ela sai da lista de NFS-e pendentes. Se a fatura foi ou for paga, o valor continua contando no teto MEI: a receita
            existe mesmo sem nota. Você pode desfazer depois, ou vincular uma NFS-e a qualquer momento.
          </span>
        </div>
        <label className="admin-field nfse-waiver__reason">
          <span>Motivo (opcional)</span>
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: serviço cancelado, cobrança de teste" maxLength={300} />
        </label>
        <label className="nfse-waiver__check">
          <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
          <span>Confirmo que a fatura {invoice.number} não terá NFS-e.</span>
        </label>
        {error && <p className="admin-alert admin-alert--error">{error}</p>}
        <div className="admin-modal__actions">
          <button type="button" className="admin-btn admin-btn--secondary" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button type="button" className="admin-btn admin-btn--danger" onClick={save} disabled={busy || !confirmed}>
            {busy ? 'Salvando…' : 'Dispensar NFS-e'}
          </button>
        </div>
      </div>
    </div>
  );
}
