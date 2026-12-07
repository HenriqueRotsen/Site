// Rotas públicas (sem login): assinatura de contrato por link pessoal e verificação de autenticidade.
import { json, readJson, corsHeaders } from '../lib/http.js';
import { nowIso, sha256Hex, otpCode, addMinutes, isExpired, uuid, hmacSha256Hex } from '../lib/crypto.js';
import { audit, checkRateLimit } from '../lib/audit.js';
import { sha256Bytes } from '../lib/pdf.js';
import { renderPdfFromHtml } from '../lib/pdf-render.js';
import { pqPublicKey, pqConfigured, PQ_ALGORITHM, PQ_STANDARD } from '../lib/pq-seal.js';
import { contractPdfFilename } from '../lib/contract-files.js';
import {
  deliverEmail,
  isDevMail,
  signCodeEmailHtml,
  contractSignedEmailHtml,
  ownerCopyEmails,
  mergeCcEmails,
} from '../lib/email.js';
import {
  SIGN_OTP_MINUTES,
  SIGN_OTP_MAX_ATTEMPTS,
  documentHash,
  clientSignatureRecord,
  evidenceHmac,
  evidencePqSeal,
  signatureCertificateHtml,
  withCertificate,
  verifyContractRow,
  verifyUrl,
  validateCpf,
  normalizeCpf,
  maskEmail,
  abbreviateName,
  parseJson,
  signingSecret,
} from '../lib/signature.js';
import { onContractSigned } from '../lib/billing-flow.js';

const FROM = 'Henrique Rotsen <contato@henriquerotsen.com.br>';

function bytesToBase64(bytes) {
  const arr = new Uint8Array(bytes);
  let binary = '';
  for (let i = 0; i < arr.length; i += 0x8000) binary += String.fromCharCode(...arr.subarray(i, i + 0x8000));
  return btoa(binary);
}

function pdfResponse(bytes, filename, origin) {
  return new Response(bytes, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${filename}"`,
      'Cache-Control': 'private, no-store',
      ...corsHeaders(origin),
    },
  });
}

async function loadByToken(db, token) {
  if (!/^[a-f0-9]{64}$/.test(String(token || ''))) return null;
  const hash = await sha256Hex(token);
  return db
    .prepare(
      `SELECT c.*, cl.legal_name AS client_name FROM contracts c
       JOIN clients cl ON cl.id = c.client_id
       WHERE c.sign_token_hash = ?`
    )
    .bind(hash)
    .first();
}

function sigSummary(sig) {
  if (!sig) return null;
  return {
    name: sig.name,
    role: sig.signer_role || null,
    company: sig.company || null,
    email: maskEmail(sig.email),
    signedAt: sig.signed_at,
    method: sig.method,
  };
}

function publicContractView(row, env) {
  return {
    number: row.number,
    revision: row.revision || 0,
    clientLegalName: row.client_legal_name || row.client_name,
    clientCnpj: row.client_cnpj_formatted || '',
    sendEmailMasked: maskEmail(row.send_email),
    status: row.signature_status,
    contentHash: row.content_hash,
    linkExpiresAt: row.sign_token_expires_at,
    signedAt: row.signed_at,
    issuerSignature: sigSummary(parseJson(row.issuer_signature_json)),
    clientSignature: sigSummary(parseJson(row.client_signature_json)),
    documentHtml: row.document_html,
    security: {
      contentHash: 'SHA-256',
      // A assinatura do cliente é selada com ML-DSA-65 sempre que a chave estiver configurada.
      seal: pqConfigured(env) ? { algorithm: PQ_ALGORITHM, standard: PQ_STANDARD } : null,
    },
  };
}

