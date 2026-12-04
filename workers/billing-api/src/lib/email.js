import { isEmail } from './validate.js';

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function emailAssetUrl(siteUrl, path) {
  return `${String(siteUrl || 'https://henriquerotsen.com.br').replace(/\/$/, '')}${path}`;
}

export function brandedEmailShell({
  siteUrl,
  label,
  title,
  bodyHtml,
  ctaLabel,
  ctaUrl,
  footerNote,
}) {
  const safeSiteUrl = escapeHtml(siteUrl || 'https://henriquerotsen.com.br');
  const logoUrl = escapeHtml(emailAssetUrl(siteUrl, '/logo-email.png?v=4'));
  const logoMarkUrl = escapeHtml(emailAssetUrl(siteUrl, '/logo-mark-email.png?v=4'));
  const ctaBlock = ctaLabel && ctaUrl
    ? `<a href="${escapeHtml(ctaUrl)}" style="display:inline-block;background-color:#ffffff;color:#191919;text-decoration:none;padding:14px 22px;border-radius:2px;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:700;letter-spacing:0.04em;">${escapeHtml(ctaLabel)}</a>`
    : '';

  return `<!DOCTYPE html>
<html lang="pt-BR">
  <body style="margin:0;padding:0;background:#ffffff;">
    <div style="margin:0;padding:0;background:#ffffff;font-family:Georgia,'Times New Roman',serif;color:#191919;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#ffffff" style="background-color:#ffffff;padding:40px 12px;">
        <tr>
          <td align="center" bgcolor="#ffffff" style="background-color:#ffffff;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;width:100%;border-collapse:collapse;">
              <tr>
                <td bgcolor="#191919" style="background-color:#191919;">
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                    <tr>
                      <td align="center" bgcolor="#191919" style="background-color:#191919;padding:36px 28px 8px;">
                        <a href="${safeSiteUrl}" style="text-decoration:none;">
                          <img src="${logoUrl}" alt="Henrique Rotsen" width="220" height="47" style="display:block;width:220px;max-width:70%;height:auto;border:0;margin:0 auto;outline:none;" />
                        </a>
                      </td>
                    </tr>
                    <tr>
                      <td bgcolor="#191919" style="background-color:#191919;padding:28px 28px 8px;">
                        <p style="margin:0 0 8px;font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:rgba(255,255,255,0.55);">${escapeHtml(label)}</p>
                        <h1 style="margin:0 0 24px;font-family:Arial,Helvetica,sans-serif;font-size:24px;line-height:1.25;letter-spacing:0.04em;text-transform:uppercase;color:#ffffff;font-weight:700;">${escapeHtml(title)}</h1>
                        ${bodyHtml}
                        ${ctaBlock ? `<p style="margin:28px 0 0;">${ctaBlock}</p>` : ''}
                      </td>
                    </tr>
                    <tr>
                      <td align="center" bgcolor="#191919" style="background-color:#191919;padding:32px 28px 36px;">
                        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid rgba(255,255,255,0.14);">
                          <tr>
                            <td align="center" bgcolor="#191919" style="background-color:#191919;padding-top:24px;">
                              <a href="${safeSiteUrl}" style="text-decoration:none;">
                                <img src="${logoMarkUrl}" alt="HR" width="48" height="34" style="display:block;width:48px;max-width:18%;height:auto;border:0;margin:0 auto 14px;outline:none;" />
                              </a>
                              <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.55;color:rgba(255,255,255,0.5);">${footerNote}</p>
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </div>
  </body>
</html>`;
}

