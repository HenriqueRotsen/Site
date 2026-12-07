// Assinatura eletrônica de contratos.
//
// Integridade:
//   content_hash  = SHA-256 do documento completo congelado no envio (document_html)
//   evidence_hmac = HMAC-SHA256 (chave do servidor) sobre o hash + registros das duas assinaturas
//   pq_seal_json  = assinatura digital pós-quântica ML-DSA-65 (NIST FIPS 204) sobre a mesma evidência,
//                   verificável por qualquer pessoa com a chave pública (/public/signing-key)
// O hash prova que o texto não mudou; os selos provam que o registro de assinaturas foi gerado
// por este servidor e não foi editado depois. Um gatilho no banco impede alterar contrato assinado.
//
// Base legal: MP 2.200-2/2001, art. 10, § 2º, e Lei 14.063/2020 (assinatura eletrônica entre
// particulares, admitida pelas partes).

import { hmacSha256Hex, sha256Hex } from './crypto.js';
import { pqSeal, pqVerify, PQ_ALGORITHM, PQ_STANDARD } from './pq-seal.js';

export const SIGN_LINK_DAYS = 30;
export const SIGN_OTP_MINUTES = 10;
export const SIGN_OTP_MAX_ATTEMPTS = 5;

export const ISSUER_METHOD =
  'Assinatura eletrônica do emitente na plataforma (sessão autenticada com verificação em duas etapas)';
export const CLIENT_METHOD =
  'Assinatura eletrônica por link pessoal e código de verificação enviado ao e-mail do signatário';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function signingSecret(env) {
  const secret = env.SIGNATURE_SECRET || env.SESSION_SECRET;
  if (!secret) throw new Error('Chave de assinatura não configurada (SIGNATURE_SECRET).');
  return secret;
}

export function siteBase(env) {
  return String(env.SITE_URL || 'https://henriquerotsen.com.br').replace(/\/$/, '');
}

export function signUrl(env, token) {
  return `${siteBase(env)}/#/assinar/${token}`;
}

export function verifyUrl(env, hash) {
  return `${siteBase(env)}/#/verificar?codigo=${hash}`;
}

export async function documentHash(documentHtml) {
  return sha256Hex(String(documentHtml || ''));
}

// ---------- CPF ----------

export function normalizeCpf(value) {
  return String(value || '').replace(/\D/g, '');
}

