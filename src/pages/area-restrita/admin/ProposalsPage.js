import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { billingApi } from '../../../api/billing';
import { AdminPageHeader } from './AdminShell';
import { SearchableSelect } from './SearchableSelect';
import { MoneyInput, PERIOD_LABELS, describePrice, formatCents } from './money';
import { DatePicker, EmailInput, LogoUpload, PhoneInput, formatDateBR } from './fields';
import { ProposalBody } from '../../publico/PropostaPublica';
import '../../../styles/AdminPages.css';
import '../../../styles/PublicDocs.css';

const STATUS = {
  rascunho: { label: 'Rascunho', tone: 'muted' },
  enviada: { label: 'Enviada', tone: 'info' },
  visualizada: { label: 'Visualizada', tone: 'warn' },
  aceita: { label: 'Aceita', tone: 'ok' },
  recusada: { label: 'Recusada', tone: 'bad' },
  cancelada: { label: 'Cancelada', tone: 'muted' },
};

function addDaysIso(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

const EMPTY = {
  templateId: '',
  serviceId: '',
  prospectName: '',
  prospectCompany: '',
  prospectEmail: '',
  prospectPhone: '',
  logo: null,
  setupFeeCents: 0,
  recurringFeeCents: 0,
  recurringPeriod: 'mensal',
  validUntil: addDaysIso(15),
  variables: {},
};

export function ProposalBadge({ status }) {
  const s = STATUS[status] || { label: status, tone: 'muted' };
  return <span className={`pr-badge pr-badge--${s.tone}`}>{s.label}</span>;
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    window.prompt('Copie o link:', text);
    return false;
  }
}