export async function sendEmail(apiKey, { from, to, cc, replyTo, subject, html, attachments }) {
  const payload = { from, to, subject, html };
  if (cc?.length) payload.cc = Array.isArray(cc) ? cc : [cc];
  if (replyTo) payload.reply_to = replyTo;
  if (attachments?.length) payload.attachments = attachments;

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Resend error: ${response.status} ${detail}`);
  }
  return response.json();
}


/** Sempre inclui o dono em cópia nos envios (contratos, faturas, lembretes). */
export function ownerCopyEmails(env = {}) {
  const candidates = [
    env.CONTRACT_COPY_EMAIL,
    env.OWNER_COPY_EMAIL,
    env.ADMIN_EMAIL,
    env.ISSUER_EMAIL,
    'contato@henriquerotsen.com.br',
    'comercial.henriquerotsen@gmail.com',
  ];
  return [
    ...new Set(
      candidates
        .flatMap((value) => String(value || '').split(/[,;\n]+/))
        .map((e) => e.trim().toLowerCase())
        .filter((e) => isEmail(e))
    ),
  ];
}

export function mergeCcEmails(to, ...lists) {
  const toNorm = String(to || '')
    .trim()
    .toLowerCase();
  const merged = [];
  for (const list of lists) {
    const items = Array.isArray(list) ? list : String(list || '').split(/[,;\n]+/);
    for (const item of items) {
      const email = String(item || '')
        .trim()
        .toLowerCase();
      if (isEmail(email) && email !== toNorm && !merged.includes(email)) {
        merged.push(email);
      }
    }
  }
  return merged;
}

export function otpEmailHtml({ code, siteUrl, purpose = 'client' }) {
  const isAdmin = purpose === 'admin';
  const bodyHtml = `
    <p style="margin:0 0 16px;font-size:16px;line-height:1.65;color:#ffffff;">${
      isAdmin
        ? 'Use o código abaixo para concluir o login da administração.'
        : 'Use o código abaixo para acessar suas faturas.'
    }</p>
    <p style="margin:0 0 8px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:36px;font-weight:700;letter-spacing:0.14em;color:#ffffff;">${escapeHtml(code)}</p>
    <p style="margin:0 0 16px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:rgba(255,255,255,0.65);">Digite os 6 dígitos exatamente como aparecem acima.</p>
    <p style="margin:0;font-size:14px;line-height:1.65;color:rgba(255,255,255,0.78);">O código expira em 10 minutos. Se solicitar um novo código, apenas o mais recente vale.</p>`;

  return brandedEmailShell({
    siteUrl,
    label: 'Área restrita',
    title: 'Código de acesso',
    bodyHtml,
    ctaLabel: 'Acessar o site',
    ctaUrl: `${siteUrl}/#/area-restrita/${isAdmin ? 'admin' : 'cliente'}`,
    footerNote: `Enviado automaticamente por <a href="${escapeHtml(siteUrl)}" style="color:#ffffff;text-decoration:none;">henriquerotsen.com.br</a>. Não responda a este e-mail.`,
  });
}

export function invoiceEmailHtml({
  clientName,
  invoiceNumber,
  dueDate,
  totalFormatted,
  portalUrl,
  paymentLink,
  siteUrl,
  pdfFilename,
}) {
  const pixBlock = /^000201/.test(String(paymentLink || '').trim())
    ? paymentBlockHtml(paymentLink)
    : paymentLink
    ? `<p style="margin:20px 0 0;"><a href="${escapeHtml(paymentLink)}" style="display:inline-block;background-color:#ffffff;color:#191919;text-decoration:none;padding:12px 20px;border-radius:2px;font-family:Arial,Helvetica,sans-serif;font-size:13px;font-weight:700;letter-spacing:0.04em;">Pagar via PIX</a></p>`
    : '';

  const bodyHtml = `
    <p style="margin:0 0 16px;font-size:16px;line-height:1.65;color:#ffffff;">Olá, <strong>${escapeHtml(clientName)}</strong>!</p>
    <p style="margin:0 0 16px;font-size:16px;line-height:1.65;color:rgba(255,255,255,0.78);">
      Sua fatura <strong>${escapeHtml(invoiceNumber)}</strong> chegou. O valor é de
      <strong>${escapeHtml(totalFormatted)}</strong>, com vencimento em <strong>${escapeHtml(dueDate)}</strong>.
    </p>
    <p style="margin:0 0 16px;font-size:16px;line-height:1.65;color:rgba(255,255,255,0.78);">
      O PDF da fatura está em anexo (${escapeHtml(pdfFilename || 'NF.pdf')}). Você também pode visualizar e baixar suas faturas na área do cliente.
    </p>
    ${pixBlock}
    <p style="margin:24px 0 0;font-size:14px;line-height:1.65;color:rgba(255,255,255,0.55);">
      Dúvidas? Escreva para <a href="mailto:contato@henriquerotsen.com.br" style="color:#ffffff;text-decoration:underline;font-weight:700;">contato@henriquerotsen.com.br</a>.
    </p>`;

  return brandedEmailShell({
    siteUrl,
    label: 'Faturamento',
    title: 'Sua fatura chegou',
    bodyHtml,
    ctaLabel: 'Acessar área do cliente',
    ctaUrl: portalUrl,
    footerNote: `Enviado automaticamente por <a href="${escapeHtml(siteUrl || 'https://henriquerotsen.com.br')}" style="color:#ffffff;text-decoration:none;">henriquerotsen.com.br</a> a partir de no-reply@henriquerotsen.com.br. Não responda a este e-mail.`,
  });
}


