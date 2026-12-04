import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { publicApi } from '../../api/billing';
import { DocTopbar } from './AssinarContrato';
import { OtpInput } from '../area-restrita/OtpInput';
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

const SAMPLE_RE = /⟦([^⟧]*)⟧/g;

/** Trechos ⟦assim⟧ são valores de exemplo da prévia do modelo: aparecem marcados. */
function Rich({ text }) {
  const value = String(text || '');
  if (!value.includes('⟦')) return value;
  const out = [];
  let last = 0;
  let m;
  SAMPLE_RE.lastIndex = 0;
  while ((m = SAMPLE_RE.exec(value)) !== null) {
    if (m.index > last) out.push(value.slice(last, m.index));
    out.push(
      <mark key={m.index} className="pp-sample">
        {m[1]}
      </mark>
    );
    last = m.index + m[0].length;
  }
  if (last < value.length) out.push(value.slice(last));
  return out;
}

/** "Rótulo: valor" curto numa lista vira linha de tabela (ex.: Implantação: R$ 6.500,00). */
function splitKeyValue(item) {
  const m = String(item).match(/^([^:]{2,40}):\s+(.+)$/);
  return m ? [m[1].trim(), m[2].trim()] : null;
}

/**
 * Texto da proposta: "# " vira seção numerada, "- " vira lista, "> " vira destaque,
 * linha em branco separa parágrafos. O texto antes da primeira seção é a abertura.
 */
export function ProposalBody({ text }) {
  const sections = [{ title: null, blocks: [] }];
  let list = null;
  let para = [];
  const current = () => sections[sections.length - 1];
  const flushPara = () => {
    if (para.length) current().blocks.push({ type: 'p', text: para.join(' ') });
    para = [];
  };
  const flushList = () => {
    if (list) current().blocks.push({ type: 'ul', items: list });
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
        sections.push({ title: line.slice(2), blocks: [] });
      } else if (line.startsWith('> ')) {
        flushPara();
        flushList();
        current().blocks.push({ type: 'quote', text: line.slice(2) });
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

  const renderBlock = (b, i) => {
    if (b.type === 'quote') {
      return (
        <blockquote key={i} className="pp-callout">
          <Rich text={b.text} />
        </blockquote>
      );
    }
    if (b.type === 'ul') {
      const kv = b.items.map(splitKeyValue);
      if (kv.every(Boolean)) {
        return (
          <dl key={i} className="pp-kv">
            {kv.map(([k, v], j) => (
              <div key={j} className="pp-kv__row">
                <dt>
                  <Rich text={k} />
                </dt>
                <dd>
                  <Rich text={v} />
                </dd>
              </div>
            ))}
          </dl>
        );
      }
      return (
        <ul key={i}>
          {b.items.map((item, j) => (
            <li key={j}>
              <Rich text={item} />
            </li>
          ))}
        </ul>
      );
    }
    return (
      <p key={i}>
        <Rich text={b.text} />
      </p>
    );
  };

  let n = 0;
  return (
    <div className="pp-body">
      {sections.map((sec, si) => {
        if (!sec.title && !sec.blocks.length) return null;
        if (!sec.title) {
          return (
            <div key={si} className="pp-intro">
              {sec.blocks.map(renderBlock)}
            </div>
          );
        }
        n += 1;
        return (
          <section key={si} className="pp-section">
            <h2>
              <span className="pp-section__num">{String(n).padStart(2, '0')}</span>
              <span>
                <Rich text={sec.title} />
              </span>
            </h2>
            {sec.blocks.map(renderBlock)}
          </section>
        );
      })}
    </div>
  );
}

/** Capa escura da proposta (página pública e prévia do modelo). */
export function ProposalHero({ p, logoUrl }) {
  const who = p.prospectCompany || p.prospectName || '';
  return (
    <header className="pp-hero">
      <div className="pp-hero__inner">
        <div className="pp-hero__parties">
          {logoUrl ? (
            <img className="pp-hero__logo" src={logoUrl} alt={who} />
          ) : (
            <span className="pp-hero__initials" aria-hidden="true">
              {who
                .split(/\s+/)
                .slice(0, 2)
                .map((w) => w[0])
                .join('')
                .toUpperCase()}
            </span>
          )}
          <span className="pp-hero__x" aria-hidden="true">
            ×
          </span>
          <span className="pp-hero__issuer">{p.issuer?.name}</span>
        </div>
        <p className="pp-hero__eyebrow">Proposta para {who}</p>
        <h1 className="pp-hero__title">{p.title}</h1>
        <p className="pp-hero__meta">
          {p.number} · emitida em {dateBR(p.createdAt)}
          {p.validUntil ? ` · válida até ${dateBR(p.validUntil)}` : ''}
        </p>
      </div>
    </header>
  );
}

/** Cartão de investimento; `children` recebe as ações (aceitar/recusar). */
export function ProposalPrice({ p, children }) {
  return (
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
      {p.deliveryWeeks ? <p className="pp-price__extra">Prazo estimado: {p.deliveryWeeks} semanas</p> : null}
      {children}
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
  const [codeSent, setCodeSent] = useState(null);
  const [code, setCode] = useState('');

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

  const sendCode = async () => {
    setError('');
    setBusy(true);
    try {
      const res = await publicApi.requestProposalCode(token);
      setCodeSent(res.emailMasked || 'seu e-mail');
      if (res.devCode) setCode(String(res.devCode));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const accept = async (e, override) => {
    if (e?.preventDefault) e.preventDefault();
    const value = String(override ?? code);
    if (value.length !== 6 || busy) return;
    setBusy(true);
    setError('');
    try {
      await publicApi.acceptProposal(token, { ...form, code: value });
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

      <ProposalHero p={p} logoUrl={p.hasLogo ? publicApi.proposalLogoUrl(token) : null} />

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
            <ProposalPrice p={p}>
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
            </ProposalPrice>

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
                <div className="pp-code">
                  <strong>Confirme pelo e-mail</strong>
                  {!codeSent ? (
                    <>
                      <p className="pd-muted pd-small">
                        Para sua segurança, enviaremos um código de 6 dígitos para {p.prospectEmailMasked || 'o e-mail que recebeu a proposta'}.
                      </p>
                      <button type="button" className="pd-btn pd-btn--ghost pd-btn--block" onClick={sendCode} disabled={!canAccept || busy}>
                        {busy ? 'Enviando…' : 'Enviar código'}
                      </button>
                    </>
                  ) : (
                    <>
                      <p className="pd-muted pd-small">Código enviado para {codeSent}.</p>
                      <OtpInput
                        id="proposal-otp"
                        value={code}
                        onChange={(next) => {
                          setCode(next);
                          if (next.length === 6) accept(null, next);
                        }}
                        autoFocus
                        disabled={busy}
                      />
                      <button type="button" className="pd-linkbtn" onClick={sendCode} disabled={busy}>
                        Reenviar código
                      </button>
                    </>
                  )}
                </div>
                {error && <p className="pd-alert">{error}</p>}
                <button type="submit" className="pd-btn pd-btn--solid pd-btn--block" disabled={!canAccept || !codeSent || code.length !== 6 || busy}>
                  {busy ? 'Confirmando…' : 'Confirmar aceite'}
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
