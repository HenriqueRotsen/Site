import '../../styles/AreaRestrita.css';
import '../../styles/AdminShell.css';
import '../../styles/AdminPages.css';
import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { billingApi, formatBRL, formatDate, maskCnpjInput, downloadBlob, invoicePdfFilename, nfsePdfFilename } from '../../api/billing';
import { maskPhoneInput, maskCepInput, fetchCep, formatAddressLine } from '../../utils/brazilianInput';
import { PortalAuth, PortalAlert, PortalLoading } from './PortalAuth';
import { PasswordInput } from './PasswordInput';
import { OtpInput } from './OtpInput';
import { AdminShell, AdminPageHeader, StatusBadge, StatCard } from './admin/AdminShell';
import { ServicesPage } from './admin/ServicesPage';
import { ProposalsPage } from './admin/ProposalsPage';
import { DatePicker, PixField } from './admin/fields';
import { ClientJourney } from './admin/ClientJourney';
import { VerifyPanel } from '../publico/VerifyPanel';
import { SearchableSelect } from './admin/SearchableSelect';
import { DeleteClientModal } from './admin/DeleteClientModal';
import { ConfirmDeleteModal } from './admin/ConfirmDeleteModal';
import { ResendContractModal } from './admin/ResendContractModal';
import { InvoicePdfPreviewModal } from './admin/InvoicePdfPreviewModal';
import { NfseUploadForm } from './admin/NfseUploadForm';
import { ContractForm, emptyContractForm } from './admin/ContractForm';
import { ContractTemplateForm, emptyTemplateForm } from './admin/ContractTemplateForm';
import { syncVariablesFromBody } from '../../utils/templateVarSync';
import { Pagination } from './admin/Pagination';
import { MeiInsights, RevenueChart } from './admin/MeiInsights';
import { NfseLinkModal, NfseWaiverModal } from './admin/NfseInvoiceLink';

const PAGE_SIZE = 10;

const emptyClient = {
  legalName: '',
  cnpj: '',
  billingEmail: '',
  contactName: '',
  contactPhone: '',
  addressStreet: '',
  addressNumber: '',
  addressComplement: '',
  addressNeighborhood: '',
  addressCity: '',
  addressState: '',
  addressZip: '',
  notes: '',
};

const emptyIssuer = {
  name: '',
  legalName: '',
  civilName: '',
  cnpj: '',
  cpf: '',
  stateRegistration: '',
  address: '',
  email: '',
  site: '',
  cityUf: '',
  phone: '',
  bank: '',
  agency: '',
  account: '',
  pixKey: '',
};

const emptyItem = { description: '', quantity: 1, unitPriceCents: 0 };

const emptyNfse = {
  invoiceId: '',
  clientId: '',
  accessKey: '',
  number: '',
  competenceDate: '',
  issuedAt: '',
  dpsNumber: '',
  dpsSeries: '',
  takerName: '',
  takerCnpj: '',
  serviceCode: '',
  serviceDescription: '',
  amount: '',
  municipality: 'Belo Horizonte - MG',
};

function reaisInputToCents(value) {
  const raw = String(value || '').trim();
  if (!raw) return 0;
  if (/^\d+$/.test(raw)) return parseInt(raw, 10) * 100;
  const normalized = raw.replace(/[R$\s]/gi, '').replace(/\./g, '').replace(',', '.');
  const amount = parseFloat(normalized);
  return Number.isFinite(amount) ? Math.round(amount * 100) : 0;
}

const UF_LIST = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG',
  'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];



function clientToForm(client) {
  return {
    legalName: client.legalName || '',
    cnpj: client.cnpjFormatted || '',
    billingEmail: client.billingEmail || '',
    contactName: client.contactName || '',
    contactPhone: client.contactPhone || '',
    addressStreet: client.addressStreet || '',
    addressNumber: client.addressNumber || '',
    addressComplement: client.addressComplement || '',
    addressNeighborhood: client.addressNeighborhood || '',
    addressCity: client.addressCity || '',
    addressState: client.addressState || '',
    addressZip: client.addressZip || '',
    notes: client.notes || '',
  };
}