/** Bloco de pagamento: código Pix "copia e cola" (BR Code) ou link de pagamento. */
export function paymentBlockHtml(paymentLink) {
  const value = String(paymentLink || '').trim();
  if (!value) return '';
  if (/^000201/.test(value)) {
    return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:20px 0 0;border-collapse:collapse;">
      <tr><td style="padding:14px 16px;background-color:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.14);">
        <p style="margin:0 0 8px;font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:rgba(255,255,255,0.5);">Pix copia e cola</p>
        <p style="margin:0;font-family:'Courier New',monospace;font-size:12px;line-height:1.5;color:#ffffff;word-break:break-all;">${escapeHtml(value)}</p>
        <p style="margin:10px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:rgba(255,255,255,0.6);">Copie o código e cole na opção "Pix copia e cola" do app do seu banco. O QR Code está no PDF.</p>
      </td></tr></table>`;
  }
  return `<p style="margin:20px 0 0;"><a href="${escapeHtml(value)}" style="color:#ffffff;font-weight:700;text-decoration:underline;">Abrir link de pagamento</a></p>`;
}

export function reminderEmailHtml({
  clientName,
  invoiceNumber,
  dueDate,
  totalFormatted,
  portalUrl,
  paymentLink,
  siteUrl,
  stage = 'atraso',
}) {
  const pixBlock = paymentBlockHtml(paymentLink);
  const upcoming = stage === 'antes';

  const bodyHtml = `
    <p style="margin:0 0 16px;font-size:16px;line-height:1.65;color:#ffffff;">Olá, <strong>${escapeHtml(clientName)}</strong>!</p>
    <p style="margin:0 0 16px;font-size:16px;line-height:1.65;color:rgba(255,255,255,0.78);">
      ${upcoming
        ? `Passando para lembrar que a fatura <strong>${escapeHtml(invoiceNumber)}</strong>, no valor de <strong>${escapeHtml(totalFormatted)}</strong>, vence em <strong>${escapeHtml(dueDate)}</strong>.`
        : `A fatura <strong>${escapeHtml(invoiceNumber)}</strong>, no valor de <strong>${escapeHtml(totalFormatted)}</strong>,
      com vencimento em <strong>${escapeHtml(dueDate)}</strong>, ainda está em aberto.`}
    </p>
    ${pixBlock}`;

  return brandedEmailShell({
    siteUrl,
    label: 'Lembrete',
    title: upcoming ? 'Fatura vencendo' : 'Fatura em aberto',
    bodyHtml,
    ctaLabel: 'Ver faturas no portal',
    ctaUrl: portalUrl,
    footerNote: `Enviado automaticamente por <a href="${escapeHtml(siteUrl || 'https://henriquerotsen.com.br')}" style="color:#ffffff;text-decoration:none;">henriquerotsen.com.br</a>. Não responda a este e-mail.`,
  });
}

export function contractEmailHtml({
  clientName,
  contractNumber,
  siteUrl,
  pdfFilename,
  isRectified = false,
  portalUrl,
}) {
  const contact = 'contato@henriquerotsen.com.br';
  const title = isRectified ? 'Contrato retificado' : 'Proposta contratual';
  const lead = isRectified
    ? 'Segue em anexo a versão retificada do contrato para sua análise e assinatura.'
    : 'Segue em anexo a proposta / contrato de prestação de serviços para sua análise e assinatura.';
  const portal =
    portalUrl ||
    `${String(siteUrl || 'https://henriquerotsen.com.br').replace(/\/$/, '')}/#/area-restrita/cliente`;

  const bodyHtml = `
    <p style="margin:0 0 16px;font-size:16px;line-height:1.65;color:#ffffff;">Olá, <strong>${escapeHtml(clientName)}</strong>!</p>
    <p style="margin:0 0 16px;font-size:16px;line-height:1.65;color:rgba(255,255,255,0.78);">
      ${lead}
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:8px 0 20px;border-collapse:collapse;">
      <tr>
        <td style="padding:14px 16px;background-color:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.14);">
          <p style="margin:0 0 6px;font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:rgba(255,255,255,0.5);">Documento</p>
          <p style="margin:0 0 4px;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:700;color:#ffffff;">Contrato ${escapeHtml(contractNumber)}</p>
          <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:rgba(255,255,255,0.7);">Anexo: ${escapeHtml(pdfFilename || 'contrato.pdf')}</p>
        </td>
      </tr>
    </table>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.65;color:rgba(255,255,255,0.78);">
      O PDF completo está anexado a este e-mail. Você também pode acessar e baixar este contrato a qualquer momento no
      <strong>portal do cliente</strong>, com o CNPJ e o código enviado ao e-mail de faturamento.
    </p>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.65;color:rgba(255,255,255,0.78);">
      Após a leitura, responda confirmando o recebimento ou com eventuais ajustes.
    </p>
    <p style="margin:24px 0 0;font-size:14px;line-height:1.65;color:rgba(255,255,255,0.55);">
      Dúvidas? Responda este e-mail ou escreva para
      <a href="mailto:${contact}" style="color:#ffffff;text-decoration:underline;font-weight:700;">${contact}</a>.
    </p>`;

  return brandedEmailShell({
    siteUrl,
    label: 'Contratos',
    title,
    bodyHtml,
    ctaLabel: 'Acessar portal do cliente',
    ctaUrl: portal,
    footerNote: `Enviado por <a href="${escapeHtml(siteUrl || 'https://henriquerotsen.com.br')}" style="color:#ffffff;text-decoration:none;">henriquerotsen.com.br</a> · ${contact}`,
  });
}

export function formatBRL(cents) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
}