export async function handlePublicSign(request, env, origin, path) {
  if (!path.startsWith('/public/sign') && !path.startsWith('/public/verify')) return null;
  const ip = request.headers.get('CF-Connecting-IP') || '';
  const userAgent = request.headers.get('User-Agent') || '';

  // ---------- Chave pública do selo pós-quântico (transparência) ----------
  if (path === '/public/signing-key' && request.method === 'GET') {
    const key = await pqPublicKey(env);
    if (!key) return json({ error: 'Selo pós-quântico não configurado.' }, 404, origin);
    return new Response(JSON.stringify(key, null, 2), {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=3600', ...corsHeaders(origin) },
    });
  }

  // ---------- Verificação de autenticidade ----------
  if (path === '/public/verify' && request.method === 'GET') {
    const limit = await checkRateLimit(env.DB, `verify:${ip}`, 30, 10);
    if (!limit.allowed) return json({ error: 'Muitas consultas. Tente de novo em alguns minutos.' }, 429, origin);
    const code = String(new URL(request.url).searchParams.get('code') || '').toLowerCase().replace(/[^a-f0-9]/g, '');
    if (code.length !== 64) return json({ error: 'Informe o código de verificação completo (64 caracteres).' }, 400, origin);

    const row = await env.DB.prepare(
      `SELECT c.*, cl.legal_name AS client_name FROM contracts c JOIN clients cl ON cl.id = c.client_id
       WHERE c.content_hash = ? OR c.signed_pdf_checksum = ? OR (c.pdf_checksum = ? AND c.content_hash IS NOT NULL)
       ORDER BY c.updated_at DESC LIMIT 1`
    )
      .bind(code, code, code)
      .first();
    if (!row) return json({ found: false }, 200, origin);

    const check = await verifyContractRow(env, row);
    const matchedBy = row.content_hash === code ? 'documento' : row.signed_pdf_checksum === code ? 'pdf-assinado' : 'pdf-pendente';
    const company = String(row.client_legal_name || row.client_name || '');
    return json(
      {
        found: true,
        matchedBy,
        number: row.number,
        revision: row.revision || 0,
        status: row.signature_status,
        sentAt: row.sent_at,
        signedAt: row.signed_at,
        contentHash: row.content_hash,
        company: company.split(/\s+/).slice(0, 3).join(' ') + (company.split(/\s+/).length > 3 ? '…' : ''),
        intact: check.intact,
        signersOk: check.signersOk,
        sealOk: check.sealOk,
        pq: {
          present: check.pq.present,
          valid: check.pq.valid,
          algorithm: PQ_ALGORITHM,
          standard: PQ_STANDARD,
          keyId: check.pq.keyId || null,
          sealedAt: check.pq.sealedAt || null,
        },
        signers: [
          check.issuerSignature && { side: 'Contratada', name: check.issuerSignature.name, signedAt: check.issuerSignature.signed_at, method: check.issuerSignature.method },
          check.clientSignature && {
            side: 'Contratante',
            name: abbreviateName(check.clientSignature.name),
            cpf: check.clientSignature.cpf_masked,
            signedAt: check.clientSignature.signed_at,
            method: check.clientSignature.method,
          },
        ].filter(Boolean),
      },
      200,
      origin
    );
  }

  const match = path.match(/^\/public\/sign\/([a-f0-9]{64})(\/code|\/confirm|\/pdf)?$/);
  if (!match) return null;
  const [, token, action] = match;
  const row = await loadByToken(env.DB, token);
  if (!row) return json({ error: 'Link inválido ou substituído por um mais recente.' }, 404, origin);
  const expired = row.signature_status === 'pendente' && row.sign_token_expires_at && isExpired(row.sign_token_expires_at);

  if (!action && request.method === 'GET') {
    if (row.signature_status === 'pendente') {
      await audit(env.DB, { actorRole: 'signer', action: 'contract_sign_view', resourceType: 'contract', resourceId: row.id, ip });
    }
    return json({ contract: publicContractView(row, env), expired }, 200, origin);
  }

  if (action === '/pdf' && request.method === 'GET') {
    const key = row.signed_pdf_key || row.pdf_key;
    const obj = key ? await env.PDFS.get(key) : null;
    if (!obj) return json({ error: 'PDF não encontrado.' }, 404, origin);
    return pdfResponse(new Uint8Array(await obj.arrayBuffer()), contractPdfFilename(row.signed_pdf_key ? `${row.number}-assinado` : row.number), origin);
  }

  if (row.signature_status !== 'pendente') {
    return json({ error: row.signature_status === 'assinado' ? 'Este contrato já foi assinado.' : 'Este contrato não está disponível para assinatura.' }, 409, origin);
  }
  if (expired) return json({ error: 'Este link expirou. Peça um novo link a quem enviou o contrato.' }, 410, origin);

  // ---------- Enviar código ----------
  if (action === '/code' && request.method === 'POST') {
    const byContract = await checkRateLimit(env.DB, `sign-code:${row.id}`, 5, 15);
    const byIp = await checkRateLimit(env.DB, `sign-code-ip:${ip}`, 10, 15);
    if (!byContract.allowed || !byIp.allowed) {
      return json({ error: 'Muitos códigos pedidos. Aguarde alguns minutos.' }, 429, origin);
    }
    const code = otpCode();
    await env.DB.prepare('DELETE FROM contract_sign_otp WHERE contract_id = ?').bind(row.id).run();
    await env.DB.prepare(
      'INSERT INTO contract_sign_otp (id, contract_id, code_hash, expires_at, ip_address) VALUES (?, ?, ?, ?, ?)'
    )
      .bind(uuid(), row.id, await sha256Hex(code), addMinutes(nowIso(), SIGN_OTP_MINUTES), ip)
      .run();
    await deliverEmail(env, {
      from: FROM,
      to: row.send_email,
      subject: `${code} é o seu código para assinar o contrato ${row.number}`,
      html: signCodeEmailHtml({ code, contractNumber: row.number, siteUrl: env.SITE_URL }),
    });
    await audit(env.DB, { actorRole: 'signer', action: 'contract_sign_code_sent', resourceType: 'contract', resourceId: row.id, ip });
    return json(
      { ok: true, emailMasked: maskEmail(row.send_email), ...(isDevMail(env) ? { devCode: code } : {}) },
      200,
      origin
    );
  }

  // ---------- Confirmar e assinar ----------
  if (action === '/confirm' && request.method === 'POST') {
    const body = (await readJson(request)) || {};
    const name = String(body.name || '').replace(/\s+/g, ' ').trim();
    const cpf = normalizeCpf(body.cpf);
    const code = String(body.code || '').replace(/\D/g, '');
    const role = String(body.role || '').trim();

    if (name.split(' ').length < 2) return json({ error: 'Informe o nome completo de quem assina.' }, 400, origin);
    if (!validateCpf(cpf)) return json({ error: 'CPF inválido.' }, 400, origin);
    if (body.accepted !== true) return json({ error: 'Confirme que leu e concorda com o contrato.' }, 400, origin);
    if (!/^\d{6}$/.test(code)) return json({ error: 'Informe o código de 6 dígitos enviado ao e-mail.' }, 400, origin);

    const otp = await env.DB.prepare(
      'SELECT * FROM contract_sign_otp WHERE contract_id = ? ORDER BY created_at DESC LIMIT 1'
    )
      .bind(row.id)
      .first();
    if (!otp || isExpired(otp.expires_at)) return json({ error: 'Código expirado. Peça um novo código.' }, 401, origin);
    if (otp.attempts >= SIGN_OTP_MAX_ATTEMPTS) return json({ error: 'Muitas tentativas. Peça um novo código.' }, 429, origin);
    if ((await sha256Hex(code)) !== otp.code_hash) {
      await env.DB.prepare('UPDATE contract_sign_otp SET attempts = attempts + 1 WHERE id = ?').bind(otp.id).run();
      return json({ error: 'Código incorreto.' }, 401, origin);
    }

    // O documento continua exatamente igual ao enviado?
    if ((await documentHash(row.document_html)) !== row.content_hash) {
      return json({ error: 'O documento foi alterado depois do envio. A assinatura foi bloqueada.' }, 409, origin);
    }

    const now = new Date();
    const issuerSignature = parseJson(row.issuer_signature_json);
    const clientSignature = clientSignatureRecord({
      name,
      cpf,
      cpfHash: await hmacSha256Hex(env.CNPJ_HMAC_SECRET || signingSecret(env), `cpf:${cpf}`),
      role,
      company: row.client_legal_name || row.client_name,
      companyDocument: row.client_cnpj_formatted || '',
      email: row.send_email,
      ip,
      userAgent,
      hash: row.content_hash,
      otpVerifiedAt: now.toISOString(),
      at: now,
    });
    const hmac = await evidenceHmac(env, {
      contractId: row.id,
      number: row.number,
      revision: row.revision,
      contentHash: row.content_hash,
      issuerSignature,
      clientSignature,
    });

    // Selo pós-quântico (ML-DSA-65, NIST FIPS 204) do registro completo, com as duas assinaturas.
    const pqSealRecord = await evidencePqSeal(
      env,
      {
        contractId: row.id,
        number: row.number,
        revision: row.revision,
        contentHash: row.content_hash,
        issuerSignature,
        clientSignature,
      },
      now
    );

    const finalHtml = withCertificate(
      row.document_html,
      signatureCertificateHtml({
        env,
        number: row.number,
        revision: row.revision,
        hash: row.content_hash,
        issuerSignature,
        clientSignature,
        pqSeal: pqSealRecord,
      })
    );
    const pdfBytes = await renderPdfFromHtml(env, finalHtml);
    const checksum = await sha256Bytes(pdfBytes);
    const filename = contractPdfFilename(`${row.number}${row.revision ? `-r${row.revision}` : ''}-assinado`);
    const key = `contracts/${row.client_id}/${filename}`;
    await env.PDFS.put(key, pdfBytes, {
      httpMetadata: { contentType: 'application/pdf' },
      customMetadata: { checksum, contractId: row.id, contentHash: row.content_hash },
    });

    const result = await env.DB.prepare(
      `UPDATE contracts SET client_signature_json = ?, evidence_hmac = ?, pq_seal_json = ?, signature_status = 'assinado', signed_at = ?,
         signed_pdf_key = ?, signed_pdf_checksum = ?, updated_at = ?
       WHERE id = ? AND signature_status = 'pendente' AND content_hash = ?`
    )
      .bind(
        JSON.stringify(clientSignature),
        hmac,
        pqSealRecord ? JSON.stringify(pqSealRecord) : null,
        now.toISOString(),
        key,
        checksum,
        now.toISOString(),
        row.id,
        row.content_hash
      )
      .run();
    if (!result.meta?.changes) return json({ error: 'Este contrato já foi assinado.' }, 409, origin);

    await env.DB.prepare('DELETE FROM contract_sign_otp WHERE contract_id = ?').bind(row.id).run();
    await audit(env.DB, {
      actorRole: 'signer',
      action: 'contract_signed',
      resourceType: 'contract',
      resourceId: row.id,
      ip,
      metadata: { name, contentHash: row.content_hash, signedPdfChecksum: checksum },
    });

    try {
      const ccList = mergeCcEmails(row.send_email, [], ownerCopyEmails(env));
      await deliverEmail(env, {
        from: FROM,
        to: row.send_email,
        cc: ccList.length ? ccList : undefined,
        subject: `Contrato ${row.number} assinado — Henrique Rotsen`,
        html: contractSignedEmailHtml({
          recipientName: name,
          contractNumber: row.number,
          hash: row.content_hash,
          verifyUrl: verifyUrl(env, row.content_hash),
          siteUrl: env.SITE_URL,
        }),
        attachments: [{ filename, content: bytesToBase64(pdfBytes) }],
      });
    } catch (err) {
      console.error('Falha ao enviar contrato assinado:', err);
    }

    // Próximo passo do fluxo: gerar as cobranças do contrato
    let billing = null;
    try {
      billing = await onContractSigned(env, row.id);
    } catch (err) {
      console.error('Falha ao gerar cobranças do contrato:', err);
    }

    const updated = await loadByToken(env.DB, token);
    return json({ ok: true, contract: publicContractView(updated, env), billing: billing ? { invoices: billing.invoices?.length || 0 } : null }, 200, origin);
  }

  return null;
}
