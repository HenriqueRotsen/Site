import { apiUrl } from '../config/contact';

// Dev: URL vazia usa o proxy do CRA. Produção: sempre o endereço real (nunca localhost).
const API_URL = apiUrl(process.env.REACT_APP_BILLING_API_URL, 'https://billing-api.henriquerotsen.com.br');

async function request(path, options = {}) {
  let response;
  const headers = {
    ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };
  try {
    response = await fetch(`${API_URL}${path}`, {
      credentials: 'include',
      ...options,
      headers,
    });
  } catch {
    throw new Error(
      process.env.NODE_ENV === 'production'
        ? 'Não foi possível conectar ao servidor. Verifique sua internet e tente novamente.'
        : 'Não foi possível conectar à API de faturamento. Verifique se o billing-api está rodando.'
    );
  }

  const contentType = response.headers.get('Content-Type') || '';
  if (contentType.includes('text/html')) {
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.error || 'Erro na requisição.');
    }
    return response.text();
  }
  if (contentType.includes('application/pdf')) {
    if (!response.ok) throw new Error('Falha ao baixar PDF.');
    return response.blob();
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Erro na requisição.');
  }
  return data;
}

export const billingApi = {
  // Admin auth
  adminLogin: (email, password) =>
    request('/auth/admin/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  adminVerifyCode: (email, code) =>
    request('/auth/admin/verify-code', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    }),
  adminLogout: () => request('/auth/admin/logout', { method: 'POST' }),
  adminMe: () => request('/auth/admin/me'),

  // Client auth
  clientRequestCode: (cnpj) =>
    request('/auth/client/request-code', { method: 'POST', body: JSON.stringify({ cnpj }) }),
  clientVerifyCode: (cnpj, code) =>
    request('/auth/client/verify-code', { method: 'POST', body: JSON.stringify({ cnpj, code }) }),
  clientLogout: () => request('/auth/client/logout', { method: 'POST' }),
  clientMe: () => request('/auth/client/me'),

  // Admin dashboard
  getDashboard: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/admin/dashboard${qs ? `?${qs}` : ''}`);
  },
  lookupCnpj: (cnpj) =>
    request(`/admin/cnpj-lookup?cnpj=${encodeURIComponent(String(cnpj).replace(/\D/g, ''))}`),

  // Clients
  listClients: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/admin/clients${qs ? `?${qs}` : ''}`);
  },
  listClientOptions: () => request('/admin/clients/options'),
  getClientBySlug: (slug) => request(`/admin/clients/slug/${encodeURIComponent(slug)}`),
  createClient: (payload) =>
    request('/admin/clients', { method: 'POST', body: JSON.stringify(payload) }),
  updateClient: (id, payload) =>
    request(`/admin/clients/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  updateClientBySlug: (slug, payload) =>
    request(`/admin/clients/slug/${encodeURIComponent(slug)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deactivateClient: (id, cnpj) =>
    request(`/admin/clients/${id}`, { method: 'DELETE', body: JSON.stringify({ cnpj }) }),
  deactivateClientBySlug: (slug, cnpj) =>
    request(`/admin/clients/slug/${encodeURIComponent(slug)}`, {
      method: 'DELETE',
      body: JSON.stringify({ cnpj }),
    }),

  // Catálogo de serviços
  listServices: (all = false) => request(`/admin/services${all ? '?all=1' : ''}`),
  createService: (payload) => request('/admin/services', { method: 'POST', body: JSON.stringify(payload) }),
  updateService: (id, payload) =>
    request(`/admin/services/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  archiveService: (id) => request(`/admin/services/${id}`, { method: 'DELETE' }),
  restoreService: (id) => request(`/admin/services/${id}/restore`, { method: 'POST' }),

  // Contratada (emissor CCMEI)
  getIssuer: () => request('/admin/issuer'),
  updateIssuer: (payload) =>
    request('/admin/issuer', { method: 'PUT', body: JSON.stringify(payload) }),

  // Invoices
  listInvoices: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/admin/invoices${qs ? `?${qs}` : ''}`);
  },
  createInvoice: (payload) =>
    request('/admin/invoices', { method: 'POST', body: JSON.stringify(payload) }),
  previewInvoice: (payload) =>
    request('/admin/invoices/preview', { method: 'POST', body: JSON.stringify(payload) }),
  previewInvoicePdf: (id) => request(`/admin/invoices/${id}/preview`),
  deleteInvoice: (id) => request(`/admin/invoices/${id}`, { method: 'DELETE' }),
  emitInvoice: (id) => request(`/admin/invoices/${id}/emit`, { method: 'POST' }),
  updateInvoiceStatus: (id, status) =>
    request(`/admin/invoices/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  downloadAdminPdf: (id) => request(`/admin/invoices/${id}/pdf`),

  // NFS-e
  listNfse: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/admin/nfse${qs ? `?${qs}` : ''}`);
  },
  uploadNfse: (formData) => request('/admin/nfse', { method: 'POST', body: formData }),
  deleteNfse: (id) => request(`/admin/nfse/${id}`, { method: 'DELETE' }),
  setNfseWaiver: (invoiceId, payload) =>
    request(`/admin/invoices/${invoiceId}/nfse-waiver`, { method: 'POST', body: JSON.stringify(payload) }),
  linkNfse: (id, invoiceId) =>
    request(`/admin/nfse/${id}`, { method: 'PATCH', body: JSON.stringify({ invoiceId }) }),
  linkableInvoices: (clientId, include = '') =>
    request(`/admin/nfse/linkable-invoices?clientId=${encodeURIComponent(clientId)}${include ? `&include=${encodeURIComponent(include)}` : ''}`),
  downloadAdminNfsePdf: (id) => request(`/admin/nfse/${id}/pdf`),

  // Contracts
  listContracts: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/admin/contracts${qs ? `?${qs}` : ''}`);
  },
  getContractTemplate: () => request('/admin/contracts/template'),
  previewContract: (payload) =>
    request('/admin/contracts/preview', { method: 'POST', body: JSON.stringify(payload) }),
  previewContractPdf: (payload) =>
    request('/admin/contracts/preview?format=pdf', {
      method: 'POST',
      body: JSON.stringify({ ...payload, format: 'pdf' }),
    }),
  createContract: (payload) =>
    request('/admin/contracts', { method: 'POST', body: JSON.stringify(payload) }),
  getContract: (id) => request(`/admin/contracts/${id}`),
  rectifyContract: (id, payload) =>
    request(`/admin/contracts/${id}/rectify`, { method: 'POST', body: JSON.stringify(payload) }),
  downloadAdminContractPdf: (id, inline = false) =>
    request(`/admin/contracts/${id}/pdf${inline ? '?inline=1' : ''}`),
  resendContract: (id, payload = {}) =>
    request(`/admin/contracts/${id}/resend`, {
      method: 'POST',
      body: JSON.stringify(
        typeof payload === 'string' ? { sendEmail: payload } : payload
      ),
    }),

  contractSignLink: (id) => request(`/admin/contracts/${id}/sign-link`, { method: 'POST' }),
  cancelContractSignature: (id) => request(`/admin/contracts/${id}/cancel-signature`, { method: 'POST' }),
  downloadSignedContractPdf: (id, inline = false) =>
    request(`/admin/contracts/${id}/signed-pdf${inline ? '?inline=1' : ''}`),

  clientTimeline: (clientId) => request(`/admin/clients/${encodeURIComponent(clientId)}/timeline`),

  // Propostas
  listProposals: (status) => request(`/admin/proposals${status ? `?status=${status}` : ''}`),
  getProposal: (id) => request(`/admin/proposals/${id}`),
  previewProposal: (payload) =>
    request('/admin/proposals/preview', { method: 'POST', body: JSON.stringify(payload) }),
  createProposal: (payload) => request('/admin/proposals', { method: 'POST', body: JSON.stringify(payload) }),
  resendProposal: (id) => request(`/admin/proposals/${id}/send`, { method: 'POST' }),
  proposalLink: (id) => request(`/admin/proposals/${id}/link`, { method: 'POST' }),
  cancelProposal: (id) => request(`/admin/proposals/${id}/cancel`, { method: 'POST' }),
  proposalLogoUrl: (id) => `${API_URL}/admin/proposals/${id}/logo`,

  // Contract templates (modelos)
  listContractTemplates: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/admin/contract-templates${qs ? `?${qs}` : ''}`);
  },
  getContractTemplateById: (id) => request(`/admin/contract-templates/${id}`),
  createContractTemplate: (payload) =>
    request('/admin/contract-templates', { method: 'POST', body: JSON.stringify(payload) }),
  updateContractTemplate: (id, payload) =>
    request(`/admin/contract-templates/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  previewTemplate: (payload) =>
    request('/admin/contract-templates/preview', { method: 'POST', body: JSON.stringify(payload) }),
  deleteContractTemplate: (id) =>
    request(`/admin/contract-templates/${id}`, { method: 'DELETE' }),

  // Client portal
  clientInvoices: () => request('/client/invoices'),
  clientInvoice: (id) => request(`/client/invoices/${id}`),
  downloadClientPdf: (id) => request(`/client/invoices/${id}/pdf`),
  clientNfse: () => request('/client/nfse'),
  downloadClientNfsePdf: (id) => request(`/client/nfse/${id}/pdf`),
  clientContracts: () => request('/client/contracts'),
  clientContractSignLink: (id) => request(`/client/contracts/${id}/sign-link`, { method: 'POST' }),
  downloadClientContractPdf: (id, inline = false) =>
    request(`/client/contracts/${id}/pdf${inline ? '?inline=1' : ''}`),
};

/** Arquivo da fatura: só o código (sem nome de cliente). FT-7K4Q-M2XD → Fatura-7K4Q-M2XD.pdf */
export function invoicePdfFilename(number) {
  const value = String(number || '').trim();
  if (!value || value === 'PRÉVIA') return 'Fatura-previa.pdf';
  const code = value.replace(/^(FT|NF|INV)-/i, '').replace(/[^\w.-]+/g, '_');
  return `Fatura-${code || 'previa'}.pdf`;
}

export function nfsePdfFilename({ number, competenceDate } = {}) {
  const num = String(number || 'sem-numero').replace(/[^\w.-]+/g, '-');
  const date = String(competenceDate || '')
    .slice(0, 10)
    .replace(/-/g, '');
  if (date) return `NFS-e-${num}-${date}.pdf`;
  return `NFS-e-${num}.pdf`;
}

/** Arquivo do contrato: só o código. CT-9F3B-QW6H → Contrato-9F3B-QW6H.pdf */
export function contractPdfFilename(number) {
  const value = String(number || '').trim().replace(/^CT-/i, '').replace(/\//g, '-').replace(/[^\w.-]+/g, '_');
  return `Contrato-${value || 'previa'}.pdf`;
}

export function maskCnpjDisplay(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.length < 4) return '**.***.***/****-****';
  return `**.***.***/****-${digits.slice(-4)}`;
}

export function formatBRL(cents) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
    (cents || 0) / 100
  );
}

export function formatDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function maskCnpjInput(value) {
  const digits = String(value).replace(/\D/g, '').slice(0, 14);
  return digits
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2');
}

export async function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function openPdfPreview(blob) {
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener,noreferrer');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/** Rotas públicas (sem login): assinatura, verificação e proposta. */
export const publicApi = {
  getSign: (token) => request(`/public/sign/${token}`),
  requestSignCode: (token) => request(`/public/sign/${token}/code`, { method: 'POST' }),
  confirmSign: (token, payload) =>
    request(`/public/sign/${token}/confirm`, { method: 'POST', body: JSON.stringify(payload) }),
  signPdfUrl: (token) => `${API_URL}/public/sign/${token}/pdf`,
  verify: (code) => request(`/public/verify?code=${encodeURIComponent(code)}`),
  getProposal: (token) => request(`/public/proposals/${token}`),
  proposalLogoUrl: (token) => `${API_URL}/public/proposals/${token}/logo`,
  requestProposalCode: (token) =>
    request(`/public/proposals/${token}/code`, { method: 'POST', body: '{}' }),
  acceptProposal: (token, payload) =>
    request(`/public/proposals/${token}/accept`, { method: 'POST', body: JSON.stringify(payload) }),
  declineProposal: (token, payload) =>
    request(`/public/proposals/${token}/decline`, { method: 'POST', body: JSON.stringify(payload) }),
};