/** Propostas comerciais: lista com funil + criação com prévia ao vivo. */
export function ProposalsPage({ onOpenContract }) {
  const [view, setView] = useState('list');
  const [proposals, setProposals] = useState([]);
  const [filter, setFilter] = useState('');
  const [templates, setTemplates] = useState([]);
  const [services, setServices] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const timer = useRef(null);

  const load = useCallback(async () => {
    try {
      const [p, t, s] = await Promise.all([
        billingApi.listProposals(),
        billingApi.listContractTemplates({ kind: 'proposta', active: '1' }),
        billingApi.listServices(),
      ]);
      setProposals(p.proposals || []);
      setTemplates(t.templates || []);
      setServices(s.services || []);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const template = templates.find((t) => t.id === form.templateId);
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  const chooseService = (id) => {
    const svc = services.find((s) => s.id === id);
    setForm((f) => ({
      ...f,
      serviceId: id,
      setupFeeCents: svc ? svc.setupFeeCents : f.setupFeeCents,
      recurringFeeCents: svc ? svc.recurringFeeCents : f.recurringFeeCents,
      recurringPeriod: svc?.recurringPeriod || f.recurringPeriod,
      templateId:
        svc?.proposalTemplateId ||
        (svc &&
          (templates.find((t) => t.id === (svc.billingType === 'unico' ? 'tpl-proposta-projeto' : 'tpl-proposta-sistema'))?.id)) ||
        f.templateId ||
        (templates[0]?.id ?? ''),
    }));
  };

  // Prévia ao vivo (com atraso para não chamar a API a cada tecla)
  useEffect(() => {
    if (view !== 'new' || !form.templateId) return undefined;
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try {
        const res = await billingApi.previewProposal({ ...form, logo: undefined });
        setPreview(res);
      } catch (err) {
        setPreview({ error: err.message });
      }
    }, 450);
    return () => clearTimeout(timer.current);
  }, [form, view]);

  const counts = useMemo(() => {
    const c = {};
    proposals.forEach((p) => {
      c[p.status] = (c[p.status] || 0) + 1;
    });
    return c;
  }, [proposals]);

  const missingVars = (template?.variables || []).filter((v) => v.required && !String(form.variables[v.key] || '').trim());
  const canSend =
    form.templateId &&
    form.prospectName.trim() &&
    /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.prospectEmail) &&
    (form.setupFeeCents || form.recurringFeeCents) &&
    missingVars.length === 0;

  const submit = async (send) => {
    setBusy(true);
    setError('');
    try {
      const res = await billingApi.createProposal({ ...form, logo: form.logo ? { dataUrl: form.logo } : null, send });
      setMessage(
        send
          ? `Proposta ${res.proposal.number} enviada para ${res.proposal.prospectEmail}.`
          : `Proposta ${res.proposal.number} salva como rascunho.`
      );
      if (res.devProposalUrl) console.info('[dev] link da proposta:', res.devProposalUrl);
      setForm(EMPTY);
      setPreview(null);
      setView('list');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const action = async (fn, okMessage) => {
    setError('');
    setMessage('');
    try {
      const res = await fn();
      if (res?.url && okMessage === 'link') {
        await copy(res.url);
        setMessage('Link da proposta copiado.');
      } else if (okMessage) setMessage(okMessage);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  if (view === 'new') {
    return (
      <>
        <AdminPageHeader
          title="Nova proposta"
          subtitle="Quem recebe não precisa de cadastro: lê, aceita e vira cliente"
          action={
            <button type="button" className="admin-btn admin-btn--secondary" onClick={() => setView('list')}>
              Voltar
            </button>
          }
        />
        {error && <div className="admin-alert admin-alert--error">{error}</div>}
        <div className="pr-editor">
          <form className="pr-editor__form" onSubmit={(e) => { e.preventDefault(); submit(true); }}>
            <section className="admin-panel pr-card">
              <h3 className="pr-card__title">1 · O que você vai oferecer</h3>
              <div className="admin-field">
                <label htmlFor="pr-service">Serviço do catálogo</label>
                <SearchableSelect
                  id="pr-service"
                  value={form.serviceId}
                  onChange={chooseService}
                  placeholder="Escolha um serviço"
                  searchPlaceholder="Buscar serviço…"
                  options={services.map((s) => ({ value: s.id, label: s.name, searchText: `${s.category} ${describePrice(s)}` }))}
                />
              </div>
              <div className="admin-field">
                <label htmlFor="pr-template">Modelo de proposta</label>
                <SearchableSelect
                  id="pr-template"
                  value={form.templateId}
                  onChange={set('templateId')}
                  placeholder="Escolha o modelo"
                  options={templates.map((t) => ({ value: t.id, label: t.name, searchText: t.description }))}
                />
              </div>
              <div className="admin-form-grid">
                <div className="admin-field">
                  <label htmlFor="pr-setup">{form.recurringFeeCents ? 'Implantação' : 'Valor do projeto'}</label>
                  <MoneyInput id="pr-setup" value={form.setupFeeCents} onChange={set('setupFeeCents')} />
                </div>
                <div className="admin-field">
                  <label htmlFor="pr-rec">Mensalidade</label>
                  <MoneyInput id="pr-rec" value={form.recurringFeeCents} onChange={set('recurringFeeCents')} placeholder="Sem mensalidade" />
                </div>
                {form.recurringFeeCents > 0 && (
                  <div className="admin-field">
                    <label htmlFor="pr-period">Período</label>
                    <select id="pr-period" value={form.recurringPeriod} onChange={(e) => set('recurringPeriod')(e.target.value)}>
                      {Object.entries(PERIOD_LABELS).map(([k, p]) => (
                        <option key={k} value={k}>{p.label}</option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="admin-field">
                  <label htmlFor="pr-valid">Válida até</label>
                  <DatePicker
                    id="pr-valid"
                    value={form.validUntil}
                    onChange={set('validUntil')}
                    min={new Date().toISOString().slice(0, 10)}
                    shortcuts={[{ label: '+7 dias', days: 7 }, { label: '+15 dias', days: 15 }, { label: '+30 dias', days: 30 }]}
                  />
                </div>
              </div>
            </section>

            <section className="admin-panel pr-card">
              <h3 className="pr-card__title">2 · Para quem</h3>
              <div className="admin-form-grid">
                <div className="admin-field">
                  <label htmlFor="pr-name">Nome do contato</label>
                  <input id="pr-name" value={form.prospectName} onChange={(e) => set('prospectName')(e.target.value)} placeholder="Ex.: Ana Souza" />
                </div>
                <div className="admin-field">
                  <label htmlFor="pr-company">Empresa</label>
                  <input id="pr-company" value={form.prospectCompany} onChange={(e) => set('prospectCompany')(e.target.value)} placeholder="Ex.: Editora Exemplo" />
                </div>
                <div className="admin-field">
                  <label htmlFor="pr-email">E-mail</label>
                  <EmailInput id="pr-email" value={form.prospectEmail} onChange={set('prospectEmail')} placeholder="contato@empresa.com" />
                </div>
                <div className="admin-field">
                  <label htmlFor="pr-phone">Telefone (opcional)</label>
                  <PhoneInput id="pr-phone" value={form.prospectPhone} onChange={set('prospectPhone')} />
                </div>
              </div>
              <LogoUpload value={form.logo} onChange={set('logo')} />
            </section>

            {template?.variables?.length > 0 && (
              <section className="admin-panel pr-card">
                <h3 className="pr-card__title">3 · Personalize o texto</h3>
                {template.variables.map((v) => (
                  <div className="admin-field" key={v.key}>
                    <label htmlFor={`pr-var-${v.key}`}>
                      {v.label || v.key}
                      {v.required ? '' : ' (opcional)'}
                    </label>
                    {v.type === 'textarea' ? (
                      <textarea
                        id={`pr-var-${v.key}`}
                        rows={4}
                        value={form.variables[v.key] ?? v.defaultValue ?? ''}
                        onChange={(e) => setForm((f) => ({ ...f, variables: { ...f.variables, [v.key]: e.target.value } }))}
                      />
                    ) : (
                      <input
                        id={`pr-var-${v.key}`}
                        value={form.variables[v.key] ?? v.defaultValue ?? ''}
                        onChange={(e) => setForm((f) => ({ ...f, variables: { ...f.variables, [v.key]: e.target.value } }))}
                      />
                    )}
                  </div>
                ))}
              </section>
            )}

            <div className="pr-editor__actions">
              <button type="button" className="admin-btn admin-btn--secondary" disabled={!form.templateId || busy} onClick={() => submit(false)}>
                Salvar rascunho
              </button>
              <button type="submit" className="admin-btn" disabled={!canSend || busy}>
                {busy ? 'Enviando…' : 'Enviar proposta'}
              </button>
            </div>
            {!canSend && form.templateId && (
              <p className="admin-field-hint">
                Para enviar: nome, e-mail válido, valor
                {missingVars.length ? ` e ${missingVars.map((v) => v.label || v.key).join(', ')}` : ''}.
              </p>
            )}
          </form>

          <aside className="pr-preview" aria-label="Prévia da proposta">
            <p className="pr-preview__label">Prévia · como o cliente vai ver</p>
            <div className="pr-preview__sheet">
              <div className="pr-preview__hero">
                {form.logo ? <img src={form.logo} alt="" /> : <span>{(form.prospectCompany || form.prospectName || 'Cliente').slice(0, 2).toUpperCase()}</span>}
                <p>Proposta para {form.prospectCompany || form.prospectName || '…'}</p>
                <strong>{preview?.title || 'Escolha um serviço e um modelo'}</strong>
                <small>
                  {describePrice({ billingType: form.recurringFeeCents ? 'recorrente' : 'unico', ...form })}
                  {form.validUntil ? ` · válida até ${formatDateBR(form.validUntil)}` : ''}
                </small>
              </div>
              <div className="pr-preview__body">
                {preview?.error ? <p className="admin-muted">{preview.error}</p> : preview?.bodyText ? <ProposalBody text={preview.bodyText} /> : <p className="admin-muted">A prévia aparece aqui.</p>}
              </div>
            </div>
          </aside>
        </div>
      </>
    );
  }

  const visible = filter ? proposals.filter((p) => p.status === filter) : proposals;

  return (
    <>
      <AdminPageHeader
        title="Propostas"
        subtitle="Envie, acompanhe a leitura e transforme o aceite em contrato"
        action={
          <button type="button" className="admin-btn" onClick={() => { setForm(EMPTY); setPreview(null); setError(''); setMessage(''); setView('new'); }}>
            Nova proposta
          </button>
        }
      />
      {error && <div className="admin-alert admin-alert--error">{error}</div>}
      {message && <div className="admin-alert admin-alert--success">{message}</div>}

      <div className="pr-funnel" role="tablist" aria-label="Filtrar por status">
        <button type="button" className={!filter ? 'is-active' : ''} onClick={() => setFilter('')}>
          <strong>{proposals.length}</strong>
          <span>Todas</span>
        </button>
        {['rascunho', 'enviada', 'visualizada', 'aceita', 'recusada'].map((key) => (
          <button key={key} type="button" className={filter === key ? 'is-active' : ''} onClick={() => setFilter(key)}>
            <strong>{counts[key] || 0}</strong>
            <span>{STATUS[key].label}</span>
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="admin-panel svc-empty">
          <p>{proposals.length ? 'Nenhuma proposta neste status.' : 'Nenhuma proposta ainda.'}</p>
          {!proposals.length && (
            <button type="button" className="admin-btn" onClick={() => setView('new')}>
              Criar a primeira proposta
            </button>
          )}
        </div>
      ) : (
        <div className="pr-list">
          {visible.map((p) => (
            <article key={p.id} className="pr-item">
              <div className="pr-item__main">
                <div className="pr-item__top">
                  <span className="pr-item__number">{p.number}</span>
                  <ProposalBadge status={p.status} />
                  {p.viewCount > 0 && p.status !== 'aceita' && (
                    <span className="pr-item__views" title={`Primeira leitura: ${new Date(p.viewedAt).toLocaleString('pt-BR')}`}>
                      <i className="far fa-eye" aria-hidden="true" /> {p.viewCount}
                    </span>
                  )}
                </div>
                <h3 className="pr-item__title">{p.title}</h3>
                <p className="pr-item__who">
                  {p.prospectCompany || p.prospectName} · {p.prospectEmail}
                </p>
              </div>
              <div className="pr-item__price">
                <strong>{p.recurringFeeCents ? `${formatCents(p.recurringFeeCents)}${PERIOD_LABELS[p.recurringPeriod || 'mensal'].suffix}` : formatCents(p.setupFeeCents)}</strong>
                {p.recurringFeeCents > 0 && p.setupFeeCents > 0 && <small>+ {formatCents(p.setupFeeCents)} implantação</small>}
                <small>
                  {p.acceptedAt
                    ? `Aceita em ${new Date(p.acceptedAt).toLocaleDateString('pt-BR')}`
                    : p.validUntil
                    ? `Válida até ${formatDateBR(p.validUntil)}`
                    : ''}
                </small>
              </div>
              <div className="pr-item__actions">
                {p.status === 'aceita' && p.contractId && (
                  <button type="button" className="admin-btn admin-btn--sm" onClick={() => onOpenContract?.(p.contractId)}>
                    Ver contrato
                  </button>
                )}
                {['rascunho', 'enviada', 'visualizada'].includes(p.status) && (
                  <>
                    <button type="button" className="admin-btn admin-btn--sm admin-btn--secondary" onClick={() => action(() => billingApi.proposalLink(p.id), 'link')}>
                      Copiar link
                    </button>
                    <button type="button" className="admin-btn admin-btn--sm admin-btn--secondary" onClick={() => action(() => billingApi.resendProposal(p.id), `Proposta ${p.number} reenviada.`)}>
                      {p.status === 'rascunho' ? 'Enviar' : 'Reenviar'}
                    </button>
                    <button
                      type="button"
                      className="admin-btn admin-btn--sm admin-btn--secondary"
                      onClick={() => window.confirm(`Cancelar a proposta ${p.number}? O link deixa de funcionar.`) && action(() => billingApi.cancelProposal(p.id), 'Proposta cancelada.')}
                    >
                      Cancelar
                    </button>
                  </>
                )}
                {p.status === 'recusada' && p.declineReason && <small className="pr-item__reason">“{p.declineReason}”</small>}
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