export function validateCpf(raw) {
  const cpf = normalizeCpf(raw);
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  const calc = (len) => {
    let sum = 0;
    for (let i = 0; i < len; i += 1) sum += Number(cpf[i]) * (len + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return calc(9) === Number(cpf[9]) && calc(10) === Number(cpf[10]);
}

export function maskCpf(raw) {
  const cpf = normalizeCpf(raw);
  return cpf.length === 11 ? `***.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-**` : '';
}

export function normalizeName(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** "Maria da Silva Souza" -> "Maria S. S." (para a página pública de verificação) */
export function abbreviateName(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] || '';
  const stop = new Set(['da', 'de', 'do', 'das', 'dos', 'e']);
  return [parts[0], ...parts.slice(1).filter((p) => !stop.has(p.toLowerCase())).map((p) => `${p[0].toUpperCase()}.`)].join(' ');
}

export function maskEmail(email) {
  const [user, domain] = String(email || '').split('@');
  if (!domain) return '';
  return `${user.slice(0, 2)}${'*'.repeat(Math.max(2, user.length - 2))}@${domain}`;
}

// ---------- Registros de assinatura ----------

export function issuerSignatureRecord({ issuer, adminEmail, ip, userAgent, hash, at = new Date() }) {
  return {
    role: 'contratada',
    name: issuer.issuerCivilName || issuer.issuerName || issuer.issuerLegalName || '',
    company: issuer.issuerLegalName || '',
    document: issuer.issuerCnpj || '',
    email: issuer.issuerEmail || adminEmail || '',
    ip: ip || '',
    user_agent: String(userAgent || '').slice(0, 300),
    content_hash: hash,
    method: ISSUER_METHOD,
    signed_at: at.toISOString(),
  };
}

export function clientSignatureRecord({
  name,
  cpf,
  cpfHash,
  role,
  company,
  companyDocument,
  email,
  ip,
  userAgent,
  hash,
  otpVerifiedAt,
  at = new Date(),
}) {
  return {
    role: 'contratante',
    name: String(name || '').trim(),
    signer_role: String(role || '').trim().slice(0, 80),
    cpf_masked: maskCpf(cpf),
    cpf_hash: cpfHash,
    company: company || '',
    document: companyDocument || '',
    email: email || '',
    ip: ip || '',
    user_agent: String(userAgent || '').slice(0, 300),
    content_hash: hash,
    otp_verified_at: otpVerifiedAt,
    method: CLIENT_METHOD,
    signed_at: at.toISOString(),
  };
}

export function canonicalEvidence({ contractId, number, revision, contentHash, issuerSignature, clientSignature }) {
  return JSON.stringify({
    contractId,
    number,
    revision: Number(revision) || 0,
    contentHash,
    issuer: issuerSignature || null,
    client: clientSignature || null,
  });
}

export async function evidenceHmac(env, evidence) {
  return hmacSha256Hex(signingSecret(env), canonicalEvidence(evidence));
}

/** Selo pós-quântico (ML-DSA-65) da mesma evidência; null se a chave não estiver configurada. */
export async function evidencePqSeal(env, evidence, at = new Date()) {
  return pqSeal(env, canonicalEvidence(evidence), at);
}

export function parseJson(raw) {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** Confere hash do documento, hash dentro de cada assinatura e o selo HMAC. */
export async function verifyContractRow(env, row) {
  const issuerSignature = parseJson(row.issuer_signature_json);
  const clientSignature = parseJson(row.client_signature_json);
  const intact = Boolean(row.document_html) && (await documentHash(row.document_html)) === row.content_hash;
  const signersOk = [issuerSignature, clientSignature]
    .filter(Boolean)
    .every((sig) => sig.content_hash === row.content_hash);
  let sealOk = false;
  if (row.evidence_hmac) {
    const expected = await evidenceHmac(env, {
      contractId: row.id,
      number: row.number,
      revision: row.revision,
      contentHash: row.content_hash,
      issuerSignature,
      clientSignature,
    });
    sealOk = expected === row.evidence_hmac;
  }
  const pq = await pqVerify(
    env,
    canonicalEvidence({
      contractId: row.id,
      number: row.number,
      revision: row.revision,
      contentHash: row.content_hash,
      issuerSignature,
      clientSignature,
    }),
    parseJson(row.pq_seal_json)
  );
  return { intact, signersOk, sealOk, pq, issuerSignature, clientSignature };
}

// ---------- Certificado anexado ao PDF ----------

function formatDateTimeBR(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function signerBlock(title, sig, pendingText) {
  if (!sig) {
    return `<div class="sig-cert__signer sig-cert__signer--pending">
      <p class="sig-cert__role">${escapeHtml(title)}</p>
      <p class="sig-cert__pending">${escapeHtml(pendingText)}</p>
    </div>`;
  }
  const rows = [
    ['Nome', sig.name],
    sig.signer_role ? ['Cargo', sig.signer_role] : null,
    sig.cpf_masked ? ['CPF', sig.cpf_masked] : null,
    sig.company ? ['Empresa', sig.company] : null,
    sig.document ? ['CNPJ', sig.document] : null,
    ['E-mail', sig.email],
    ['Assinado em', `${formatDateTimeBR(sig.signed_at)} (horário de Brasília)`],
    ['IP', sig.ip || '—'],
    ['Método', sig.method],
  ].filter(Boolean);
  return `<div class="sig-cert__signer">
    <p class="sig-cert__role">${escapeHtml(title)}</p>
    <p class="sig-cert__name">${escapeHtml(sig.name)}</p>
    <table>${rows.map(([k, v]) => `<tr><th>${escapeHtml(k)}</th><td>${escapeHtml(v)}</td></tr>`).join('')}</table>
  </div>`;
}

export function signatureCertificateHtml({ env, number, revision, hash, issuerSignature, clientSignature, pqSeal = null }) {
  const complete = Boolean(issuerSignature && clientSignature);
  return `<section class="sig-cert">
  <style>
    .sig-cert{page-break-before:always;break-before:page;font-family:Arial,Helvetica,sans-serif;color:#191919;padding:32px 40px}
    .sig-cert h2{font-family:Georgia,serif;font-size:20px;margin:0 0 4px;letter-spacing:.02em}
    .sig-cert__lead{font-size:11px;color:#555;margin:0 0 16px}
    .sig-cert__status{display:inline-block;font-size:10px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;padding:4px 10px;border-radius:99px;margin-bottom:14px}
    .sig-cert__status--ok{background:#e7f5ec;color:#1f7a45}.sig-cert__status--pending{background:#fdf3e1;color:#8a5a00}
    .sig-cert__grid{display:flex;gap:12px}
    .sig-cert__signer{flex:1;border:1px solid #ddd;border-radius:10px;padding:12px 14px}
    .sig-cert__signer--pending{background:#fafafa}
    .sig-cert__role{font-size:9px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#8a7550;margin:0 0 6px}
    .sig-cert__name{font-family:Georgia,serif;font-style:italic;font-size:17px;margin:0 0 8px}
    .sig-cert__pending{font-size:11px;color:#8a5a00;margin:0}
    .sig-cert table{width:100%;border-collapse:collapse;font-size:9.5px}
    .sig-cert th{text-align:left;color:#777;font-weight:600;padding:2px 8px 2px 0;vertical-align:top;white-space:nowrap}
    .sig-cert td{padding:2px 0;word-break:break-word}
    .sig-cert__hash{margin-top:14px;border:1px dashed #bbb;border-radius:10px;padding:12px 14px;font-size:10px}
    .sig-cert__hash code{display:block;font-family:'Courier New',monospace;font-size:10.5px;word-break:break-all;margin:4px 0 8px;color:#000}
    .sig-cert__legal{font-size:9px;color:#666;line-height:1.5;margin-top:12px}
    .sig-cert__pq{margin-top:12px;border:1px solid #c9b48a;background:#faf7f0;border-radius:10px;padding:12px 14px;font-size:10px;line-height:1.5}
    .sig-cert__pq strong{display:block;font-size:10.5px;margin-bottom:2px}
    .sig-cert__pq code{font-family:'Courier New',monospace;font-size:9.5px;word-break:break-all;color:#000}
  </style>
  <h2>Registro de assinaturas eletrônicas</h2>
  <p class="sig-cert__lead">Contrato ${escapeHtml(number)}${revision ? ` · revisão ${escapeHtml(String(revision))}` : ''}</p>
  <span class="sig-cert__status ${complete ? 'sig-cert__status--ok' : 'sig-cert__status--pending'}">${
    complete ? 'Assinado por todas as partes' : 'Aguardando assinatura do contratante'
  }</span>
  <div class="sig-cert__grid">
    ${signerBlock('Contratada', issuerSignature, 'Aguardando assinatura')}
    ${signerBlock('Contratante', clientSignature, 'Aguardando assinatura pelo link enviado ao e-mail do contratante.')}
  </div>
  <div class="sig-cert__hash">
    <strong>Código de verificação (SHA-256 do documento)</strong>
    <code>${escapeHtml(hash)}</code>
    Para conferir a autenticidade, acesse <strong>${escapeHtml(siteBase(env).replace(/^https?:\/\//, ''))}/#/verificar</strong> e informe o código acima.
  </div>
  ${
    pqSeal
      ? `<div class="sig-cert__pq">
    <strong>Selo criptográfico pós-quântico · ${escapeHtml(pqSeal.algorithm || PQ_ALGORITHM)} (${escapeHtml(pqSeal.standard || PQ_STANDARD)})</strong>
    O registro de assinaturas acima é assinado digitalmente com ML-DSA-65, algoritmo resistente a computadores quânticos
    padronizado pelo NIST (FIPS 204, 2024). O selo é conferido com a chave pública da plataforma na página de verificação.
    <br />Chave: <code>${escapeHtml(pqSeal.keyId)}</code> · Evidência (SHA-256): <code>${escapeHtml(pqSeal.evidenceSha256)}</code>
    <br />Selado em ${escapeHtml(formatDateTimeBR(pqSeal.sealedAt))} (horário de Brasília)
  </div>`
      : ''
  }
  <p class="sig-cert__legal">
    Documento assinado eletronicamente nos termos da Medida Provisória nº 2.200-2/2001, art. 10, § 2º, e da Lei nº 14.063/2020,
    cujo meio de comprovação de autoria e integridade foi aceito pelas partes. Cada assinatura registra nome, documento, e-mail,
    data e hora, endereço IP e o código do documento assinado. O registro é selado pelo servidor (HMAC-SHA256${pqSeal ? ' e ML-DSA-65' : ''}), e qualquer
    alteração no texto após o envio invalida o código de verificação.
  </p>
</section>`;
}

/** Acrescenta o certificado ao final do documento (o hash cobre só o documento). */
export function withCertificate(documentHtml, certificateHtml) {
  const html = String(documentHtml || '');
  const idx = html.lastIndexOf('</body>');
  return idx === -1 ? `${html}${certificateHtml}` : `${html.slice(0, idx)}${certificateHtml}${html.slice(idx)}`;
}
