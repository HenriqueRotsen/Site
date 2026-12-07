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