export function formatDateBR(isoDate) {
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

// ---------------------------------------------------------------------------
// Envio com modo de desenvolvimento: sem RESEND_API_KEY e com DEV_BOOTSTRAP_ADMIN,
// nada é enviado (o e-mail só aparece no log do worker).
// ---------------------------------------------------------------------------

export function isDevMail(env) {
  return !env.RESEND_API_KEY && env.DEV_BOOTSTRAP_ADMIN === 'true';
}

export async function deliverEmail(env, payload) {
  if (isDevMail(env)) {
    // Não registra códigos de acesso no log: dígitos do assunto são mascarados.
    console.log(`[dev-mail] para ${payload.to}: ${String(payload.subject || '').replace(/\d{4,}/g, '••••••')}`);
    return { dev: true };
  }
  if (!env.RESEND_API_KEY) throw new Error('Serviço de e-mail não configurado.');
  return sendEmail(env.RESEND_API_KEY, payload);
}

const CONTACT = 'contato@henriquerotsen.com.br';

function footer(siteUrl) {
  return `Enviado por <a href="${escapeHtml(siteUrl || 'https://henriquerotsen.com.br')}" style="color:#ffffff;text-decoration:none;">henriquerotsen.com.br</a> · ${CONTACT}`;
}

function p(text, muted = true) {
  return `<p style="margin:0 0 16px;font-size:16px;line-height:1.65;color:${muted ? 'rgba(255,255,255,0.78)' : '#ffffff'};">${text}</p>`;
}

function infoBox(label, title, lines = []) {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:8px 0 20px;border-collapse:collapse;">
    <tr><td style="padding:14px 16px;background-color:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.14);">
      <p style="margin:0 0 6px;font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:rgba(255,255,255,0.5);">${escapeHtml(label)}</p>
      <p style="margin:0 0 4px;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:700;color:#ffffff;">${escapeHtml(title)}</p>
      ${lines.map((l) => `<p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:rgba(255,255,255,0.7);">${escapeHtml(l)}</p>`).join('')}
    </td></tr></table>`;
}

export function contractSignatureRequestEmailHtml({ clientName, contractNumber, signUrl, siteUrl, issuerName, isRectified }) {
  const bodyHtml = `
    ${p(`Olá, <strong>${escapeHtml(clientName)}</strong>!`, false)}
    ${p(isRectified
      ? 'Enviei a versão retificada do contrato. A versão anterior deixa de valer e esta precisa ser assinada novamente.'
      : 'O contrato de prestação de serviços está pronto para a sua assinatura eletrônica. Ele já foi assinado por mim.')}
    ${infoBox('Contrato', `Contrato ${contractNumber}${isRectified ? ' (retificado)' : ''}`, [`Assinado pela contratada: ${issuerName}`, 'O PDF está anexado para conferência.'])}
    ${p('Para assinar, abra o link abaixo, leia o documento e confirme com o código que enviaremos ao seu e-mail. Leva menos de 2 minutos.')}
    <p style="margin:24px 0 0;font-size:14px;line-height:1.65;color:rgba(255,255,255,0.55);">O link é pessoal e vale por 30 dias. Dúvidas? Responda este e-mail.</p>`;
  return brandedEmailShell({ siteUrl, label: 'Assinatura eletrônica', title: 'Contrato para assinatura', bodyHtml, ctaLabel: 'Revisar e assinar', ctaUrl: signUrl, footerNote: footer(siteUrl) });
}

export function signCodeEmailHtml({ code, contractNumber, siteUrl }) {
  const bodyHtml = `
    ${p(`Use o código abaixo para confirmar a assinatura do contrato <strong>${escapeHtml(contractNumber)}</strong>.`)}
    <p style="margin:8px 0 20px;font-family:'Courier New',monospace;font-size:36px;letter-spacing:0.3em;font-weight:700;color:#ffffff;">${escapeHtml(code)}</p>
    ${p('O código vale por 10 minutos. Se você não pediu, ignore este e-mail: nada será assinado sem ele.')}`;
  return brandedEmailShell({ siteUrl, label: 'Assinatura eletrônica', title: 'Código de confirmação', bodyHtml, footerNote: footer(siteUrl) });
}

export function contractSignedEmailHtml({ recipientName, contractNumber, hash, verifyUrl, siteUrl }) {
  const bodyHtml = `
    ${p(`Olá, <strong>${escapeHtml(recipientName)}</strong>!`, false)}
    ${p('O contrato foi assinado por todas as partes. A via final, com o registro das assinaturas, está anexada.')}
    ${infoBox('Contrato assinado', `Contrato ${contractNumber}`, ['Código de verificação (SHA-256):', hash])}
    ${p('Você pode conferir a autenticidade a qualquer momento pelo link abaixo.')}`;
  return brandedEmailShell({ siteUrl, label: 'Assinatura eletrônica', title: 'Contrato assinado', bodyHtml, ctaLabel: 'Verificar assinatura', ctaUrl: verifyUrl, footerNote: footer(siteUrl) });
}

export function proposalEmailHtml({ prospectName, company, title, priceSummary, validUntil, proposalUrl, siteUrl }) {
  const bodyHtml = `
    ${p(`Olá, <strong>${escapeHtml(prospectName)}</strong>!`, false)}
    ${p(`Preparei uma proposta para ${company ? `a <strong>${escapeHtml(company)}</strong>` : 'você'}. Ela está online, para você ler com calma e aceitar por lá mesmo.`)}
    ${infoBox('Proposta', title, [priceSummary, validUntil ? `Válida até ${validUntil}` : ''].filter(Boolean))}
    <p style="margin:24px 0 0;font-size:14px;line-height:1.65;color:rgba(255,255,255,0.55);">Ficou alguma dúvida? É só responder este e-mail.</p>`;
  return brandedEmailShell({ siteUrl, label: 'Proposta comercial', title: 'Sua proposta chegou', bodyHtml, ctaLabel: 'Ver proposta', ctaUrl: proposalUrl, footerNote: footer(siteUrl) });
}

export function proposalAcceptedEmailHtml({ prospectName, company, number, title, acceptedBy, adminUrl, siteUrl, forAdmin }) {
  const bodyHtml = forAdmin
    ? `${p(`<strong>${escapeHtml(acceptedBy)}</strong> aceitou a proposta <strong>${escapeHtml(number)}</strong>${company ? ` em nome da ${escapeHtml(company)}` : ''}.`)}
       ${infoBox('Proposta aceita', title, ['O cliente foi cadastrado e um rascunho de contrato foi criado.', 'Revise e envie para assinatura.'])}`
    : `${p(`Olá, <strong>${escapeHtml(prospectName)}</strong>!`, false)}
       ${p('Recebi o aceite da proposta. Obrigado pela confiança!')}
       ${infoBox('Proposta aceita', title, [`Proposta ${number}`])}
       ${p('O próximo passo é o contrato: em breve você recebe um e-mail para assiná-lo eletronicamente.')}`;
  return brandedEmailShell({
    siteUrl,
    label: 'Proposta comercial',
    title: forAdmin ? 'Proposta aceita' : 'Aceite recebido',
    bodyHtml,
    ctaLabel: forAdmin ? 'Abrir no portal' : undefined,
    ctaUrl: forAdmin ? adminUrl : undefined,
    footerNote: footer(siteUrl),
  });
}

export function ownerDigestEmailHtml({ siteUrl, dueToday = [], overdue = [], signedToday = [], adminUrl }) {
  const list = (title, rows) =>
    rows.length
      ? `<p style="margin:18px 0 8px;font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:rgba(255,255,255,0.55);">${escapeHtml(title)}</p>
         ${rows.map((r) => `<p style="margin:0 0 6px;font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#ffffff;">${escapeHtml(r)}</p>`).join('')}`
      : '';
  const bodyHtml = `
    <p style="margin:0 0 8px;font-size:16px;line-height:1.65;color:rgba(255,255,255,0.78);">Resumo do dia no portal.</p>
    ${list('Vencendo hoje', dueToday)}
    ${list('Em atraso', overdue)}
    ${list('Contratos assinados', signedToday)}`;
  return brandedEmailShell({ siteUrl, label: 'Resumo diário', title: 'Cobranças de hoje', bodyHtml, ctaLabel: 'Abrir o portal', ctaUrl: adminUrl, footerNote: 'Enviado automaticamente pelo seu portal.' });
}

/**
 * Cópia para o dono: avisa o que foi enviado, SEM o link de ação do cliente
 * (assinar ou aceitar). Quem tem só a cópia não consegue agir pelo cliente.
 */
export function ownerSentCopyEmailHtml({ kind, number, title, recipient, adminUrl, siteUrl, extraLines = [] }) {
  const what = kind === 'proposta' ? 'A proposta' : 'O contrato';
  const bodyHtml = `
    ${p(`${what} <strong>${escapeHtml(number)}</strong> foi enviad${kind === 'proposta' ? 'a' : 'o'} para <strong>${escapeHtml(recipient)}</strong>.`)}
    ${infoBox(kind === 'proposta' ? 'Proposta enviada' : 'Contrato enviado', title || number, [
      ...extraLines,
      kind === 'proposta'
        ? 'O aceite exige um código enviado ao e-mail do cliente.'
        : 'A assinatura exige um código enviado ao e-mail do cliente.',
    ].filter(Boolean))}
    ${p('Esta é a sua cópia: por segurança, ela não traz o link pessoal do cliente. Acompanhe o andamento pelo portal.')}`;
  return brandedEmailShell({
    siteUrl,
    label: 'Cópia de envio',
    title: kind === 'proposta' ? 'Proposta enviada' : 'Contrato enviado para assinatura',
    bodyHtml,
    ctaLabel: adminUrl ? 'Abrir o portal' : undefined,
    ctaUrl: adminUrl || undefined,
    footerNote: footer(siteUrl),
  });
}

export function proposalAcceptCodeEmailHtml({ code, number, siteUrl }) {
  const bodyHtml = `
    ${p(`Use o código abaixo para confirmar o aceite da proposta <strong>${escapeHtml(number)}</strong>.`)}
    <p style="margin:8px 0 20px;font-family:'Courier New',monospace;font-size:36px;letter-spacing:0.3em;font-weight:700;color:#ffffff;">${escapeHtml(code)}</p>
    ${p('O código vale por 10 minutos. Se você não pediu, ignore este e-mail: nada será aceito sem ele.')}`;
  return brandedEmailShell({ siteUrl, label: 'Proposta comercial', title: 'Código de confirmação', bodyHtml, footerNote: footer(siteUrl) });
}
