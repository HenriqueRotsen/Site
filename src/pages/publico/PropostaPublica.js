import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { publicApi } from '../../api/billing';
import { DocTopbar } from './AssinarContrato';
import '../../styles/PublicDocs.css';

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const money = (c) => brl.format((c || 0) / 100);
const SUFFIX = { mensal: '/mês', trimestral: '/trimestre', semestral: '/semestre', anual: '/ano' };
const dateBR = (iso) => (iso ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR') : '');

function maskCnpj(value) {
  const d = String(value || '').replace(/\D/g, '').slice(0, 14);
  return d
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2');
}

function cnpjValid(raw) {
  const c = String(raw || '').replace(/\D/g, '');
  if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
  const calc = (len) => {
    const weights = len === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const sum = weights.reduce((acc, w, i) => acc + Number(c[i]) * w, 0);
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };
  return calc(12) === Number(c[12]) && calc(13) === Number(c[13]);
}

/** Texto da proposta: "# " vira seção, "- " vira lista, linha em branco separa parágrafos. */
export function ProposalBody({ text }) {
  const blocks = [];
  let list = null;
  let para = [];
  const flushPara = () => {
    if (para.length) blocks.push({ type: 'p', text: para.join(' ') });
    para = [];
  };
  const flushList = () => {
    if (list) blocks.push({ type: 'ul', items: list });
    list = null;
  };
  String(text || '')
    .split('\n')
    .forEach((raw) => {
      const line = raw.trim();
      if (!line) {
        flushPara();
        flushList();
      } else if (line.startsWith('# ')) {
        flushPara();
        flushList();
        blocks.push({ type: 'h', text: line.slice(2) });
      } else if (/^[-•]\s/.test(line)) {
        flushPara();
        list = list || [];
        list.push(line.replace(/^[-•]\s/, ''));
      } else {
        flushList();
        para.push(line);
      }
    });
  flushPara();
  flushList();

  return (
    <div className="pp-body">
      {blocks.map((b, i) =>
        b.type === 'h' ? (
          <h2 key={i}>{b.text}</h2>
        ) : b.type === 'ul' ? (
          <ul key={i}>
            {b.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        ) : (
          <p key={i}>{b.text}</p>
        )
      )}
    </div>
  );
}

/** Página pública da proposta: o interessado lê e aceita sem precisar de cadastro. */
export function PropostaPublica() {
  const { token } = useParams();
  const [state, setState] = useState({ loading: true });
  const [mode, setMode] = useState('view'); // view | accept | decline | accepted | declined
  const [form, setForm] = useState({ name: '', role: '', legalName: '', cnpj: '', email: '', accepted: false });
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await publicApi.getProposal(token);
      setState({ loading: false, p: data.proposal });
      setForm((f) => ({ ...f, name: data.proposal.prospectName, legalName: data.proposal.prospectCompany, email: data.proposal.prospectEmail }));
      if (data.proposal.status === 'aceita') setMode('accepted');
      if (data.proposal.status === 'recusada') setMode('declined');
    } catch (err) {
      setState({ loading: false, error: err.message });
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  if (state.loading) {
    return (
      <div className="pd-page pd-page--paper">
        <DocTopbar label="Proposta comercial" />
        <div className="pd-center"><span className="pd-spinner" aria-hidden="true" /> Carregando proposta…</div>
      </div>
    );
  }
  if (state.error) {
    return (
      <div className="pd-page pd-page--paper">
        <DocTopbar label="Proposta comercial" />
        <div className="pd-center">
          <div className="pd-card pd-card--narrow">
            <h1 className="pd-title">Proposta indisponível</h1>
            <p className="pd-muted">{state.error}</p>
          </div>
        </div>
      </div>
    );
  }

  const p = state.p;
  const open = ['enviada', 'visualizada'].includes(p.status);
  const canAccept = form.name.trim().split(/\s+/).length >= 2 && form.legalName.trim() && cnpjValid(form.cnpj) && form.accepted;

  const accept = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await publicApi.acceptProposal(token, form);
      setMode('accepted');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const decline = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await publicApi.declineProposal(token, { reason });
      setMode('declined');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pd-page pd-page--paper">
      <DocTopbar label="Proposta comercial" right={<span className="pd-topbar__meta">{p.number}</span>} />

      <header className="pp-hero">
        <div className="pp-hero__inner">
          <div className="pp-hero__parties">
            {p.hasLogo ? (
              <img className="pp-hero__logo" src={publicApi.proposalLogoUrl(token)} alt={p.prospectCompany || p.prospectName} />
            ) : (
              <span className="pp-hero__initials" aria-hidden="true">
                {(p.prospectCompany || p.prospectName).split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()}
              </span>
            )}
            <span className="pp-hero__x" aria-hidden="true">×</span>
            <span className="pp-hero__issuer">{p.issuer.name}</span>
          </div>
          <p className="pp-hero__eyebrow">Proposta para {p.prospectCompany || p.prospectName}</p>
          <h1 className="pp-hero__title">{p.title}</h1>
          <p className="pp-hero__meta">
            {p.number} · emitida em {dateBR(p.createdAt)}
            {p.validUntil ? ` · válida até ${dateBR(p.validUntil)}` : ''}
          </p>
        </div>
      </header>

      <main className="pp-main">
        {mode === 'accepted' && (
          <div className="pp-banner pp-banner--ok">
            <i className="fas fa-circle-check" aria-hidden="true" />
            <div>
              <strong>Proposta aceita. Obrigado!</strong>
              <p>O próximo passo é o contrato: você vai receber um e-mail para assiná-lo eletronicamente.</p>
            </div>
          </div>
        )}
        {mode === 'declined' && (
          <div className="pp-banner">
            <i className="fas fa-circle-info" aria-hidden="true" />
            <div>
              <strong>Proposta recusada.</strong>
              <p>Obrigado pelo retorno. Se quiser conversar sobre ajustes, é só responder o e-mail.</p>
            </div>
          </div>
        )}
        {!open && mode === 'view' && (
          <div className="pp-banner">
            <i className="fas fa-circle-info" aria-hidden="true" />
            <div>
              <strong>{p.status === 'expirada' ? 'Esta proposta expirou.' : 'Esta proposta não está mais disponível.'}</strong>
              <p>Fale com {p.issuer.name} para receber uma versão atualizada.</p>
            </div>
          </div>
        )}

        <div className="pp-grid">
          <article className="pp-doc">
            <ProposalBody text={p.bodyText} />
          </article>

          <aside className="pp-side">
            <div className="pp-price">
              <p className="pp-price__label">Investimento</p>
              {p.recurringFeeCents ? (
                <>
                  <p className="pp-price__value">
                    {money(p.recurringFeeCents)}
                    <small>{SUFFIX[p.recurringPeriod || 'mensal']}</small>
                  </p>
                  {p.setupFeeCents > 0 && <p className="pp-price__extra">+ {money(p.setupFeeCents)} de implantação</p>}
                </>
              ) : (
                <p className="pp-price__value">{money(p.setupFeeCents)}</p>
              )}
              {p.deliveryWeeks && <p className="pp-price__extra">Prazo estimado: {p.deliveryWeeks} semanas</p>}

              {open && mode === 'view' && (
                <div className="pp-price__actions">
                  <button type="button" className="pd-btn pd-btn--solid pd-btn--block" onClick={() => setMode('accept')}>
                    Aceitar proposta
                  </button>
                  <button type="button" className="pd-linkbtn" onClick={() => setMode('decline')}>
                    Não tenho interesse
                  </button>
                </div>
              )}
            </div>

            {mode === 'accept' && (
              <form className="pd-card pp-form" onSubmit={accept}>
                <h2 className="pd-subtitle">Aceitar proposta</h2>
                <p className="pd-muted pd-small">Com estes dados eu já preparo o contrato para assinatura.</p>
                <label className="pd-field">
                  <span>Seu nome completo</span>
                  <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" />
                </label>
                <label className="pd-field">
                  <span>Cargo</span>
                  <input value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} placeholder="Ex.: Sócia, Diretora" />
                </label>
                <label className="pd-field">
                  <span>Razão social da empresa</span>
                  <input value={form.legalName} onChange={(e) => setForm({ ...form, legalName: e.target.value })} />
                </label>
                <label className="pd-field">
                  <span>CNPJ</span>
                  <input value={form.cnpj} inputMode="numeric" placeholder="00.000.000/0000-00" onChange={(e) => setForm({ ...form, cnpj: maskCnpj(e.target.value) })} aria-invalid={form.cnpj.length === 18 && !cnpjValid(form.cnpj)} />
                  {form.cnpj.length === 18 && !cnpjValid(form.cnpj) && <small className="pd-error-text">CNPJ inválido</small>}
                </label>
                <label className="pd-field">
                  <span>E-mail para o contrato e as faturas</span>
                  <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </label>
                <label className="pd-check">
                  <input type="checkbox" checked={form.accepted} onChange={(e) => setForm({ ...form, accepted: e.target.checked })} />
                  <span>Li a proposta e aceito as condições, incluindo valores e prazos.</span>
                </label>
                {error && <p className="pd-alert">{error}</p>}
                <button type="submit" className="pd-btn pd-btn--solid pd-btn--block" disabled={!canAccept || busy}>
                  {busy ? 'Enviando…' : 'Confirmar aceite'}
                </button>
                <button type="button" className="pd-linkbtn" onClick={() => setMode('view')}>
                  Voltar
                </button>
              </form>
            )}

            {mode === 'decline' && (
              <form className="pd-card pp-form" onSubmit={decline}>
                <h2 className="pd-subtitle">Recusar proposta</h2>
                <label className="pd-field">
                  <span>Quer contar o motivo? (opcional)</span>
                  <textarea rows={4} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: prazo, orçamento, outro momento" />
                </label>
                {error && <p className="pd-alert">{error}</p>}
                <button type="submit" className="pd-btn pd-btn--ghost pd-btn--block" disabled={busy}>
                  Recusar proposta
                </button>
                <button type="button" className="pd-linkbtn" onClick={() => setMode('view')}>
                  Voltar
                </button>
              </form>
            )}

            <div className="pp-contact">
              <p>Dúvidas?</p>
              <a href={`mailto:${p.issuer.email}`}>{p.issuer.email}</a>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
