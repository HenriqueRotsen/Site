import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { publicApi } from '../../api/billing';
import { OtpInput } from '../area-restrita/OtpInput';
import LogoHr from '../../components/images/hr-cinza.png';
import '../../styles/PublicDocs.css';

function maskCpf(value) {
  const d = String(value || '').replace(/\D/g, '').slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
}

function cpfValid(raw) {
  const cpf = String(raw || '').replace(/\D/g, '');
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  const calc = (len) => {
    let sum = 0;
    for (let i = 0; i < len; i += 1) sum += Number(cpf[i]) * (len + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return calc(9) === Number(cpf[9]) && calc(10) === Number(cpf[10]);
}

export function formatDateTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

export function DocTopbar({ label, right }) {
  return (
    <header className="pd-topbar">
      <Link to="/" className="pd-topbar__brand" aria-label="Henrique Rotsen">
        <img src={LogoHr} alt="" />
        <span>{label}</span>
      </Link>
      {right}
    </header>
  );
}

/** Página pública de assinatura do contrato (link pessoal enviado por e-mail). */
export function AssinarContrato() {
  const { token } = useParams();
  const [state, setState] = useState({ loading: true });
  const [read, setRead] = useState(false);
  const [form, setForm] = useState({ name: '', role: '', cpf: '' });
  const [codeSent, setCodeSent] = useState(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [signed, setSigned] = useState(null);

  const load = useCallback(async () => {
    try {
      const data = await publicApi.getSign(token);
      setState({ loading: false, contract: data.contract, expired: data.expired });
      if (data.contract.status === 'assinado') setSigned(data.contract);
    } catch (err) {
      setState({ loading: false, error: err.message });
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const nameOk = form.name.trim().split(/\s+/).length >= 2;
  const cpfOk = cpfValid(form.cpf);
  const ready = read && nameOk && cpfOk;

  const sendCode = async () => {
    setError('');
    setBusy(true);
    try {
      const res = await publicApi.requestSignCode(token);
      setCodeSent(res.emailMasked || 'seu e-mail');
      if (res.devCode) setCode(String(res.devCode));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const sign = async (event, override) => {
    if (event?.preventDefault) event.preventDefault();
    const value = String(override ?? code);
    if (value.length !== 6 || busy) return;
    setError('');
    setBusy(true);
    try {
      const res = await publicApi.confirmSign(token, { ...form, code: value, accepted: true });
      setSigned(res.contract);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (state.loading) {
    return (
      <div className="pd-page">
        <DocTopbar label="Assinatura eletrônica" />
        <div className="pd-center"><span className="pd-spinner" aria-hidden="true" /> Carregando contrato…</div>
      </div>
    );
  }

  if (state.error) {
    return (
      <div className="pd-page">
        <DocTopbar label="Assinatura eletrônica" />
        <div className="pd-center">
          <div className="pd-card pd-card--narrow">
            <h1 className="pd-title">Link indisponível</h1>
            <p className="pd-muted">{state.error}</p>
            <p className="pd-muted">Se você recebeu um e-mail mais recente, use o link dele.</p>
          </div>
        </div>
      </div>
    );
  }

  const c = signed || state.contract;
  const pdfUrl = publicApi.signPdfUrl(token);

  return (
    <div className="pd-page">
      <DocTopbar
        label="Assinatura eletrônica"
        right={<span className="pd-topbar__meta">Contrato {c.number}{c.revision ? ` · rev. ${c.revision}` : ''}</span>}
      />

      <div className="pd-sign">
        <section className="pd-sign__doc" aria-label="Documento">
          <div className="pd-sign__doc-bar">
            <span>{c.clientLegalName}</span>
            <a href={pdfUrl} target="_blank" rel="noopener noreferrer" className="pd-link">
              <i className="fas fa-file-pdf" aria-hidden="true" /> Abrir PDF
            </a>
          </div>
          <iframe
            title={`Contrato ${c.number}`}
            className="pd-sign__frame"
            sandbox=""
            srcDoc={c.documentHtml}
          />
        </section>

        <aside className="pd-sign__panel">
          {signed ? (
            <div className="pd-card pd-done">
              <span className="pd-done__icon" aria-hidden="true"><i className="fas fa-check" /></span>
              <h1 className="pd-title">Contrato assinado</h1>
              <p className="pd-muted">
                Assinado por todas as partes em {formatDateTime(c.signedAt)}. A via final foi enviada ao seu e-mail.
              </p>
              <div className="pd-hash">
                <span>Código de verificação</span>
                <code>{c.contentHash}</code>
              </div>
              <div className="pd-actions">
                <a href={pdfUrl} target="_blank" rel="noopener noreferrer" className="pd-btn pd-btn--solid">
                  Baixar contrato assinado
                </a>
                <Link to={`/verificar?codigo=${c.contentHash}`} className="pd-btn pd-btn--ghost">
                  Verificar autenticidade
                </Link>
              </div>
            </div>
          ) : state.expired || c.status !== 'pendente' ? (
            <div className="pd-card">
              <h1 className="pd-title">{c.status === 'cancelado' ? 'Assinatura cancelada' : 'Link expirado'}</h1>
              <p className="pd-muted">Peça um novo link a quem enviou o contrato.</p>
            </div>
          ) : (
            <form className="pd-card pd-steps" onSubmit={sign}>
              <h1 className="pd-title">Assinar contrato</h1>
              <p className="pd-muted">Leva menos de 2 minutos. Sua assinatura tem validade jurídica (MP 2.200-2/2001 e Lei 14.063/2020).</p>

              {c.issuerSignature && (
                <div className="pd-signed-by">
                  <i className="fas fa-circle-check" aria-hidden="true" />
                  <span>
                    Já assinado por <strong>{c.issuerSignature.name}</strong>
                    <small>{formatDateTime(c.issuerSignature.signedAt)}</small>
                  </span>
                </div>
              )}

              {c.security?.seal && (
                <div className="pd-pq">
                  <div className="pd-pq__head">
                    <span className="pd-pq__icon" aria-hidden="true">
                      <i className="fas fa-shield-halved" />
                    </span>
                    <div>
                      <strong>Assinatura com criptografia pós-quântica</strong>
                      <small>
                        {c.security.seal.algorithm} · {c.security.seal.standard}
                      </small>
                    </div>
                  </div>
                  <ul>
                    <li>
                      O registro da sua assinatura é selado com <strong>ML-DSA-65</strong>, algoritmo de assinatura digital resistente a
                      computadores quânticos, padronizado pelo NIST (Instituto Nacional de Padrões e Tecnologia dos EUA) na norma{' '}
                      <strong>FIPS 204</strong>.
                    </li>
                    <li>O texto do contrato é protegido por hash SHA-256: qualquer alteração depois do envio invalida o documento.</li>
                    <li>Sua identidade é confirmada por um código enviado ao seu e-mail, e o registro guarda data, hora e IP.</li>
                  </ul>
                </div>
              )}

              <ol className="pd-steps__list">
                <li className={read ? 'is-done' : ''}>
                  <span className="pd-steps__num">1</span>
                  <div>
                    <strong>Leia o documento</strong>
                    <label className="pd-check">
                      <input type="checkbox" checked={read} onChange={(e) => setRead(e.target.checked)} disabled={Boolean(codeSent)} />
                      <span>
                        Li o contrato inteiro, concordo com os termos e reconheço esta assinatura eletrônica como minha
                        {c.security?.seal
                          ? `, ciente de que ela será registrada e selada com criptografia pós-quântica ${c.security.seal.algorithm} (${c.security.seal.standard}).`
                          : '.'}
                      </span>
                    </label>
                  </div>
                </li>
                <li className={nameOk && cpfOk ? 'is-done' : ''}>
                  <span className="pd-steps__num">2</span>
                  <div className="pd-fields">
                    <strong>Quem está assinando</strong>
                    <label className="pd-field">
                      <span>Nome completo</span>
                      <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" disabled={Boolean(codeSent)} placeholder="Como no documento de identidade" />
                    </label>
                    <div className="pd-fields__row">
                      <label className="pd-field">
                        <span>CPF</span>
                        <input
                          value={form.cpf}
                          inputMode="numeric"
                          onChange={(e) => setForm({ ...form, cpf: maskCpf(e.target.value) })}
                          disabled={Boolean(codeSent)}
                          placeholder="000.000.000-00"
                          aria-invalid={form.cpf.length === 14 && !cpfOk}
                        />
                        {form.cpf.length === 14 && !cpfOk && <small className="pd-error-text">CPF inválido</small>}
                      </label>
                      <label className="pd-field">
                        <span>Cargo</span>
                        <input value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} disabled={Boolean(codeSent)} placeholder="Ex.: Sócio, Diretor" />
                      </label>
                    </div>
                  </div>
                </li>
                <li className={code.length === 6 ? 'is-done' : ''}>
                  <span className="pd-steps__num">3</span>
                  <div>
                    <strong>Confirme pelo e-mail</strong>
                    {!codeSent ? (
                      <>
                        <p className="pd-muted pd-small">Enviaremos um código de 6 dígitos para {c.sendEmailMasked}.</p>
                        <button type="button" className="pd-btn pd-btn--ghost" onClick={sendCode} disabled={!ready || busy}>
                          {busy ? 'Enviando…' : 'Enviar código'}
                        </button>
                      </>
                    ) : (
                      <>
                        <p className="pd-muted pd-small">Código enviado para {codeSent}.</p>
                        <OtpInput
                          id="sign-otp"
                          value={code}
                          onChange={(next) => {
                            setCode(next);
                            if (next.length === 6) sign(null, next);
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
                </li>
              </ol>

              {error && <p className="pd-alert">{error}</p>}

              <button type="submit" className="pd-btn pd-btn--solid pd-btn--block" disabled={!codeSent || code.length !== 6 || busy}>
                {busy ? 'Assinando…' : 'Assinar contrato'}
              </button>
              <p className="pd-fineprint">
                Registramos nome, CPF, e-mail, data, hora e IP junto com o código do documento. <Link to="/privacidade">Privacidade</Link>
              </p>
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}
