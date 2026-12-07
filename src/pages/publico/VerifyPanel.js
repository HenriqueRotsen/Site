import React, { useCallback, useEffect, useRef, useState } from 'react';
import { publicApi } from '../../api/billing';
import { formatDateTime } from './AssinarContrato';
import '../../styles/PublicDocs.css';

async function sha256File(file) {
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function Check({ ok, children }) {
  return (
    <li className={ok ? 'is-ok' : 'is-bad'}>
      <i className={ok ? 'fas fa-circle-check' : 'fas fa-circle-xmark'} aria-hidden="true" />
      {children}
    </li>
  );
}

/**
 * Verificação de autenticidade: pelo código impresso no contrato ou pelo próprio PDF
 * (o hash do arquivo é calculado no navegador; o arquivo não é enviado).
 */
export function VerifyPanel({ initialCode = '', tone = 'light' }) {
  const [code, setCode] = useState(initialCode);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState('');
  const fileRef = useRef(null);

  const run = useCallback(async (value) => {
    const clean = String(value || '').toLowerCase().replace(/[^a-f0-9]/g, '');
    setError('');
    setResult(null);
    if (clean.length !== 64) {
      setError('O código tem 64 caracteres (letras de a a f e números).');
      return;
    }
    setBusy(true);
    try {
      setResult(await publicApi.verify(clean));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (initialCode) run(initialCode);
  }, [initialCode, run]);

  const onFile = async (file) => {
    if (!file) return;
    if (file.type && file.type !== 'application/pdf') {
      setError('Envie o arquivo PDF do contrato.');
      return;
    }
    setFileName(file.name);
    const hash = await sha256File(file);
    setCode(hash);
    run(hash);
  };

  const valid = result?.found && result.intact && result.signersOk && result.sealOk && (!result.pq?.present || result.pq.valid);
  const signed = valid && result.status === 'assinado';

  return (
    <div className={`vp vp--${tone}`}>
      <form
        className="vp-form"
        onSubmit={(e) => {
          e.preventDefault();
          run(code);
        }}
      >
        <label className="pd-field">
          <span>Código de verificação</span>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.trim())}
            placeholder="Cole o código SHA-256 impresso no contrato"
            spellCheck={false}
            className="vp-code"
          />
        </label>
        <button type="submit" className="pd-btn pd-btn--solid" disabled={busy}>
          {busy ? 'Verificando…' : 'Verificar'}
        </button>
      </form>

      <div
        className={`vp-drop${dragging ? ' is-dragging' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          onFile(e.dataTransfer.files?.[0]);
        }}
        onClick={() => fileRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileRef.current?.click()}
      >
        <i className="fas fa-file-shield" aria-hidden="true" />
        <span>
          <strong>Ou solte aqui o PDF do contrato</strong>
          <small>{fileName || 'O arquivo é conferido no seu navegador e não é enviado a ninguém.'}</small>
        </span>
        <input ref={fileRef} type="file" accept="application/pdf" hidden onChange={(e) => onFile(e.target.files?.[0])} />
      </div>

      {error && <p className="pd-alert">{error}</p>}

      {result && !result.found && (
        <div className="vp-result vp-result--bad">
          <i className="fas fa-triangle-exclamation" aria-hidden="true" />
          <div>
            <strong>Documento não encontrado</strong>
            <p>Nenhum contrato emitido por esta plataforma tem este código. Se você enviou um PDF, ele pode ter sido alterado.</p>
          </div>
        </div>
      )}

      {result?.found && (
        <div className={`vp-result ${signed ? 'vp-result--ok' : valid ? 'vp-result--pending' : 'vp-result--bad'}`}>
          <i
            className={signed ? 'fas fa-shield-halved' : valid ? 'fas fa-hourglass-half' : 'fas fa-triangle-exclamation'}
            aria-hidden="true"
          />
          <div className="vp-result__body">
            <strong>
              {signed
                ? 'Documento autêntico e assinado'
                : valid
                ? 'Documento autêntico, aguardando assinatura'
                : 'Atenção: o documento não confere'}
            </strong>
            <p>
              Contrato {result.number}
              {result.revision ? ` · revisão ${result.revision}` : ''} · {result.company}
              {result.matchedBy === 'pdf-assinado' ? ' · conferido pelo PDF assinado' : ''}
            </p>
            <ul className="vp-checks">
              <Check ok={result.intact}>Texto idêntico ao enviado para assinatura</Check>
              <Check ok={result.signersOk}>Cada assinatura se refere a este texto</Check>
              <Check ok={result.sealOk}>Registro selado pelo servidor, sem alterações</Check>
              {result.pq?.present && (
                <Check ok={result.pq.valid}>
                  Selo pós-quântico {result.pq.algorithm} ({result.pq.standard}) válido
                </Check>
              )}
            </ul>
            <div className="vp-signers">
              {result.signers.map((s) => (
                <div key={s.side} className="vp-signer">
                  <span>{s.side}</span>
                  <strong>{s.name}</strong>
                  {s.cpf && <small>CPF {s.cpf}</small>}
                  <small>Assinado em {formatDateTime(s.signedAt)}</small>
                </div>
              ))}
              {result.signers.length < 2 && (
                <div className="vp-signer vp-signer--pending">
                  <span>Contratante</span>
                  <strong>Aguardando assinatura</strong>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