export function AdminPortal() {
  const navigate = useNavigate();
  const { slug: clientSlug } = useParams();
  const [step, setStep] = useState('loading');
  const [serviceCatalog, setServiceCatalog] = useState([]);
  const [templatesTab, setTemplatesTab] = useState('contrato');
  const [verifyCode, setVerifyCode] = useState('');
  const [page, setPage] = useState('dashboard');
  const [email, setEmail] = useState('comercial.henriquerotsen@gmail.com');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpMessage, setOtpMessage] = useState('');
  const [emailMasked, setEmailMasked] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [cnpjLoading, setCnpjLoading] = useState(false);
  const [activeClient, setActiveClient] = useState(null);
  const [clientDetailLoading, setClientDetailLoading] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [emittingInvoiceId, setEmittingInvoiceId] = useState(null);
  const [pdfPreview, setPdfPreview] = useState(null);

  const [dashboard, setDashboard] = useState(null);
  const [clients, setClients] = useState([]);
  const [clientSelectOptions, setClientSelectOptions] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [nfseDocuments, setNfseDocuments] = useState([]);
  const [clientsPage, setClientsPage] = useState(1);
  const [invoicesPage, setInvoicesPage] = useState(1);
  const [nfsePage, setNfsePage] = useState(1);
  const [dashboardRecentPage, setDashboardRecentPage] = useState(1);
  const [dashboardOverduePage, setDashboardOverduePage] = useState(1);
  const [clientsPagination, setClientsPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [invoicesPagination, setInvoicesPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [nfsePagination, setNfsePagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [nfseTotals, setNfseTotals] = useState(null);
  const [clientForm, setClientForm] = useState(emptyClient);
  const [issuerForm, setIssuerForm] = useState(emptyIssuer);
  const [issuerLoading, setIssuerLoading] = useState(false);
  const [issuerSubmitting, setIssuerSubmitting] = useState(false);
  const [invoiceForm, setInvoiceForm] = useState({
    clientId: '',
    dueDate: '',
    paymentLink: 'auto',
    notes: '',
    items: [{ ...emptyItem }],
  });
  const [nfseForm, setNfseForm] = useState(emptyNfse);
  const [linkingNfse, setLinkingNfse] = useState(null);
  const [waivingInvoice, setWaivingInvoice] = useState(null);
  const [nfseFile, setNfseFile] = useState(null);
  const [nfseUploading, setNfseUploading] = useState(false);
  const [contracts, setContracts] = useState([]);
  const [contractsPage, setContractsPage] = useState(1);
  const [contractsPagination, setContractsPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [contractForm, setContractForm] = useState(emptyContractForm);
  const [contractTemplates, setContractTemplates] = useState([]);
  const [rectifyingContract, setRectifyingContract] = useState(null);
  const [templateForm, setTemplateForm] = useState(emptyTemplateForm);
  const [editingTemplateId, setEditingTemplateId] = useState(null);
  const [templateSubmitting, setTemplateSubmitting] = useState(false);
  const [templateToDelete, setTemplateToDelete] = useState(null);
  const [templateDeleteLoading, setTemplateDeleteLoading] = useState(false);
  const [contractSubmitting, setContractSubmitting] = useState(false);
  const [contractPreviewing, setContractPreviewing] = useState(false);
  const [resendingContractId, setResendingContractId] = useState(null);
  const [resendContract, setResendContract] = useState(null);

  const loadDashboard = useCallback(async (recentPage = 1, overduePage = 1) => {
    const dash = await billingApi.getDashboard({
      recentPage,
      overduePage,
      limit: PAGE_SIZE,
    });
    setDashboard(dash);
  }, []);

  const loadClients = useCallback(async (pageNumber = 1) => {
    const data = await billingApi.listClients({ page: pageNumber, limit: PAGE_SIZE });
    setClients(data.clients);
    setClientsPagination(data.pagination);
  }, []);

  const loadInvoices = useCallback(async (pageNumber = 1) => {
    const data = await billingApi.listInvoices({ page: pageNumber, limit: PAGE_SIZE });
    setInvoices(data.invoices);
    setInvoicesPagination(data.pagination);
  }, []);

  const loadNfse = useCallback(async (pageNumber = 1) => {
    const data = await billingApi.listNfse({ page: pageNumber, limit: PAGE_SIZE });
    setNfseDocuments(data.documents);
    setNfsePagination(data.pagination);
    setNfseTotals(data.totals || null);
  }, []);

  const loadContracts = useCallback(async (pageNumber = 1) => {
    const data = await billingApi.listContracts({ page: pageNumber, limit: PAGE_SIZE });
    setContracts(data.contracts);
    setContractsPagination(data.pagination);
  }, []);

  const loadContractTemplates = useCallback(async (activeOnly = false) => {
    const data = await billingApi.listContractTemplates(activeOnly ? { active: '1' } : {});
    setContractTemplates(data.templates || []);
  }, []);

  const loadClientOptions = useCallback(async () => {
    const data = await billingApi.listClientOptions();
    setClientSelectOptions(data.clients);
  }, []);

  const loadIssuer = useCallback(async () => {
    setIssuerLoading(true);
    try {
      const data = await billingApi.getIssuer();
      setIssuerForm({ ...emptyIssuer, ...(data.issuer || {}) });
    } finally {
      setIssuerLoading(false);
    }
  }, []);

  const refreshCurrentView = useCallback(async () => {
    if (page === 'dashboard') {
      await loadDashboard(dashboardRecentPage, dashboardOverduePage);
    } else if (page === 'clients') {
      await loadClients(clientsPage);
    } else if (page === 'issuer') {
      await loadIssuer();
    } else if (page === 'invoices') {
      await loadInvoices(invoicesPage);
    } else if (page === 'nfse' || page === 'new-nfse') {
      if (page === 'nfse') await loadNfse(nfsePage);
      await loadClientOptions();
    } else if (page === 'contracts') {
      await loadContracts(contractsPage);
    } else if (page === 'contract-templates') {
      await loadContractTemplates(false);
    } else if (page === 'new-contract') {
      await loadClientOptions();
      await loadContractTemplates(true);
    } else if (page === 'new-contract-template' || page === 'edit-contract-template') {
      // form pages
    } else if (page === 'new-invoice') {
      await loadClientOptions();
    } else {
      await loadDashboard(dashboardRecentPage, dashboardOverduePage);
    }
  }, [
    page,
    clientsPage,
    invoicesPage,
    nfsePage,
    contractsPage,
    dashboardRecentPage,
    dashboardOverduePage,
    loadDashboard,
    loadClients,
    loadIssuer,
    loadInvoices,
    loadNfse,
    loadContracts,
    loadContractTemplates,
    loadClientOptions,
  ]);

  const loadAdmin = useCallback(async () => {
    try {
      const me = await billingApi.adminMe();
      setAdminEmail(me.email);
      setStep('app');
      await loadDashboard(1, 1);
    } catch {
      setStep('login');
    }
  }, [loadDashboard]);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  useEffect(() => {
    if (step !== 'app' || clientSlug) return;
    if (page === 'dashboard') loadDashboard(dashboardRecentPage, dashboardOverduePage);
    if (page === 'clients') loadClients(clientsPage);
    if (page === 'issuer') loadIssuer();
    if (page === 'invoices') loadInvoices(invoicesPage);
    if (page === 'nfse') loadNfse(nfsePage);
    if (page === 'contracts') loadContracts(contractsPage);
    if (page === 'contract-templates') loadContractTemplates(false);
    if (page === 'new-invoice' || page === 'new-nfse') loadClientOptions();
    if (page === 'new-contract') {
      loadClientOptions();
      loadContractTemplates(true).catch(() => {});
    }
  }, [
    step,
    page,
    clientSlug,
    clientsPage,
    invoicesPage,
    nfsePage,
    contractsPage,
    dashboardRecentPage,
    dashboardOverduePage,
    loadDashboard,
    loadClients,
    loadIssuer,
    loadInvoices,
    loadNfse,
    loadContracts,
    loadContractTemplates,
    loadClientOptions,
  ]);

  const loadClientDetail = useCallback(async (slug) => {
    setClientDetailLoading(true);
    setError('');
    try {
      const { client } = await billingApi.getClientBySlug(slug);
      setActiveClient(client);
      setClientForm(clientToForm(client));
      setPage('client-detail');
    } catch (err) {
      setError(err.message);
      navigate('/area-restrita/admin');
      setPage('clients');
    } finally {
      setClientDetailLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    if (step !== 'app' || !clientSlug) return;
    loadClientDetail(clientSlug);
  }, [step, clientSlug, loadClientDetail]);

  const navigatePage = (key) => {
    setError('');
    setInfo('');
    if (key !== 'client-detail') {
      navigate('/area-restrita/admin');
      setActiveClient(null);
    }
    if (key === 'clients') setClientsPage(1);
    if (key === 'invoices') setInvoicesPage(1);
    if (key === 'nfse') setNfsePage(1);
    if (key === 'contracts') setContractsPage(1);
    if (key === 'new-client') {
      setClientForm({ ...emptyClient });
      setCnpjLoading(false);
    }
    if (key === 'issuer') {
      loadIssuer().catch(() => {});
    }
    if (key === 'new-contract') {
      setRectifyingContract(null);
      setContractForm({ ...emptyContractForm });
      loadClientOptions().catch(() => {});
      loadContractTemplates(true).catch(() => {});
    }
    if (key === 'new-contract-template') {
      setEditingTemplateId(null);
      setTemplateForm({ ...emptyTemplateForm, variables: emptyTemplateForm.variables.map((v) => ({ ...v })) });
    }
    if (key === 'contract-templates') {
      loadContractTemplates(false).catch(() => {});
    }
    if (key === 'new-nfse' || key === 'new-invoice') {
      loadClientOptions().catch(() => {});
    }
    if (key === 'new-invoice') {
      loadIssuer().catch(() => {});
      billingApi.listServices().then((d) => setServiceCatalog(d.services || [])).catch(() => {});
    }
    if (key === 'dashboard') {
      setDashboardRecentPage(1);
      setDashboardOverduePage(1);
    }
    setPage(key);
  };

  const openClient = (slug) => {
    navigate(`/area-restrita/admin/clientes/${slug}`);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setOtpMessage('');
    setOtpBusy(true);
    try {
      const data = await billingApi.adminLogin(email, password);
      if (data.requiresOtp) {
        setEmailMasked(data.emailMasked || email);
        setOtpMessage(data.message || 'Enviamos um código para o seu e-mail.');
        if (data.devCode) setOtpCode(String(data.devCode));
        setStep('otp');
        return;
      }
      setAdminEmail(data.email);
      setStep('app');
      await refreshCurrentView();
    } catch (err) {
      setError(err.message);
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyOtp = async (e, codeOverride) => {
    if (e?.preventDefault) e.preventDefault();
    if (otpBusy) return;
    const code = String(codeOverride ?? otpCode).replace(/\D/g, '');
    setError('');
    if (!/^\d{6}$/.test(code)) {
      setError('Informe o código de 6 dígitos.');
      return;
    }
    setOtpBusy(true);
    try {
      const data = await billingApi.adminVerifyCode(email, code);
      setAdminEmail(data.email);
      setOtpCode('');
      setPassword('');
      setStep('app');
      await refreshCurrentView();
    } catch (err) {
      setError(err.message);
    } finally {
      setOtpBusy(false);
    }
  };

  const handleResendOtp = async () => {
    setError('');
    setOtpMessage('');
    setOtpBusy(true);
    try {
      const data = await billingApi.adminLogin(email, password);
      setEmailMasked(data.emailMasked || email);
      setOtpMessage(data.message || 'Enviamos um novo código para o seu e-mail.');
      setOtpCode(data.devCode ? String(data.devCode) : '');
    } catch (err) {
      setError(err.message);
    } finally {
      setOtpBusy(false);
    }
  };

  const handleLogout = async () => {
    await billingApi.adminLogout();
    setStep('login');
    setPassword('');
    setOtpCode('');
    setOtpMessage('');
    setEmailMasked('');
    setPage('dashboard');
  };

  const handleCnpjLookup = async (cnpjMasked) => {
    const digits = cnpjMasked.replace(/\D/g, '');
    if (digits.length !== 14) return;
    setCnpjLoading(true);
    setError('');
    setInfo('');
    try {
      const data = await billingApi.lookupCnpj(digits);
      setClientForm((prev) => ({
        ...prev,
        legalName: data.legalName || prev.legalName,
        billingEmail: data.billingEmail || prev.billingEmail,
        contactPhone: data.contactPhone ? maskPhoneInput(data.contactPhone) : prev.contactPhone,
        addressStreet: data.addressStreet || prev.addressStreet,
        addressNumber: data.addressNumber || prev.addressNumber,
        addressComplement: data.addressComplement || prev.addressComplement,
        addressNeighborhood: data.addressNeighborhood || prev.addressNeighborhood,
        addressCity: data.addressCity || prev.addressCity,
        addressState: data.addressState || prev.addressState,
        addressZip: data.addressZip || prev.addressZip,
        contactName: data.tradeName || prev.contactName,
      }));
      if (data.status) setInfo(`Situação cadastral: ${data.status}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setCnpjLoading(false);
    }
  };

  const handleCepLookup = async (cepMasked) => {
    const data = await fetchCep(cepMasked);
    if (!data) return;
    setClientForm((prev) => ({
      ...prev,
      addressStreet: data.addressStreet || prev.addressStreet,
      addressNeighborhood: data.addressNeighborhood || prev.addressNeighborhood,
      addressCity: data.addressCity || prev.addressCity,
      addressState: data.addressState || prev.addressState,
    }));
  };

  const handleCreateClient = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    try {
      const { client } = await billingApi.createClient({
        legalName: clientForm.legalName,
        cnpj: clientForm.cnpj.replace(/\D/g, ''),
        billingEmail: clientForm.billingEmail,
        contactName: clientForm.contactName,
        contactPhone: clientForm.contactPhone,
        addressStreet: clientForm.addressStreet,
        addressNumber: clientForm.addressNumber,
        addressComplement: clientForm.addressComplement,
        addressNeighborhood: clientForm.addressNeighborhood,
        addressCity: clientForm.addressCity,
        addressState: clientForm.addressState,
        addressZip: clientForm.addressZip,
        notes: clientForm.notes,
      });
      setClientForm({ ...emptyClient });
      await refreshCurrentView();
      openClient(client.slug);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveIssuer = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setIssuerSubmitting(true);
    try {
      const data = await billingApi.updateIssuer(issuerForm);
      setIssuerForm({ ...emptyIssuer, ...(data.issuer || {}) });
      setInfo('Cadastro da contratada atualizado.');
    } catch (err) {
      setError(err.message);
    } finally {
      setIssuerSubmitting(false);
    }
  };

  const handleUpdateClient = async (e) => {
    e.preventDefault();
    if (!clientSlug) return;
    setError('');
    setInfo('');
    try {
      const { client } = await billingApi.updateClientBySlug(clientSlug, {
        legalName: clientForm.legalName,
        cnpj: clientForm.cnpj.replace(/\D/g, ''),
        billingEmail: clientForm.billingEmail,
        contactName: clientForm.contactName,
        contactPhone: clientForm.contactPhone,
        addressStreet: clientForm.addressStreet,
        addressNumber: clientForm.addressNumber,
        addressComplement: clientForm.addressComplement,
        addressNeighborhood: clientForm.addressNeighborhood,
        addressCity: clientForm.addressCity,
        addressState: clientForm.addressState,
        addressZip: clientForm.addressZip,
        notes: clientForm.notes,
      });
      setActiveClient(client);
      setClientForm(clientToForm(client));
      await refreshCurrentView();
      setInfo('Cliente atualizado com sucesso.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteClient = async (cnpj) => {
    if (!clientSlug) return;
    setDeleteLoading(true);
    setError('');
    try {
      await billingApi.deactivateClientBySlug(clientSlug, cnpj);
      setDeleteModalOpen(false);
      setActiveClient(null);
      await refreshCurrentView();
      navigate('/area-restrita/admin');
      setPage('clients');
    } catch (err) {
      setError(err.message);
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleCreateInvoice = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await billingApi.createInvoice(buildInvoicePayload());
      setInvoiceForm({ clientId: '', dueDate: '', paymentLink: 'auto', notes: '', items: [{ ...emptyItem }] });
      await refreshCurrentView();
      setPage('invoices');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleEmit = async (id) => {
    setError('');
    setEmittingInvoiceId(id);
    try {
      await billingApi.emitInvoice(id);
      await refreshCurrentView();
    } catch (err) {
      setError(err.message);
    } finally {
      setEmittingInvoiceId(null);
    }
  };

  const handleStatus = async (id, status) => {
    setError('');
    try {
      await billingApi.updateInvoiceStatus(id, status);
      await refreshCurrentView();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteInvoice = async (id, number) => {
    if (!window.confirm(`Excluir a fatura ${number}? Esta ação não pode ser desfeita.`)) return;
    setError('');
    try {
      await billingApi.deleteInvoice(id);
      setInfo('Fatura excluída com sucesso.');
      await refreshCurrentView();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDownload = async (id, number) => {
    try {
      const blob = await billingApi.downloadAdminPdf(id);
      await downloadBlob(blob, invoicePdfFilename(number));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUploadNfse = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!nfseFile) {
      setError('Selecione o PDF da NFS-e.');
      return;
    }
    if (!nfseForm.clientId || !nfseForm.accessKey || !nfseForm.number || !nfseForm.competenceDate) {
      setError('Tomador (cliente), chave de acesso, número e competência são obrigatórios.');
      return;
    }

    setNfseUploading(true);
    try {
      const formData = new FormData();
      formData.append('pdf', nfseFile);
      formData.append('clientId', nfseForm.clientId);
      formData.append('accessKey', nfseForm.accessKey.replace(/\D/g, ''));
      formData.append('number', nfseForm.number.trim());
      formData.append('competenceDate', nfseForm.competenceDate);
      if (nfseForm.issuedAt) formData.append('issuedAt', nfseForm.issuedAt.trim());
      if (nfseForm.dpsNumber) formData.append('dpsNumber', nfseForm.dpsNumber.trim());
      if (nfseForm.dpsSeries) formData.append('dpsSeries', nfseForm.dpsSeries.trim());
      if (nfseForm.takerName) formData.append('takerName', nfseForm.takerName.trim());
      if (nfseForm.takerCnpj) formData.append('takerCnpj', nfseForm.takerCnpj.replace(/\D/g, ''));
      if (nfseForm.serviceCode) formData.append('serviceCode', nfseForm.serviceCode.trim());
      if (nfseForm.serviceDescription) formData.append('serviceDescription', nfseForm.serviceDescription.trim());
      formData.append('amountCents', String(reaisInputToCents(nfseForm.amount)));
      if (nfseForm.municipality) formData.append('municipality', nfseForm.municipality.trim());
      if (nfseForm.invoiceId) formData.append('invoiceId', nfseForm.invoiceId);

      await billingApi.uploadNfse(formData);
      setNfseForm(emptyNfse);
      setNfseFile(null);
      setInfo('NFS-e enviada com sucesso.');
      setPage('nfse');
      setNfsePage(1);
      await loadNfse(1);
    } catch (err) {
      setError(err.message);
    } finally {
      setNfseUploading(false);
    }
  };

  const handleDeleteNfse = async (id, number) => {
    if (!window.confirm(`Excluir a NFS-e ${number}? Esta ação não pode ser desfeita.`)) return;
    setError('');
    try {
      await billingApi.deleteNfse(id);
      setInfo('NFS-e excluída.');
      await loadNfse(nfsePage);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDownloadNfse = async (doc) => {
    try {
      const blob = await billingApi.downloadAdminNfsePdf(doc.id);
      await downloadBlob(blob, nfsePdfFilename(doc));
    } catch (err) {
      setError(err.message);
    }
  };

  const buildInvoicePayload = () => ({
    clientId: invoiceForm.clientId,
    dueDate: invoiceForm.dueDate,
    paymentLink: invoiceForm.paymentLink,
    notes: invoiceForm.notes,
    items: invoiceForm.items.map((item) => ({
      description: item.description,
      quantity: parseFloat(item.quantity) || 1,
      unitPriceCents: Math.round(parseFloat(item.unitPriceCents) * 100) || 0,
    })),
  });

  const closePdfPreview = useCallback(() => {
    setPdfPreview((current) => {
      if (current?.pdfUrl) URL.revokeObjectURL(current.pdfUrl);
      return null;
    });
  }, []);

  const showHtmlPreview = useCallback((html, title) => {
    setPdfPreview({
      title,
      html,
      loading: false,
    });
  }, []);

  const showPdfBlobPreview = useCallback((blob, title) => {
    const typed =
      blob?.type === 'application/pdf'
        ? blob
        : new Blob([blob], { type: 'application/pdf' });
    const pdfUrl = URL.createObjectURL(typed);
    setPdfPreview({
      title,
      pdfUrl,
      loading: false,
    });
  }, []);

  const handlePreviewDraft = async () => {
    setError('');
    if (!invoiceForm.clientId || !invoiceForm.dueDate) {
      setError('Selecione o cliente e a data de vencimento para ver a prévia.');
      return;
    }
    if (invoiceForm.items.some((item) => !item.description?.trim())) {
      setError('Preencha a descrição de todos os itens para ver a prévia.');
      return;
    }

    setPreviewLoading(true);
    setPdfPreview({ title: 'Prévia da fatura', loading: true });
    try {
      const html = await billingApi.previewInvoice(buildInvoicePayload());
      showHtmlPreview(html, 'Prévia da fatura');
    } catch (err) {
      setPdfPreview(null);
      setError(err.message);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handlePreviewInvoice = async (id, number) => {
    setError('');
    setPdfPreview({ title: `Prévia ${number}`, loading: true });
    try {
      const html = await billingApi.previewInvoicePdf(id);
      showHtmlPreview(html, `Prévia ${number}`);
    } catch (err) {
      setPdfPreview(null);
      setError(err.message);
    }
  };

  const handlePreviewNfse = async (doc) => {
    setError('');
    setPdfPreview({ title: `NFS-e ${doc.number}`, loading: true });
    try {
      const blob = await billingApi.downloadAdminNfsePdf(doc.id);
      showPdfBlobPreview(blob, `NFS-e ${doc.number}`);
    } catch (err) {
      setPdfPreview(null);
      setError(err.message);
    }
  };

  const buildContractPayload = () => ({
    templateId: contractForm.templateId,
    clientId: contractForm.clientId,
    sendEmail: contractForm.sendEmail.trim(),
    ccEmails: contractForm.ccEmails.trim(),
    variables: contractForm.variables || {},
    contractDate: contractForm.variables?.contractDate || '',
    startDate: contractForm.variables?.startDate || contractForm.variables?.contractDate || '',
    durationMonths: contractForm.variables?.durationMonths || '12',
    paymentDay: contractForm.variables?.paymentDay || '10',
    subscriptionPeriod: contractForm.variables?.subscriptionPeriod || 'mensal',
    implementationFee: contractForm.variables?.implementationFee || '',
    subscriptionFee: contractForm.variables?.subscriptionFee || '',
    firstMonthTotal: contractForm.variables?.firstMonthTotal || '',
    newDemandFee: contractForm.variables?.newDemandFee || '',
    scope: contractForm.variables?.scope || '',
    clientLegalName: contractForm.variables?.clientLegalName || '',
    clientCnpj: contractForm.variables?.clientCnpj || '',
    clientAddress: contractForm.variables?.clientAddress || '',
    city: contractForm.variables?.city || '',
    bodyText: contractForm.bodyText,
    send: true,
    requestSignature: contractForm.requestSignature !== false,
    draftId: contractForm.draftId || undefined,
    proposalId: contractForm.proposalId || undefined,
    serviceId: contractForm.serviceId || undefined,
    number: rectifyingContract?.number || undefined,
    isRectified: Boolean(rectifyingContract),
  });

  const handlePreviewContract = async () => {
    setError('');
    if (!contractForm.templateId || !contractForm.clientId) {
      setError('Selecione o modelo e o cliente para ver a prévia.');
      return;
    }
    setContractPreviewing(true);
    setPdfPreview({
      title: rectifyingContract
        ? `Prévia retificação ${rectifyingContract.number}`
        : 'Prévia do contrato',
      loading: true,
    });
    try {
      const html = await billingApi.previewContract(buildContractPayload());
      showHtmlPreview(
        html,
        rectifyingContract
          ? `Prévia retificação ${rectifyingContract.number}`
          : 'Prévia do contrato'
      );
    } catch (err) {
      setPdfPreview(null);
      setError(err.message);
    } finally {
      setContractPreviewing(false);
    }
  };

  const handleCreateContract = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!contractForm.templateId) {
      setError('Selecione um modelo de contrato.');
      return;
    }
    if (!contractForm.clientId) {
      setError('Selecione um cliente.');
      return;
    }
    if (!contractForm.sendEmail.trim()) {
      setError('Informe o e-mail de envio.');
      return;
    }
    setContractSubmitting(true);
    try {
      const payload = buildContractPayload();
      const result = rectifyingContract
        ? await billingApi.rectifyContract(rectifyingContract.id, payload)
        : await billingApi.createContract(payload);
      setContractForm({ ...emptyContractForm });
      setRectifyingContract(null);
      setInfo(
        rectifyingContract
          ? `Contrato ${result.contract?.number || ''} retificado e enviado.`
          : result.contract?.signatureStatus === 'pendente'
            ? `Contrato ${result.contract?.number || ''} assinado por você e enviado para assinatura do cliente.`
            : `Contrato ${result.contract?.number || ''} gerado e enviado.`
      );
      if (result.devSignUrl) console.info('[dev] link de assinatura:', result.devSignUrl);
      setPage('contracts');
      setContractsPage(1);
      await loadContracts(1);
    } catch (err) {
      setError(err.message);
    } finally {
      setContractSubmitting(false);
    }
  };

  const openDraftContract = async (contractId) => {
    setError('');
    setInfo('');
    try {
      const { contract } = await billingApi.getContract(contractId);
      if (!contract.isDraft) {
        navigatePage('contracts');
        return;
      }
      setRectifyingContract(null);
      setContractForm({
        ...emptyContractForm,
        templateId: contract.templateId || '',
        clientId: contract.clientId,
        sendEmail: contract.sendEmail || '',
        variables: { ...(contract.variables || {}) },
        bodyText: '',
        requestSignature: true,
        draftId: contract.id,
        proposalId: contract.proposalId || '',
        serviceId: contract.serviceId || '',
      });
      await loadClientOptions();
      await loadContractTemplates(true);
      setPage('new-contract');
      setInfo('Rascunho criado a partir da proposta aceita. Revise as condições e envie para assinatura.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCopySignLink = async (contract) => {
    setError('');
    try {
      const { url } = await billingApi.contractSignLink(contract.id);
      try {
        await navigator.clipboard.writeText(url);
        setInfo(`Novo link de assinatura do contrato ${contract.number} copiado. O link anterior deixou de valer.`);
      } catch {
        window.prompt('Copie o link de assinatura:', url);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCancelSignature = async (contract) => {
    if (!window.confirm(`Cancelar a assinatura do contrato ${contract.number}? O link enviado ao cliente deixa de funcionar.`)) return;
    setError('');
    try {
      await billingApi.cancelContractSignature(contract.id);
      setInfo(`Assinatura do contrato ${contract.number} cancelada.`);
      await loadContracts(contractsPage);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDownloadSignedContract = async (contract) => {
    setError('');
    try {
      const blob = await billingApi.downloadSignedContractPdf(contract.id, true);
      showPdfBlobPreview(blob, `Contrato ${contract.number} · via assinada`);
    } catch (err) {
      setError(err.message);
    }
  };

  const openRectifyContract = async (contract) => {
    setError('');
    setInfo('');
    try {
      const data = await billingApi.getContract(contract.id);
      const full = data.contract || contract;
      const vars = { ...(full.variables || {}) };
      if (!vars.clientLegalName && full.clientLegalName) vars.clientLegalName = full.clientLegalName;
      if (!vars.clientCnpj && full.clientCnpjFormatted) vars.clientCnpj = full.clientCnpjFormatted;
      if (!vars.clientAddress && full.clientAddress) vars.clientAddress = full.clientAddress;
      if (!vars.contractDate && full.contractDate) vars.contractDate = full.contractDate;
      if (!vars.durationMonths && full.durationMonths) vars.durationMonths = String(full.durationMonths);
      if (!vars.paymentDay && full.paymentDay) vars.paymentDay = String(full.paymentDay);
      if (!vars.implementationFee && full.implementationFeeCents != null) {
        vars.implementationFee = (full.implementationFeeCents / 100).toFixed(2).replace('.', ',');
      }
      if (!vars.subscriptionFee && full.subscriptionFeeCents != null) {
        vars.subscriptionFee = (full.subscriptionFeeCents / 100).toFixed(2).replace('.', ',');
      }
      if (!vars.scope && full.scope) vars.scope = full.scope;

      setRectifyingContract(full);
      setContractForm({
        templateId: full.templateId || '',
        clientId: full.clientId || '',
        sendEmail: full.sendEmail || '',
        ccEmails: full.ccEmails || '',
        variables: vars,
        bodyText: full.bodyText || '',
      });
      await loadClientOptions();
      await loadContractTemplates(true);
      setPage('new-contract');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveContractTemplate = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setTemplateSubmitting(true);
    try {
      const payload = {
        kind: templateForm.kind || 'contrato',
        name: templateForm.name,
        description: templateForm.description,
        bodyTemplate: templateForm.bodyTemplate,
        variables: templateForm.variables,
      };
      if (editingTemplateId) {
        await billingApi.updateContractTemplate(editingTemplateId, payload);
        setInfo('Modelo atualizado.');
      } else {
        await billingApi.createContractTemplate(payload);
        setInfo('Modelo criado.');
      }
      setEditingTemplateId(null);
      setTemplateForm({ ...emptyTemplateForm, variables: emptyTemplateForm.variables.map((v) => ({ ...v })) });
      setPage('contract-templates');
      await loadContractTemplates(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setTemplateSubmitting(false);
    }
  };

  const openEditTemplate = (template) => {
    const bodyTemplate = template.bodyTemplate || '';
    const variables = syncVariablesFromBody(
      bodyTemplate,
      (template.variables || []).map((v) => ({ ...v, keyLocked: true }))
    );
    setEditingTemplateId(template.id);
    setTemplateForm({
      kind: template.kind || 'contrato',
      name: template.name || '',
      description: template.description || '',
      bodyTemplate,
      variables,
    });
    setPage('edit-contract-template');
  };

  const openDeleteTemplate = (template) => {
    setTemplateToDelete(template);
  };

  const handleConfirmDeleteTemplate = async () => {
    if (!templateToDelete) return;
    setError('');
    setTemplateDeleteLoading(true);
    try {
      await billingApi.deleteContractTemplate(templateToDelete.id);
      setInfo('Modelo excluído.');
      setTemplateToDelete(null);
      await loadContractTemplates(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setTemplateDeleteLoading(false);
    }
  };

  const handlePreviewContractPdf = async (contract) => {
    setError('');
    setPdfPreview({ title: `Contrato ${contract.number}`, loading: true });
    try {
      const blob = await billingApi.downloadAdminContractPdf(contract.id, true);
      showPdfBlobPreview(blob, `Contrato ${contract.number}`);
    } catch (err) {
      setPdfPreview(null);
      setError(err.message);
    }
  };

  const handleResendContract = (contract) => {
    setError('');
    setInfo('');
    setResendContract(contract);
  };

  const handleConfirmResendContract = async ({ sendEmail, ccEmails }) => {
    if (!resendContract) return;
    setResendingContractId(resendContract.id);
    try {
      await billingApi.resendContract(resendContract.id, {
        sendEmail,
        ccEmails,
      });
      setInfo(`Contrato ${resendContract.number} reenviado para ${sendEmail}.`);
      setResendContract(null);
      await loadContracts(contractsPage);
    } catch (err) {
      setError(err.message);
    } finally {
      setResendingContractId(null);
    }
  };

  const updateInvoiceItem = (idx, field, value) => {
    setInvoiceForm((prev) => {
      const items = [...prev.items];
      items[idx] = { ...items[idx], [field]: value };
      return { ...prev, items };
    });
  };

  const removeInvoiceItem = (idx) => {
    setInvoiceForm((prev) => {
      if (prev.items.length <= 1) return prev;
      return { ...prev, items: prev.items.filter((_, itemIdx) => itemIdx !== idx) };
    });
  };

  const getInvoiceItemTotalCents = (item) => {
    const quantity = parseFloat(item.quantity) || 0;
    const unitReais = parseFloat(item.unitPriceCents) || 0;
    return Math.round(quantity * unitReais * 100);
  };

  const invoiceItemsTotalCents = invoiceForm.items.reduce(
    (sum, item) => sum + getInvoiceItemTotalCents(item),
    0
  );

  const meiUsedPercent = dashboard?.mei
    ? Math.min(100, Number(dashboard.mei.usedPercent || 0))
    : 0;
  const meiTone = meiUsedPercent >= 100 ? 'warning' : meiUsedPercent >= 80 ? 'warning' : 'soft';

  const invoiceClientOptions = clientSelectOptions.map((c) => ({
    value: c.id,
    label: c.legalName,
    hint: c.cnpjFormatted || c.cnpjMasked,
    cnpjFormatted: c.cnpjFormatted || '',
    cnpjDigits: String(c.cnpjFormatted || '').replace(/\D/g, ''),
    searchText: [c.legalName, c.cnpjFormatted, c.cnpjMasked, c.billingEmail, c.addressCity]
      .filter(Boolean)
      .join(' '),
  }));

  const clientsById = clientSelectOptions.reduce((acc, client) => {
    acc[client.id] = client;
    return acc;
  }, {});

  if (step === 'loading') {
    return <PortalLoading />;
  }

  if (step === 'login') {
    return (
      <PortalAuth
        tab="admin"
        title="Administração"
        subtitle="Entre com seu e-mail e senha. Depois, confirme o código enviado ao seu e-mail."
      >
        {error && <PortalAlert>{error}</PortalAlert>}
        <form className="pa-form" onSubmit={handleLogin}>
          <div className="pa-field">
            <label htmlFor="email">E-mail</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="voce@empresa.com"
              autoComplete="username"
              required
            />
          </div>
          <div className="pa-field">
            <label htmlFor="password">Senha</label>
            <PasswordInput
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Sua senha"
              required
            />
          </div>
          <button type="submit" className="hx-btn hx-btn--solid pa-submit" disabled={otpBusy}>
            {otpBusy ? 'Enviando…' : 'Continuar'}
          </button>
        </form>
      </PortalAuth>
    );
  }

  if (step === 'otp') {
    return (
      <PortalAuth
        tab="admin"
        title="Código de verificação"
        subtitle={
          <>
            Enviamos um código de 6 dígitos para <strong>{emailMasked || email}</strong>.
          </>
        }
      >
        {otpMessage && <PortalAlert type="success">{otpMessage}</PortalAlert>}
        {error && <PortalAlert>{error}</PortalAlert>}
        <form className="pa-form" onSubmit={handleVerifyOtp}>
          <div className="pa-field">
            <label htmlFor="admin-otp">Código</label>
            <OtpInput
              id="admin-otp"
              value={otpCode}
              onChange={(next) => {
                setOtpCode(next);
                if (next.length === 6 && !otpBusy) {
                  handleVerifyOtp(null, next);
                }
              }}
              autoFocus
              disabled={otpBusy}
            />
          </div>
          <button type="submit" className="hx-btn hx-btn--solid pa-submit" disabled={otpBusy || otpCode.length !== 6}>
            {otpBusy ? 'Verificando…' : 'Entrar'}
          </button>
          <div className="pa-links">
            <button
              type="button"
              className="pa-link"
              onClick={() => {
                setStep('login');
                setOtpCode('');
                setError('');
                setOtpMessage('');
              }}
              disabled={otpBusy}
            >
              <i className="fas fa-arrow-left" aria-hidden="true" /> Voltar
            </button>
            <button type="button" className="pa-link" onClick={handleResendOtp} disabled={otpBusy}>
              Reenviar código
            </button>
          </div>
        </form>
      </PortalAuth>
    );
  }

  return (
    <AdminShell
      userEmail={adminEmail}
      activePage={
        page === 'client-detail' || page === 'new-client'
          ? 'clients'
          : page === 'new-nfse'
            ? 'nfse'
            : page === 'new-contract'
              ? 'contracts'
              : page === 'new-contract-template' || page === 'edit-contract-template'
                ? 'contract-templates'
                : page
      }
      onNavigate={navigatePage}
      onLogout={handleLogout}
    >
      {error && <div className="admin-alert admin-alert--error">{error}</div>}
      {info && <div className="admin-alert admin-alert--info">{info}</div>}

      {page === 'dashboard' && dashboard && (
        <>
          <AdminPageHeader
            title="Insights"
            subtitle="Visão geral do faturamento, NFS-e da MEI e pendências"
          />
          <div className="admin-stats">
            <StatCard
              icon="revenue"
              label="Faturado no mês"
              value={formatBRL(dashboard.summary.paidThisMonthCents)}
              hint="Recebido neste período"
            />
            <StatCard
              icon="pending"
              label="Pendente"
              value={formatBRL(dashboard.summary.pendingCents)}
              hint="Enviadas e aguardando pagamento"
              tone="soft"
            />
            <StatCard
              icon="overdue"
              label="Atrasadas"
              value={dashboard.summary.overdueCount}
              hint={dashboard.summary.overdueCount === 1 ? 'Fatura vencida' : 'Faturas vencidas'}
              tone="warning"
            />
            <StatCard
              icon="clients"
              label="Clientes ativos"
              value={dashboard.summary.activeClients}
              hint="Cadastros em operação"
            />
          </div>

          {dashboard.mei && (
            <div className="admin-panel">
              <div className="admin-panel__header">
                <div>
                  <h2>Faturamento MEI · {dashboard.mei.year}</h2>
                  <p>
                    Soma das NFS-e pela competência, contra o teto {dashboard.mei.proportional ? 'proporcional' : 'anual'} de{' '}
                    {formatBRL(dashboard.mei.limitCents)}
                  </p>
                </div>
                <button type="button" className="admin-btn admin-btn--secondary" onClick={() => navigatePage('nfse')}>
                  Ver notas
                </button>
              </div>
              <div className="admin-stats admin-stats--compact">
                <StatCard
                  icon="revenue"
                  label={`NFS-e em ${dashboard.mei.year}`}
                  value={formatBRL(dashboard.mei.yearCents)}
                  hint={`${dashboard.mei.yearCount} nota${dashboard.mei.yearCount === 1 ? '' : 's'} no ano`}
                  tone={meiTone}
                />
                <StatCard
                  icon="pending"
                  label="Restante no teto"
                  value={formatBRL(dashboard.mei.remainingCents)}
                  hint={
                    meiUsedPercent >= 100
                      ? 'Teto anual atingido'
                      : `${meiUsedPercent.toFixed(1).replace('.', ',')}% do limite usado`
                  }
                  tone={meiUsedPercent >= 100 ? 'warning' : 'soft'}
                />
                <StatCard
                  icon="overdue"
                  label="NFS-e neste mês"
                  value={formatBRL(dashboard.mei.monthCents)}
                  hint={`${dashboard.mei.monthCount} nota${dashboard.mei.monthCount === 1 ? '' : 's'} na competência atual`}
                  tone="soft"
                />
                <StatCard
                  icon="clients"
                  label="Total no sistema"
                  value={formatBRL(dashboard.mei.allTimeCents)}
                  hint={`${dashboard.mei.allTimeCount} NFS-e arquivada${dashboard.mei.allTimeCount === 1 ? '' : 's'}`}
                />
              </div>
              <MeiInsights mei={dashboard.mei} />
            </div>
          )}

          {dashboard.revenueByMonth?.length > 0 && (
            <div className="admin-panel">
              <div className="admin-panel__header">
                <div>
                  <h2>Receita por mês</h2>
                  <p>Faturas pagas pelo portal, pelo mês do pagamento</p>
                </div>
              </div>
              <RevenueChart months={dashboard.revenueByMonth} />
            </div>
          )}

          {(dashboard.overduePagination?.total || 0) > 0 && (
            <div className="admin-panel">
              <div className="admin-panel__header">
                <h2>Faturas em atraso</h2>
              </div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr><th>Número</th><th>Cliente</th><th>Vencimento</th><th>Valor</th></tr>
                  </thead>
                  <tbody>
                    {dashboard.overdueInvoices.map((inv) => (
                      <tr key={inv.id}>
                        <td>{inv.number}</td>
                        <td>{inv.clientName}</td>
                        <td>{formatDate(inv.dueDate)}</td>
                        <td>{formatBRL(inv.totalCents)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={dashboard.overduePagination.page}
                totalPages={dashboard.overduePagination.totalPages}
                total={dashboard.overduePagination.total}
                onPageChange={setDashboardOverduePage}
              />
            </div>
          )}

          <div className="admin-panel">
            <div className="admin-panel__header">
              <h2>Faturas recentes</h2>
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr><th>Número</th><th>Cliente</th><th>Status</th><th>Valor</th></tr>
                </thead>
                <tbody>
                  {dashboard.recentInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={4}>Nenhuma fatura encontrada.</td>
                    </tr>
                  ) : (
                    dashboard.recentInvoices.map((inv) => (
                      <tr key={inv.id}>
                        <td>{inv.number}</td>
                        <td>{inv.clientName}</td>
                        <td><StatusBadge status={inv.status} /></td>
                        <td>{formatBRL(inv.totalCents)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <Pagination
              page={dashboard.recentPagination.page}
              totalPages={dashboard.recentPagination.totalPages}
              total={dashboard.recentPagination.total}
              onPageChange={setDashboardRecentPage}
            />
          </div>
        </>
      )}

      {page === 'clients' && (
        <>
          <AdminPageHeader
            title="Clientes"
            subtitle={`${clientsPagination.total} cadastrados`}
            action={
              <div className="admin-header-actions">
                <button type="button" className="admin-btn admin-btn--secondary" onClick={() => navigatePage('issuer')}>
                  Contratada
                </button>
                <button type="button" className="admin-btn" onClick={() => navigatePage('new-client')}>
                  Novo cliente
                </button>
              </div>
            }
          />
          <div className="admin-panel">
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Nome</th>
                    <th>CNPJ</th>
                    <th>E-mail</th>
                    <th>Cidade</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {clients.map((c) => (
                    <tr
                      key={c.id}
                      className="admin-table__row-link"
                      onClick={() => c.slug && openClient(c.slug)}
                    >
                      <td>{c.legalName}</td>
                      <td>{c.cnpjFormatted || c.cnpjMasked}</td>
                      <td>{c.billingEmail}</td>
                      <td>{c.addressCity ? `${c.addressCity} - ${c.addressState || ''}` : '—'}</td>
                      <td><StatusBadge status={c.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={clientsPagination.page}
              totalPages={clientsPagination.totalPages}
              total={clientsPagination.total}
              onPageChange={setClientsPage}
            />
          </div>
        </>
      )}

      {page === 'invoices' && (
        <>
          <AdminPageHeader
            title="Faturas"
            subtitle={`${invoicesPagination.total} no total`}
            action={
              <button type="button" className="admin-btn" onClick={() => navigatePage('new-invoice')}>
                Nova fatura
              </button>
            }
          />
          <div className="admin-panel">
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Número</th>
                    <th>Cliente</th>
                    <th>Vencimento</th>
                    <th>Valor</th>
                    <th>Status</th>
                    <th>NFS-e</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td>
                        {inv.number}
                        {inv.kind && inv.kind !== 'avulsa' ? (
                          <span className="inv-kind">
                            {inv.kind === 'implantacao' ? 'Implantação' : `Mensalidade ${inv.billingCycle || ''}`}
                            {' · automática'}
                          </span>
                        ) : null}
                        {inv.pixAuto ? <span className="inv-kind inv-kind--pix">Pix automático</span> : null}
                      </td>
                      <td>{inv.clientName}</td>
                      <td>{formatDate(inv.dueDate)}</td>
                      <td>{formatBRL(inv.totalCents)}</td>
                      <td><StatusBadge status={inv.status} /></td>
                      <td>
                        {inv.nfseStatus === 'vinculada' ? (
                          <span className="nfse-tag nfse-tag--ok" title="NFS-e vinculada">NFS-e {inv.nfseNumber}</span>
                        ) : inv.nfseStatus === 'pendente' ? (
                          <span className="nfse-cell">
                            <span className="nfse-tag nfse-tag--pending" title="Fatura emitida sem NFS-e vinculada">Pendente</span>
                            <button type="button" className="nfse-cell__action" onClick={() => setWaivingInvoice(inv)}>
                              Dispensar
                            </button>
                          </span>
                        ) : inv.nfseStatus === 'dispensada' ? (
                          <span className="nfse-cell">
                            <span className="nfse-tag nfse-tag--muted" title={inv.nfseWaivedReason ? `Motivo: ${inv.nfseWaivedReason}` : 'NFS-e dispensada'}>
                              Dispensada
                            </span>
                            <button
                              type="button"
                              className="nfse-cell__action"
                              onClick={async () => {
                                try {
                                  const data = await billingApi.setNfseWaiver(inv.id, { waive: false });
                                  setInvoices((list) => list.map((x) => (x.id === inv.id ? { ...x, ...data.invoice } : x)));
                                  setInfo(`A fatura ${inv.number} voltou a aguardar NFS-e.`);
                                } catch (err) {
                                  setError(err.message);
                                }
                              }}
                            >
                              Desfazer
                            </button>
                          </span>
                        ) : (
                          <span className="nfse-tag">—</span>
                        )}
                      </td>
                      <td>
                        <div className="admin-table__actions">
                          {inv.status === 'rascunho' && (
                            <>
                              <button
                                type="button"
                                className="admin-btn admin-btn--sm admin-btn--secondary"
                                onClick={() => handlePreviewInvoice(inv.id, inv.number)}
                              >
                                Ver rascunho
                              </button>
                              <button
                                type="button"
                                className="admin-btn admin-btn--sm"
                                onClick={() => handleEmit(inv.id)}
                                disabled={emittingInvoiceId === inv.id}
                              >
                                {emittingInvoiceId === inv.id ? 'Emitindo...' : 'Emitir'}
                              </button>
                              <button
                                type="button"
                                className="admin-btn admin-btn--sm admin-btn--danger"
                                onClick={() => handleDeleteInvoice(inv.id, inv.number)}
                              >
                                Excluir
                              </button>
                            </>
                          )}
                          {inv.hasPdf && (
                            <button type="button" className="admin-btn admin-btn--sm admin-btn--secondary" onClick={() => handleDownload(inv.id, inv.number)}>
                              PDF
                            </button>
                          )}
                          {inv.status === 'enviada' && (
                            <button type="button" className="admin-btn admin-btn--sm admin-btn--secondary" onClick={() => handleStatus(inv.id, 'paga')}>
                              Marcar paga
                            </button>
                          )}
                          {['enviada', 'atrasada'].includes(inv.status) && (
                            <button type="button" className="admin-btn admin-btn--sm admin-btn--danger" onClick={() => handleStatus(inv.id, 'cancelada')}>
                              Cancelar
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={invoicesPagination.page}
              totalPages={invoicesPagination.totalPages}
              total={invoicesPagination.total}
              onPageChange={setInvoicesPage}
            />
            {waivingInvoice && (
              <NfseWaiverModal
                invoice={waivingInvoice}
                onClose={() => setWaivingInvoice(null)}
                onSaved={(updated) => {
                  setWaivingInvoice(null);
                  setInvoices((list) => list.map((x) => (x.id === updated.id ? { ...x, ...updated } : x)));
                  setInfo(`NFS-e da fatura ${updated.number} dispensada.`);
                }}
              />
            )}
          </div>
        </>
      )}

      {page === 'nfse' && (
        <>
          <AdminPageHeader
            title="NFS-e"
            subtitle={
              nfseTotals
                ? `${nfseTotals.count} nota${nfseTotals.count === 1 ? '' : 's'} · ${formatBRL(nfseTotals.yearCents)} em ${nfseTotals.year} · ${formatBRL(nfseTotals.totalCents)} no total`
                : `${nfsePagination.total} documento${nfsePagination.total === 1 ? '' : 's'} arquivado${nfsePagination.total === 1 ? '' : 's'}. Essas notas também aparecerão para os clientes.`
            }
            action={
              <button type="button" className="admin-btn" onClick={() => navigatePage('new-nfse')}>
                Enviar NFS-e
              </button>
            }
          />
          <div className="admin-panel">
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Número</th>
                    <th>Cliente</th>
                    <th>Competência</th>
                    <th>Valor</th>
                    <th>Fatura</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {nfseDocuments.length === 0 ? (
                    <tr>
                      <td colSpan={6}>Nenhuma NFS-e arquivada.</td>
                    </tr>
                  ) : (
                    nfseDocuments.map((doc) => (
                      <tr key={doc.id}>
                        <td>{doc.number}</td>
                        <td>{doc.clientName}</td>
                        <td>{formatDate(doc.competenceDate)}</td>
                        <td>{formatBRL(doc.amountCents)}</td>
                        <td>
                          {doc.invoiceNumber ? (
                            <span className="nfse-tag nfse-tag--ok">{doc.invoiceNumber}</span>
                          ) : (
                            <span className="nfse-tag nfse-tag--muted">Sem fatura</span>
                          )}
                        </td>
                        <td>
                          <div className="admin-table__actions">
                            <button
                              type="button"
                              className="admin-btn admin-btn--sm admin-btn--secondary"
                              onClick={() => setLinkingNfse(doc)}
                            >
                              {doc.invoiceNumber ? 'Trocar fatura' : 'Vincular fatura'}
                            </button>
                            <button
                              type="button"
                              className="admin-btn admin-btn--sm admin-btn--secondary"
                              onClick={() => handlePreviewNfse(doc)}
                            >
                              Ver
                            </button>
                            <button
                              type="button"
                              className="admin-btn admin-btn--sm admin-btn--secondary"
                              onClick={() => handleDownloadNfse(doc)}
                            >
                              PDF
                            </button>
                            <button
                              type="button"
                              className="admin-btn admin-btn--sm admin-btn--danger"
                              onClick={() => handleDeleteNfse(doc.id, doc.number)}
                            >
                              Excluir
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <Pagination
              page={nfsePagination.page}
              totalPages={nfsePagination.totalPages}
              total={nfsePagination.total}
              onPageChange={setNfsePage}
            />
            {linkingNfse && (
              <NfseLinkModal
                doc={linkingNfse}
                onClose={() => setLinkingNfse(null)}
                onSaved={(updated) => {
                  setLinkingNfse(null);
                  setNfseDocuments((docs) => docs.map((d) => (d.id === updated.id ? { ...d, ...updated } : d)));
                  setInfo(updated.invoiceNumber ? `NFS-e ${updated.number} vinculada à fatura ${updated.invoiceNumber}.` : `Vínculo da NFS-e ${updated.number} removido.`);
                }}
              />
            )}
          </div>
        </>
      )}

      {page === 'services' && <ServicesPage />}

      {page === 'proposals' && <ProposalsPage onOpenContract={openDraftContract} />}

      {page === 'verify' && (
        <>
          <AdminPageHeader
            title="Verificar assinatura"
            subtitle="Confira a autenticidade de um contrato pelo código ou pelo PDF"
          />
          <div className="admin-panel" style={{ padding: 24 }}>
            <VerifyPanel key={verifyCode} initialCode={verifyCode} />
          </div>
        </>
      )}

      {page === 'contracts' && (
        <>
          <AdminPageHeader
            title="Contratos"
            subtitle={`${contractsPagination.total} contrato${contractsPagination.total === 1 ? '' : 's'}`}
            action={
              <button type="button" className="admin-btn" onClick={() => navigatePage('new-contract')}>
                Novo contrato
              </button>
            }
          />
          <div className="admin-panel">
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Número</th>
                    <th>Cliente</th>
                    <th>Data</th>
                    <th>Mensalidade</th>
                    <th>Assinatura</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {contracts.length === 0 ? (
                    <tr>
                      <td colSpan={6}>Nenhum contrato gerado.</td>
                    </tr>
                  ) : (
                    contracts.map((contract) => (
                      <tr key={contract.id}>
                        <td>
                          {contract.isDraft ? <span className="admin-muted">Rascunho</span> : contract.number}
                          {contract.isRectified ? (
                            <span style={{ display: 'block', fontSize: 12, color: '#6b6b6b' }}>
                              retificado{contract.revision ? ` · rev. ${contract.revision}` : ''}
                            </span>
                          ) : null}
                          {contract.proposalId ? (
                            <span style={{ display: 'block', fontSize: 12, color: '#8a7550' }}>da proposta aceita</span>
                          ) : null}
                        </td>
                        <td>
                          {contract.clientName}
                          <span style={{ display: 'block', fontSize: 12, color: '#6b6b6b' }}>{contract.sendEmail}</span>
                        </td>
                        <td>{formatDate(contract.contractDate)}</td>
                        <td>{contract.subscriptionFeeCents ? formatBRL(contract.subscriptionFeeCents) : '—'}</td>
                        <td>
                          {contract.isDraft ? (
                            <span className="sig-pill sig-pill--rascunho">Revisar e enviar</span>
                          ) : contract.signatureStatus === 'assinado' ? (
                            <span className="sig-pill sig-pill--assinado" title={`Assinado em ${new Date(contract.signedAt).toLocaleString('pt-BR')}`}>
                              <i className="fas fa-check" aria-hidden="true" /> Assinado {new Date(contract.signedAt).toLocaleDateString('pt-BR')}
                            </span>
                          ) : contract.signatureStatus === 'pendente' ? (
                            <span className="sig-pill sig-pill--pendente">
                              <i className="far fa-clock" aria-hidden="true" /> Aguardando cliente
                            </span>
                          ) : contract.signatureStatus === 'cancelado' ? (
                            <span className="sig-pill sig-pill--cancelado">Cancelada</span>
                          ) : (
                            <StatusBadge status={contract.status} />
                          )}
                        </td>
                        <td>
                          <div className="admin-table__actions">
                            {contract.isDraft ? (
                              <button type="button" className="admin-btn admin-btn--sm" onClick={() => openDraftContract(contract.id)}>
                                Revisar e enviar
                              </button>
                            ) : (
                              <>
                                {contract.hasSignedPdf ? (
                                  <button type="button" className="admin-btn admin-btn--sm" onClick={() => handleDownloadSignedContract(contract)}>
                                    Via assinada
                                  </button>
                                ) : contract.hasPdf ? (
                                  <button type="button" className="admin-btn admin-btn--sm admin-btn--secondary" onClick={() => handlePreviewContractPdf(contract)}>
                                    Ver
                                  </button>
                                ) : null}
                                {contract.signatureStatus === 'pendente' && (
                                  <button type="button" className="admin-btn admin-btn--sm admin-btn--secondary" onClick={() => handleCopySignLink(contract)}>
                                    Copiar link
                                  </button>
                                )}
                                {contract.hasPdf && contract.signatureStatus !== 'cancelado' && (
                                  <button
                                    type="button"
                                    className="admin-btn admin-btn--sm admin-btn--secondary"
                                    onClick={() => handleResendContract(contract)}
                                    disabled={resendingContractId === contract.id}
                                  >
                                    {resendingContractId === contract.id ? 'Reenviando...' : 'Reenviar'}
                                  </button>
                                )}
                                {contract.signatureStatus !== 'assinado' && (
                                  <button type="button" className="admin-btn admin-btn--sm admin-btn--secondary" onClick={() => openRectifyContract(contract)}>
                                    Retificar
                                  </button>
                                )}
                                {contract.signatureStatus === 'pendente' && (
                                  <button type="button" className="admin-btn admin-btn--sm admin-btn--secondary" onClick={() => handleCancelSignature(contract)}>
                                    Cancelar
                                  </button>
                                )}
                                {contract.contentHash && (
                                  <button
                                    type="button"
                                    className="admin-btn admin-btn--sm admin-btn--secondary"
                                    title="Verificar autenticidade"
                                    onClick={() => {
                                      setVerifyCode(contract.contentHash);
                                      navigatePage('verify');
                                    }}
                                  >
                                    <i className="fas fa-shield-halved" aria-hidden="true" />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <Pagination
              page={contractsPagination.page}
              totalPages={contractsPagination.totalPages}
              total={contractsPagination.total}
              onPageChange={setContractsPage}
            />
          </div>
        </>
      )}

      {page === 'new-contract' && (
        <>
          <AdminPageHeader
            title={rectifyingContract ? `Retificar ${rectifyingContract.number}` : 'Novo contrato'}
            subtitle={
              rectifyingContract
                ? 'O número permanece o mesmo. O documento será marcado como retificado.'
                : 'Número automático e aleatório (ex.: CT-7K4Q-M2XD), que não revela quantos contratos já foram emitidos. Selecione um modelo, preencha e envie.'
            }
          />
          <div className="admin-panel admin-panel--nfse-form" style={{ padding: 20 }}>
            <ContractForm
              form={contractForm}
              setForm={setContractForm}
              clientOptions={invoiceClientOptions}
              clientsById={clientsById}
              templates={contractTemplates.filter((t) => (t.kind || 'contrato') === 'contrato')}
              submitting={contractSubmitting}
              previewing={contractPreviewing}
              mode={rectifyingContract ? 'rectify' : 'create'}
              contractNumber={rectifyingContract?.number || null}
              onCancel={() => {
                setRectifyingContract(null);
                navigatePage('contracts');
              }}
              onPreview={handlePreviewContract}
              onSubmit={handleCreateContract}
            />
          </div>
        </>
      )}

      {page === 'contract-templates' && (
        <>
          <AdminPageHeader
            title="Modelos"
            subtitle="Textos reutilizáveis com variáveis {{chave}} para contratos e propostas"
            action={
              <button
                type="button"
                className="admin-btn"
                onClick={() => {
                  navigatePage('new-contract-template');
                  setTemplateForm((prev) => ({ ...prev, kind: templatesTab }));
                }}
              >
                {templatesTab === 'proposta' ? 'Novo modelo de proposta' : 'Novo modelo de contrato'}
              </button>
            }
          />
          <div className="tpl-tabs" role="tablist" aria-label="Tipo de modelo">
            {[
              ['contrato', 'Contratos'],
              ['proposta', 'Propostas'],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={templatesTab === key}
                className={templatesTab === key ? 'is-active' : ''}
                onClick={() => setTemplatesTab(key)}
              >
                {label} ({contractTemplates.filter((t) => (t.kind || 'contrato') === key).length})
              </button>
            ))}
          </div>
          <div className="admin-panel">
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Nome</th>
                    <th>Descrição</th>
                    <th>Variáveis</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {contractTemplates.filter((t) => (t.kind || 'contrato') === templatesTab).length === 0 ? (
                    <tr>
                      <td colSpan={4}>Nenhum modelo cadastrado.</td>
                    </tr>
                  ) : (
                    contractTemplates.filter((t) => (t.kind || 'contrato') === templatesTab).map((template) => (
                      <tr key={template.id}>
                        <td>{template.name}</td>
                        <td>{template.description || '—'}</td>
                        <td>{(template.variables || []).length}</td>
                        <td>
                          <div className="admin-table__actions">
                            <button
                              type="button"
                              className="admin-btn admin-btn--sm admin-btn--secondary"
                              onClick={() => openEditTemplate(template)}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              className="admin-btn admin-btn--sm admin-btn--danger"
                              onClick={() => openDeleteTemplate(template)}
                            >
                              Excluir
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {(page === 'new-contract-template' || page === 'edit-contract-template') && (
        <>
          <AdminPageHeader
            title={page === 'edit-contract-template' ? 'Editar modelo' : 'Novo modelo'}
            subtitle="Texto com variáveis {{chave}} para reutilizar em contratos e propostas"
          />
          <div className="admin-panel admin-panel--nfse-form" style={{ padding: 20 }}>
            <ContractTemplateForm
              form={templateForm}
              setForm={setTemplateForm}
              submitting={templateSubmitting}
              isEdit={page === 'edit-contract-template'}
              onCancel={() => navigatePage('contract-templates')}
              onSubmit={handleSaveContractTemplate}
            />
          </div>
        </>
      )}

      {page === 'new-nfse' && (
        <>
          <AdminPageHeader
            title="Enviar NFS-e"
            subtitle="Solte o PDF da DANFSe. Os dados são lidos automaticamente. A nota também aparecerá no portal do cliente."
          />
          <div className="admin-panel admin-panel--nfse-form" style={{ padding: 20 }}>
            <NfseUploadForm
              form={nfseForm}
              setForm={setNfseForm}
              file={nfseFile}
              setFile={setNfseFile}
              clientOptions={invoiceClientOptions}
              uploading={nfseUploading}
              onCancel={() => navigatePage('nfse')}
              onSubmit={handleUploadNfse}
            />
          </div>
        </>
      )}

      {page === 'issuer' && (
        <>
          <AdminPageHeader
            title="Contratada"
            subtitle="Dados do CCMEI usados em contratos e faturas"
            action={
              <button type="button" className="admin-btn admin-btn--secondary" onClick={() => navigatePage('clients')}>
                Voltar
              </button>
            }
          />
          <div className="admin-panel">
            {issuerLoading ? (
              <p className="admin-muted">Carregando…</p>
            ) : (
              <form className="admin-form" onSubmit={handleSaveIssuer}>
                <div className="admin-form-section">
                  <h3>Qualificação</h3>
                  <div className="admin-form-grid">
                    <div className="admin-field">
                      <label>Nome fantasia</label>
                      <input
                        value={issuerForm.name}
                        onChange={(e) => setIssuerForm({ ...issuerForm, name: e.target.value })}
                      />
                    </div>
                    <div className="admin-field">
                      <label>Nome empresarial</label>
                      <input
                        value={issuerForm.legalName}
                        onChange={(e) => setIssuerForm({ ...issuerForm, legalName: e.target.value })}
                        required
                      />
                    </div>
                    <div className="admin-field">
                      <label>Nome civil</label>
                      <input
                        value={issuerForm.civilName}
                        onChange={(e) => setIssuerForm({ ...issuerForm, civilName: e.target.value })}
                      />
                    </div>
                    <div className="admin-field">
                      <label>CNPJ</label>
                      <input
                        value={issuerForm.cnpj}
                        onChange={(e) => setIssuerForm({ ...issuerForm, cnpj: maskCnpjInput(e.target.value) })}
                        placeholder="00.000.000/0000-00"
                      />
                    </div>
                    <div className="admin-field">
                      <label>CPF do empresário</label>
                      <input
                        value={issuerForm.cpf}
                        onChange={(e) => setIssuerForm({ ...issuerForm, cpf: e.target.value })}
                      />
                    </div>
                    <div className="admin-field">
                      <label>Inscrição estadual / municipal</label>
                      <input
                        value={issuerForm.stateRegistration}
                        onChange={(e) => setIssuerForm({ ...issuerForm, stateRegistration: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                <div className="admin-form-section">
                  <h3>Contato e endereço</h3>
                  <div className="admin-form-grid">
                    <div className="admin-field" style={{ gridColumn: '1 / -1' }}>
                      <label>Endereço completo</label>
                      <input
                        value={issuerForm.address}
                        onChange={(e) => setIssuerForm({ ...issuerForm, address: e.target.value })}
                      />
                    </div>
                    <div className="admin-field">
                      <label>Cidade / UF</label>
                      <input
                        value={issuerForm.cityUf}
                        onChange={(e) => setIssuerForm({ ...issuerForm, cityUf: e.target.value })}
                        placeholder="Belo Horizonte / MG"
                      />
                    </div>
                    <div className="admin-field">
                      <label>E-mail</label>
                      <input
                        type="email"
                        value={issuerForm.email}
                        onChange={(e) => setIssuerForm({ ...issuerForm, email: e.target.value })}
                      />
                    </div>
                    <div className="admin-field">
                      <label>Telefone</label>
                      <input
                        value={issuerForm.phone}
                        onChange={(e) => setIssuerForm({ ...issuerForm, phone: maskPhoneInput(e.target.value) })}
                      />
                    </div>
                    <div className="admin-field">
                      <label>Site</label>
                      <input
                        value={issuerForm.site}
                        onChange={(e) => setIssuerForm({ ...issuerForm, site: e.target.value })}
                        placeholder="henriquerotsen.com.br"
                      />
                    </div>
                  </div>
                </div>

                <div className="admin-form-section">
                  <h3>Dados bancários (faturas)</h3>
                  <div className="admin-form-grid">
                    <div className="admin-field">
                      <label>Banco</label>
                      <input
                        value={issuerForm.bank}
                        onChange={(e) => setIssuerForm({ ...issuerForm, bank: e.target.value })}
                      />
                    </div>
                    <div className="admin-field">
                      <label>Agência</label>
                      <input
                        value={issuerForm.agency}
                        onChange={(e) => setIssuerForm({ ...issuerForm, agency: e.target.value })}
                      />
                    </div>
                    <div className="admin-field">
                      <label>Conta</label>
                      <input
                        value={issuerForm.account}
                        onChange={(e) => setIssuerForm({ ...issuerForm, account: e.target.value })}
                      />
                    </div>
                    <div className="admin-field">
                      <label>Chave Pix</label>
                      <input
                        value={issuerForm.pixKey}
                        onChange={(e) => setIssuerForm({ ...issuerForm, pixKey: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                <div className="admin-form-actions">
                  <button type="submit" className="admin-btn" disabled={issuerSubmitting}>
                    {issuerSubmitting ? 'Salvando…' : 'Salvar contratada'}
                  </button>
                  <button type="button" className="admin-btn admin-btn--secondary" onClick={() => navigatePage('clients')}>
                    Cancelar
                  </button>
                </div>
              </form>
            )}
          </div>
        </>
      )}

      {page === 'new-client' && (
        <>
          <AdminPageHeader
            title="Novo cliente"
            subtitle="Preencha o CNPJ para buscar os dados automaticamente"
          />
          <div className="admin-panel">
            <form className="admin-form" onSubmit={handleCreateClient}>
              <div className="admin-form-section">
                <h3>Dados da empresa</h3>
                <div className="admin-form-grid">
                  <div className="admin-field">
                    <label>CNPJ</label>
                    <input
                      value={clientForm.cnpj}
                      onChange={(e) => setClientForm({ ...clientForm, cnpj: maskCnpjInput(e.target.value) })}
                      onBlur={(e) => handleCnpjLookup(e.target.value)}
                      placeholder="00.000.000/0000-00"
                      required
                    />
                    {cnpjLoading && <small style={{ color: '#6b6b6b' }}>Consultando Receita Federal...</small>}
                  </div>
                  <div className="admin-field">
                    <label>Razão social</label>
                    <input
                      value={clientForm.legalName}
                      onChange={(e) => setClientForm({ ...clientForm, legalName: e.target.value })}
                      required
                    />
                  </div>
                  <div className="admin-field">
                    <label>Nome fantasia / contato</label>
                    <input
                      value={clientForm.contactName}
                      onChange={(e) => setClientForm({ ...clientForm, contactName: e.target.value })}
                    />
                  </div>
                  <div className="admin-field">
                    <label>E-mail de faturamento</label>
                    <input
                      type="email"
                      value={clientForm.billingEmail}
                      onChange={(e) => setClientForm({ ...clientForm, billingEmail: e.target.value })}
                      required
                    />
                  </div>
                  <div className="admin-field">
                    <label>Telefone</label>
                    <input
                      value={clientForm.contactPhone}
                      onChange={(e) => setClientForm({ ...clientForm, contactPhone: maskPhoneInput(e.target.value) })}
                      placeholder="(31) 99999-9999"
                    />
                  </div>
                </div>
              </div>

              <div className="admin-form-section">
                <h3>Endereço</h3>
                <div className="admin-form-grid admin-form-grid--3">
                  <div className="admin-field">
                    <label>CEP</label>
                    <input
                      value={clientForm.addressZip}
                      onChange={(e) => setClientForm({ ...clientForm, addressZip: maskCepInput(e.target.value) })}
                      onBlur={(e) => handleCepLookup(e.target.value)}
                      placeholder="00000-000"
                    />
                  </div>
                  <div className="admin-field" style={{ gridColumn: 'span 2' }}>
                    <label>Logradouro</label>
                    <input
                      value={clientForm.addressStreet}
                      onChange={(e) => setClientForm({ ...clientForm, addressStreet: e.target.value })}
                    />
                  </div>
                  <div className="admin-field">
                    <label>Número</label>
                    <input
                      value={clientForm.addressNumber}
                      onChange={(e) => setClientForm({ ...clientForm, addressNumber: e.target.value })}
                    />
                  </div>
                  <div className="admin-field">
                    <label>Complemento</label>
                    <input
                      value={clientForm.addressComplement}
                      onChange={(e) => setClientForm({ ...clientForm, addressComplement: e.target.value })}
                    />
                  </div>
                  <div className="admin-field">
                    <label>Bairro</label>
                    <input
                      value={clientForm.addressNeighborhood}
                      onChange={(e) => setClientForm({ ...clientForm, addressNeighborhood: e.target.value })}
                    />
                  </div>
                  <div className="admin-field">
                    <label>Cidade</label>
                    <input
                      value={clientForm.addressCity}
                      onChange={(e) => setClientForm({ ...clientForm, addressCity: e.target.value })}
                    />
                  </div>
                  <div className="admin-field">
                    <label>UF</label>
                    <select
                      value={clientForm.addressState}
                      onChange={(e) => setClientForm({ ...clientForm, addressState: e.target.value })}
                    >
                      <option value="">—</option>
                      {UF_LIST.map((uf) => (
                        <option key={uf} value={uf}>{uf}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="admin-form-section">
                <div className="admin-field full">
                  <label>Observações</label>
                  <textarea
                    rows={3}
                    value={clientForm.notes}
                    onChange={(e) => setClientForm({ ...clientForm, notes: e.target.value })}
                  />
                </div>
              </div>

              <div className="admin-form-actions">
                <button type="submit" className="admin-btn">Salvar cliente</button>
                <button type="button" className="admin-btn admin-btn--secondary" onClick={() => navigatePage('clients')}>
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </>
      )}

      {page === 'client-detail' && (
        <>
          <AdminPageHeader
            title={activeClient?.legalName || 'Cliente'}
            subtitle={clientDetailLoading ? 'Carregando...' : undefined}
            action={
              <button type="button" className="admin-btn admin-btn--secondary" onClick={() => navigatePage('clients')}>
                Voltar
              </button>
            }
          />
          {clientDetailLoading ? (
            <div className="admin-panel admin-form">Carregando cliente...</div>
          ) : activeClient ? (
            <>
            <ClientJourney
              clientId={activeClient.id}
              onOpen={(ref) => {
                if (ref.contractId) openDraftContract(ref.contractId);
                else if (ref.proposalId) navigatePage('proposals');
                else if (ref.invoiceId) navigatePage('invoices');
              }}
            />
            <div className="admin-panel">
              <div className="admin-client-meta">
                <div>
                  <span className="admin-modal__label">CNPJ</span>
                  <p>{activeClient.cnpjFormatted || activeClient.cnpjMasked}</p>
                </div>
                <div>
                  <span className="admin-modal__label">Status</span>
                  <p><StatusBadge status={activeClient.status} /></p>
                </div>
                <div>
                  <span className="admin-modal__label">Endereço</span>
                  <p>{formatAddressLine(activeClient) || '—'}</p>
                </div>
              </div>
              <form className="admin-form" onSubmit={handleUpdateClient}>
                <div className="admin-form-section">
                  <h3>Editar dados</h3>
                  <div className="admin-form-grid">
                    <div className="admin-field">
                      <label>CNPJ</label>
                      <input
                        value={clientForm.cnpj}
                        onChange={(e) => setClientForm({ ...clientForm, cnpj: maskCnpjInput(e.target.value) })}
                        onBlur={(e) => handleCnpjLookup(e.target.value)}
                        placeholder={
                          activeClient.cnpjFormatted
                            ? '00.000.000/0000-00'
                            : `Informe o CNPJ completo (termina em ${activeClient.cnpjMasked?.slice(-4) || '????'})`
                        }
                        required
                      />
                    </div>
                    <div className="admin-field">
                      <label>Razão social</label>
                      <input
                        value={clientForm.legalName}
                        onChange={(e) => setClientForm({ ...clientForm, legalName: e.target.value })}
                        required
                      />
                    </div>
                    <div className="admin-field">
                      <label>Nome fantasia / contato</label>
                      <input
                        value={clientForm.contactName}
                        onChange={(e) => setClientForm({ ...clientForm, contactName: e.target.value })}
                      />
                    </div>
                    <div className="admin-field">
                      <label>E-mail de faturamento</label>
                      <input
                        type="email"
                        value={clientForm.billingEmail}
                        onChange={(e) => setClientForm({ ...clientForm, billingEmail: e.target.value })}
                        required
                      />
                    </div>
                    <div className="admin-field">
                      <label>Telefone</label>
                      <input
                        value={clientForm.contactPhone}
                        onChange={(e) => setClientForm({ ...clientForm, contactPhone: maskPhoneInput(e.target.value) })}
                        placeholder="(31) 99999-9999"
                      />
                    </div>
                  </div>
                </div>

                <div className="admin-form-section">
                  <h3>Endereço</h3>
                  <div className="admin-form-grid admin-form-grid--3">
                    <div className="admin-field">
                      <label>CEP</label>
                      <input
                        value={clientForm.addressZip}
                        onChange={(e) => setClientForm({ ...clientForm, addressZip: maskCepInput(e.target.value) })}
                        onBlur={(e) => handleCepLookup(e.target.value)}
                        placeholder="00000-000"
                      />
                    </div>
                    <div className="admin-field" style={{ gridColumn: 'span 2' }}>
                      <label>Logradouro</label>
                      <input
                        value={clientForm.addressStreet}
                        onChange={(e) => setClientForm({ ...clientForm, addressStreet: e.target.value })}
                      />
                    </div>
                    <div className="admin-field">
                      <label>Número</label>
                      <input
                        value={clientForm.addressNumber}
                        onChange={(e) => setClientForm({ ...clientForm, addressNumber: e.target.value })}
                      />
                    </div>
                    <div className="admin-field">
                      <label>Complemento</label>
                      <input
                        value={clientForm.addressComplement}
                        onChange={(e) => setClientForm({ ...clientForm, addressComplement: e.target.value })}
                      />
                    </div>
                    <div className="admin-field">
                      <label>Bairro</label>
                      <input
                        value={clientForm.addressNeighborhood}
                        onChange={(e) => setClientForm({ ...clientForm, addressNeighborhood: e.target.value })}
                      />
                    </div>
                    <div className="admin-field">
                      <label>Cidade</label>
                      <input
                        value={clientForm.addressCity}
                        onChange={(e) => setClientForm({ ...clientForm, addressCity: e.target.value })}
                      />
                    </div>
                    <div className="admin-field">
                      <label>UF</label>
                      <select
                        value={clientForm.addressState}
                        onChange={(e) => setClientForm({ ...clientForm, addressState: e.target.value })}
                      >
                        <option value="">—</option>
                        {UF_LIST.map((uf) => (
                          <option key={uf} value={uf}>{uf}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="admin-form-section">
                  <div className="admin-field full">
                    <label>Observações</label>
                    <textarea
                      rows={3}
                      value={clientForm.notes}
                      onChange={(e) => setClientForm({ ...clientForm, notes: e.target.value })}
                    />
                  </div>
                </div>

                <div className="admin-form-actions">
                  <button type="submit" className="admin-btn">Salvar alterações</button>
                  <button
                    type="button"
                    className="admin-btn admin-btn--danger"
                    onClick={() => setDeleteModalOpen(true)}
                  >
                    Excluir cliente
                  </button>
                </div>
              </form>
            </div>
            </>
          ) : null}
        </>
      )}

      {page === 'new-invoice' && (
        <>
          <AdminPageHeader title="Nova fatura" subtitle="Crie um rascunho e emita quando estiver pronto" />
          <div className="admin-panel">
            <form className="admin-form" onSubmit={handleCreateInvoice}>
              <div className="admin-form-grid">
                <div className="admin-field">
                  <label>Cliente</label>
                  <SearchableSelect
                    id="invoice-client"
                    value={invoiceForm.clientId}
                    onChange={(value) => setInvoiceForm({ ...invoiceForm, clientId: value })}
                    options={invoiceClientOptions}
                    placeholder="Selecione um cliente..."
                    searchPlaceholder="Buscar por nome, CNPJ ou e-mail"
                    required
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="invoice-due">Vencimento</label>
                  <DatePicker
                    id="invoice-due"
                    value={invoiceForm.dueDate}
                    onChange={(value) => setInvoiceForm({ ...invoiceForm, dueDate: value })}
                    min={new Date().toISOString().slice(0, 10)}
                    shortcuts={[
                      { label: '+5 dias', days: 5 },
                      { label: '+10 dias', days: 10 },
                      { label: '+15 dias', days: 15 },
                      { label: '+30 dias', days: 30 },
                    ]}
                    required
                  />
                </div>
                <div className="admin-field full">
                  <label>Pagamento via Pix</label>
                  <PixField
                    value={invoiceForm.paymentLink}
                    onChange={(value) => setInvoiceForm({ ...invoiceForm, paymentLink: value })}
                    totalCents={invoiceItemsTotalCents}
                    hasPixKey={Boolean(issuerForm.pixKey)}
                    onConfigure={() => navigatePage('issuer')}
                  />
                </div>
                <div className="admin-field full">
                  <label>Descrição detalhada (aparece no PDF)</label>
                  <textarea
                    rows={4}
                    value={invoiceForm.notes}
                    onChange={(e) => setInvoiceForm({ ...invoiceForm, notes: e.target.value })}
                    placeholder="Lista de serviços, formulários, etc."
                  />
                </div>
              </div>

              <div className="admin-form-section">
                <div className="admin-invoice-items__heading">
                  <h3>Itens da fatura</h3>
                  <span className="admin-invoice-items__count">
                    {invoiceForm.items.length} {invoiceForm.items.length === 1 ? 'item' : 'itens'}
                  </span>
                </div>

                <div className="admin-invoice-items">
                  {invoiceForm.items.map((item, idx) => (
                    <div key={idx} className="admin-invoice-item">
                      <div className="admin-invoice-item__header">
                        <span className="admin-invoice-item__number">Item {idx + 1}</span>
                        <button
                          type="button"
                          className="admin-invoice-item__remove"
                          onClick={() => removeInvoiceItem(idx)}
                          disabled={invoiceForm.items.length <= 1}
                          title={invoiceForm.items.length <= 1 ? 'É necessário pelo menos um item' : 'Remover item'}
                          aria-label={`Remover item ${idx + 1}`}
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
                            <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
                            <path d="M10 11v6M14 11v6" />
                          </svg>
                          Remover
                        </button>
                      </div>

                      <div className="admin-invoice-item__body">
                        <div className="admin-field admin-invoice-item__description">
                          <label htmlFor={`invoice-item-desc-${idx}`}>Descrição</label>
                          <input
                            id={`invoice-item-desc-${idx}`}
                            value={item.description}
                            onChange={(e) => updateInvoiceItem(idx, 'description', e.target.value)}
                            placeholder="Ex.: Consultoria mensal"
                            required
                          />
                        </div>
                        <div className="admin-field">
                          <label htmlFor={`invoice-item-qty-${idx}`}>Quantidade</label>
                          <input
                            id={`invoice-item-qty-${idx}`}
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={item.quantity}
                            onChange={(e) => updateInvoiceItem(idx, 'quantity', e.target.value)}
                          />
                        </div>
                        <div className="admin-field">
                          <label htmlFor={`invoice-item-price-${idx}`}>Valor unitário (R$)</label>
                          <input
                            id={`invoice-item-price-${idx}`}
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.unitPriceCents}
                            onChange={(e) => updateInvoiceItem(idx, 'unitPriceCents', e.target.value)}
                            placeholder="0,00"
                            required
                          />
                        </div>
                        <div className="admin-invoice-item__subtotal">
                          <span className="admin-invoice-item__subtotal-label">Subtotal</span>
                          <strong>{formatBRL(getInvoiceItemTotalCents(item))}</strong>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="admin-invoice-items__footer">
                  <div className="admin-invoice-items__add">
                    <button
                      type="button"
                      className="admin-btn admin-btn--secondary admin-btn--sm"
                      onClick={() => setInvoiceForm((p) => ({ ...p, items: [...p.items, { ...emptyItem }] }))}
                    >
                      + Adicionar item
                    </button>
                    {serviceCatalog.length > 0 && (
                      <select
                        className="admin-invoice-items__catalog"
                        value=""
                        aria-label="Adicionar serviço do catálogo"
                        onChange={(e) => {
                          const service = serviceCatalog.find((sv) => sv.id === e.target.value);
                          if (!service) return;
                          const added = [];
                          if (service.setupFeeCents) {
                            added.push({
                              description: service.billingType === 'unico' ? service.name : `Implantação · ${service.name}`,
                              quantity: 1,
                              // o formulário guarda o preço do item em reais
                              unitPriceCents: service.setupFeeCents / 100,
                            });
                          }
                          if (service.billingType === 'recorrente' && service.recurringFeeCents) {
                            added.push({
                              description: `${service.name} · ${service.recurringPeriod === 'anual' ? 'anuidade' : service.recurringPeriod === 'trimestral' ? 'trimestre' : service.recurringPeriod === 'semestral' ? 'semestre' : 'mensalidade'}`,
                              quantity: 1,
                              unitPriceCents: service.recurringFeeCents / 100,
                            });
                          }
                          setInvoiceForm((p) => {
                            const kept = p.items.filter((it) => it.description || it.unitPriceCents);
                            return { ...p, items: [...kept, ...added] };
                          });
                        }}
                      >
                        <option value="">+ Do catálogo de serviços…</option>
                        {serviceCatalog.map((sv) => (
                          <option key={sv.id} value={sv.id}>{sv.name}</option>
                        ))}
                      </select>
                    )}
                  </div>
                  <div className="admin-invoice-items__total">
                    <span>Total da fatura</span>
                    <strong>{formatBRL(invoiceItemsTotalCents)}</strong>
                  </div>
                </div>
              </div>

              <div className="admin-form-actions">
                <button type="button" className="admin-btn admin-btn--secondary" onClick={handlePreviewDraft} disabled={previewLoading}>
                  {previewLoading ? 'Gerando prévia...' : 'Ver prévia do PDF'}
                </button>
                <button type="submit" className="admin-btn">Criar rascunho</button>
                <button type="button" className="admin-btn admin-btn--secondary" onClick={() => navigatePage('invoices')}>
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </>
      )}

      {pdfPreview && (
        <InvoicePdfPreviewModal
          title={pdfPreview.title}
          html={pdfPreview.html}
          pdfUrl={pdfPreview.pdfUrl}
          loading={pdfPreview.loading}
          onClose={closePdfPreview}
        />
      )}

      {deleteModalOpen && activeClient && (
        <DeleteClientModal
          client={activeClient}
          onClose={() => setDeleteModalOpen(false)}
          onConfirm={handleDeleteClient}
          loading={deleteLoading}
        />
      )}

      {templateToDelete && (
        <ConfirmDeleteModal
          title="Excluir modelo"
          message={
            <>
              Excluir o modelo <strong>{templateToDelete.name}</strong>? Esta ação não pode ser desfeita.
            </>
          }
          confirmLabel="Excluir modelo"
          loading={templateDeleteLoading}
          onClose={() => !templateDeleteLoading && setTemplateToDelete(null)}
          onConfirm={handleConfirmDeleteTemplate}
        />
      )}

      {resendContract && (
        <ResendContractModal
          contract={resendContract}
          loading={resendingContractId === resendContract.id}
          onClose={() => !resendingContractId && setResendContract(null)}
          onConfirm={handleConfirmResendContract}
        />
      )}
    </AdminShell>
  );
}
