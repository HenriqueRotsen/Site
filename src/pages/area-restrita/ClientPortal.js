import '../../styles/AreaRestrita.css';
import '../../styles/AdminShell.css';
import '../../styles/AdminPages.css';
import { useNavigate } from 'react-router-dom';
import React, { useEffect, useMemo, useState } from 'react';
import {
  billingApi,
  formatBRL,
  formatDate,
  maskCnpjInput,
  maskCnpjDisplay,
  downloadBlob,
  invoicePdfFilename,
  nfsePdfFilename,
  contractPdfFilename,
} from '../../api/billing';
import { PortalAuth, PortalAlert, PortalLoading } from './PortalAuth';
import { OtpInput } from './OtpInput';
import { ClientShell, AdminPageHeader, StatusBadge, StatCard } from './admin/ClientShell';
import { InvoicePdfPreviewModal } from './admin/InvoicePdfPreviewModal';

const CLIENT_CNPJ_STORAGE_KEY = 'billing_client_cnpj_digits';

function getCnpjDigits(value) {
  return String(value || '').replace(/\D/g, '');
}

function isOpenInvoice(status) {
  return status === 'enviada' || status === 'atrasada';
}

/** Código Pix "copia e cola" vira botão de copiar; link de pagamento abre em nova aba. */
function PayButton({ link }) {
  const [copied, setCopied] = useState(false);
  if (/^000201/.test(String(link || '').trim())) {
    return (
      <button
        type="button"
        className="admin-btn admin-btn--sm"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(link);
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
          } catch {
            window.prompt('Copie o código Pix:', link);
          }
        }}
        title="Cole no app do seu banco, na opção Pix copia e cola"
      >
        <i className={copied ? 'fas fa-check' : 'fas fa-copy'} aria-hidden="true" /> {copied ? 'Código copiado' : 'Copiar Pix'}
      </button>
    );
  }
  return (
    <a href={link} target="_blank" rel="noopener noreferrer" className="admin-btn admin-btn--sm">
      Pagar via Pix
    </a>
  );
}

function ContractSignStatus({ contract }) {
  if (contract.signatureStatus === 'assinado') {
    return (
      <span className="sig-pill sig-pill--assinado">
        <i className="fas fa-check" aria-hidden="true" /> Assinado
      </span>
    );
  }
  if (contract.signatureStatus === 'pendente') {
    return (
      <span className="sig-pill sig-pill--pendente">
        <i className="far fa-clock" aria-hidden="true" /> Aguardando sua assinatura
      </span>
    );
  }
  return <StatusBadge status={contract.status} />;
}

export function ClientPortal() {
  const [step, setStep] = useState('loading');
  const [page, setPage] = useState('home');
  const [cnpj, setCnpj] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [emailMasked, setEmailMasked] = useState('');
  const [client, setClient] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [nfseDocuments, setNfseDocuments] = useState([]);
  const [contracts, setContracts] = useState([]);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const navigateTo = useNavigate();

  const handleSignContract = async (contract) => {
    setError('');
    try {
      const { url } = await billingApi.clientContractSignLink(contract.id);
      navigateTo(`/assinar/${url.split('/assinar/')[1]}`);
    } catch (err) {
      setError(err.message);
    }
  };

  const loadSession = async () => {
    try {
      const data = await billingApi.clientMe();
      setClient(data.client);
      const [inv, nfse, contractsData] = await Promise.all([
        billingApi.clientInvoices(),
        billingApi.clientNfse(),
        billingApi.clientContracts().catch(() => ({ contracts: [] })),
      ]);
      setInvoices(inv.invoices);
      setNfseDocuments(nfse.documents || []);
      setContracts(contractsData.contracts || []);
      setStep('portal');
    } catch {
      setStep('cnpj');
    }
  };

  useEffect(() => {
    loadSession();
  }, []);

  const summary = useMemo(() => {
    const open = invoices.filter((inv) => isOpenInvoice(inv.status));
    const paid = invoices.filter((inv) => inv.status === 'paga');
    const openTotal = open.reduce((sum, inv) => sum + inv.totalCents, 0);
    const paidTotal = paid.reduce((sum, inv) => sum + inv.totalCents, 0);
    const nextDue = open
      .map((inv) => inv.dueDate)
      .filter(Boolean)
      .sort()[0];

    return {
      openCount: open.length,
      openTotal,
      paidCount: paid.length,
      paidTotal,
      nextDue,
      totalCount: invoices.length,
    };
  }, [invoices]);

  const handleRequestCode = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    const cnpjDigits = getCnpjDigits(cnpj);
    try {
      const res = await billingApi.clientRequestCode(cnpjDigits);
      sessionStorage.setItem(CLIENT_CNPJ_STORAGE_KEY, cnpjDigits);
      setEmailMasked(res.emailMasked || '');
      setMessage(res.message);
      if (res.devCode) setCode(String(res.devCode));
      setStep('code');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleVerify = async (e, codeOverride) => {
    if (e?.preventDefault) e.preventDefault();
    setError('');
    const cnpjDigits = getCnpjDigits(cnpj) || sessionStorage.getItem(CLIENT_CNPJ_STORAGE_KEY) || '';
    const codeValue = String(codeOverride ?? code).replace(/\D/g, '');
    if (cnpjDigits.length !== 14) {
      setError('CNPJ não encontrado nesta sessão. Volte e informe o CNPJ novamente.');
      return;
    }
    if (!/^\d{6}$/.test(codeValue)) {
      setError('Informe o código de 6 dígitos.');
      return;
    }
    try {
      const data = await billingApi.clientVerifyCode(cnpjDigits, codeValue);
      sessionStorage.removeItem(CLIENT_CNPJ_STORAGE_KEY);
      setClient(data.client);
      const [inv, nfse, contractsData] = await Promise.all([
        billingApi.clientInvoices(),
        billingApi.clientNfse(),
        billingApi.clientContracts().catch(() => ({ contracts: [] })),
      ]);
      setInvoices(inv.invoices);
      setNfseDocuments(nfse.documents || []);
      setContracts(contractsData.contracts || []);
      setStep('portal');
      setPage('home');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleResendCode = async () => {
    setError('');
    setMessage('');
    const cnpjDigits = getCnpjDigits(cnpj) || sessionStorage.getItem(CLIENT_CNPJ_STORAGE_KEY) || '';
    if (cnpjDigits.length !== 14) {
      setError('Informe o CNPJ novamente.');
      setStep('cnpj');
      return;
    }
    try {
      const res = await billingApi.clientRequestCode(cnpjDigits);
      sessionStorage.setItem(CLIENT_CNPJ_STORAGE_KEY, cnpjDigits);
      setCode('');
      setEmailMasked(res.emailMasked || '');
      setMessage(res.message);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleLogout = async () => {
    await billingApi.clientLogout();
    setStep('cnpj');
    setClient(null);
    setInvoices([]);
    setNfseDocuments([]);
    setContracts([]);
    setSelectedInvoice(null);
    setCode('');
    setEmailMasked('');
    setPage('home');
  };

  const handleDownload = async (id, number) => {
    setError('');
    try {
      const blob = await billingApi.downloadClientPdf(id);
      await downloadBlob(blob, invoicePdfFilename(number));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDownloadNfse = async (doc) => {
    setError('');
    try {
      const blob = await billingApi.downloadClientNfsePdf(doc.id);
      await downloadBlob(blob, nfsePdfFilename(doc));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDownloadContract = async (contract) => {
    setError('');
    try {
      const blob = await billingApi.downloadClientContractPdf(contract.id);
      await downloadBlob(blob, contractPdfFilename(contract.number));
    } catch (err) {
      setError(err.message);
    }
  };

  const closePdfPreview = () => {
    setPdfPreview((current) => {
      if (current?.pdfUrl) URL.revokeObjectURL(current.pdfUrl);
      return null;
    });
  };

  const handlePreviewNfse = async (doc) => {
    setError('');
    setPdfPreview({ title: `NFS-e ${doc.number}`, loading: true });
    try {
      const blob = await billingApi.downloadClientNfsePdf(doc.id);
      const pdfUrl = URL.createObjectURL(blob);
      setPdfPreview({ title: `NFS-e ${doc.number}`, pdfUrl, loading: false });
    } catch (err) {
      setPdfPreview(null);
      setError(err.message);
    }
  };

  const handlePreviewContract = async (contract) => {
    setError('');
    setPdfPreview({ title: `Contrato ${contract.number}`, loading: true });
    try {
      const blob = await billingApi.downloadClientContractPdf(contract.id, true);
      const pdfUrl = URL.createObjectURL(blob);
      setPdfPreview({ title: `Contrato ${contract.number}`, pdfUrl, loading: false });
    } catch (err) {
      setPdfPreview(null);
      setError(err.message);
    }
  };

  const handleOpenInvoice = async (invoice) => {
    setDetailLoading(true);
    setError('');
    try {
      const data = await billingApi.clientInvoice(invoice.id);
      setSelectedInvoice(data.invoice);
      setPage('invoices');
    } catch (err) {
      setError(err.message);
    } finally {
      setDetailLoading(false);
    }
  };

  const storedCnpjMasked = maskCnpjDisplay(
    getCnpjDigits(cnpj) || sessionStorage.getItem(CLIENT_CNPJ_STORAGE_KEY) || ''
  );

  if (step === 'loading') {
    return <PortalLoading />;
  }

  if (step === 'cnpj') {
    return (
      <PortalAuth
        tab="cliente"
        title="Portal do cliente"
        subtitle="Informe o CNPJ cadastrado. Enviaremos um código de acesso ao e-mail de faturamento."
      >
        {error && <PortalAlert>{error}</PortalAlert>}
        <form className="pa-form" onSubmit={handleRequestCode}>
          <div className="pa-field">
            <label htmlFor="cnpj">CNPJ</label>
            <input
              id="cnpj"
              value={cnpj}
              onChange={(e) => setCnpj(maskCnpjInput(e.target.value))}
              placeholder="00.000.000/0000-00"
              inputMode="numeric"
              autoComplete="off"
              required
            />
          </div>
          <button type="submit" className="hx-btn hx-btn--solid pa-submit">
            Enviar código
          </button>
        </form>
      </PortalAuth>
    );
  }

  if (step === 'code') {
    return (
      <PortalAuth
        tab="cliente"
        title="Código de acesso"
        subtitle={
          emailMasked ? (
            <>
              CNPJ {storedCnpjMasked}. Enviamos o código para <strong>{emailMasked}</strong>.
            </>
          ) : (
            <>CNPJ {storedCnpjMasked}. Se o CNPJ estiver cadastrado, enviamos o código ao e-mail de faturamento.</>
          )
        }
      >
        {message && <PortalAlert type="success">{message}</PortalAlert>}
        {error && <PortalAlert>{error}</PortalAlert>}
        <form className="pa-form" onSubmit={handleVerify}>
          <div className="pa-field">
            <label htmlFor="client-otp">Código de 6 dígitos</label>
            <OtpInput
              id="client-otp"
              value={code}
              onChange={(next) => {
                setCode(next);
                if (next.length === 6) {
                  handleVerify(null, next);
                }
              }}
              autoFocus
            />
          </div>
          <button type="submit" className="hx-btn hx-btn--solid pa-submit" disabled={code.length !== 6}>
            Entrar
          </button>
          <div className="pa-links">
            <button type="button" className="pa-link" onClick={() => setStep('cnpj')}>
              <i className="fas fa-arrow-left" aria-hidden="true" /> Voltar
            </button>
            <button type="button" className="pa-link" onClick={handleResendCode}>
              Reenviar código
            </button>
          </div>
        </form>
      </PortalAuth>
    );
  }

  return (
    <ClientShell
      clientName={client.name}
      clientCnpjMasked={client.cnpjMasked}
      clientEmail={client.email}
      activePage={page}
      onNavigate={setPage}
      onLogout={handleLogout}
    >
      {error && <div className="admin-alert admin-alert--error">{error}</div>}

      {page === 'home' && (
        <>
          <AdminPageHeader
            title="Visão geral"
            subtitle="Resumo da sua conta e faturamento"
          />
          <div className="admin-stats">
            <StatCard
              icon="pending"
              label="Em aberto"
              value={formatBRL(summary.openTotal)}
              hint={summary.openCount === 1 ? '1 fatura pendente' : `${summary.openCount} faturas pendentes`}
              tone="soft"
            />
            <StatCard
              icon="revenue"
              label="Pagas"
              value={formatBRL(summary.paidTotal)}
              hint={summary.paidCount === 1 ? '1 fatura quitada' : `${summary.paidCount} faturas quitadas`}
            />
            <StatCard
              icon="overdue"
              label="Próximo vencimento"
              value={summary.nextDue ? formatDate(summary.nextDue) : '—'}
              hint={summary.openCount ? 'Fatura mais próxima do vencimento' : 'Nenhuma fatura em aberto'}
              tone={summary.openCount ? 'default' : 'soft'}
            />
            <StatCard
              icon="clients"
              label="Total de faturas"
              value={summary.totalCount}
              hint="Histórico disponível no portal"
              tone="soft"
            />
          </div>

          {nfseDocuments.length > 0 && (
            <div className="admin-panel" style={{ marginBottom: 24 }}>
              <div className="admin-panel__header">
                <div>
                  <h2>NFS-e recentes</h2>
                  <p>{nfseDocuments.length} nota{nfseDocuments.length === 1 ? '' : 's'} fiscal{nfseDocuments.length === 1 ? '' : 'is'} de serviço</p>
                </div>
                <button type="button" className="admin-btn admin-btn--secondary admin-btn--sm" onClick={() => setPage('nfse')}>
                  Ver todas
                </button>
              </div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Número</th>
                      <th>Competência</th>
                      <th>Valor</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {nfseDocuments.slice(0, 3).map((doc) => (
                      <tr key={doc.id}>
                        <td>{doc.number}</td>
                        <td>{formatDate(doc.competenceDate)}</td>
                        <td>{formatBRL(doc.amountCents)}</td>
                        <td>
                          {doc.hasPdf && (
                            <div className="admin-table__actions">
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
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {contracts.length > 0 && (
            <div className="admin-panel" style={{ marginBottom: 24 }}>
              <div className="admin-panel__header">
                <div>
                  <h2>Contratos</h2>
                  <p>{contracts.length} documento{contracts.length === 1 ? '' : 's'} disponível{contracts.length === 1 ? '' : 'eis'}</p>
                </div>
                <button type="button" className="admin-btn admin-btn--secondary admin-btn--sm" onClick={() => setPage('contracts')}>
                  Ver todos
                </button>
              </div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Número</th>
                      <th>Data</th>
                      <th>Status</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {contracts.slice(0, 3).map((contract) => (
                      <tr key={contract.id}>
                        <td>{contract.number}</td>
                        <td>{formatDate(contract.contractDate)}</td>
                        <td><ContractSignStatus contract={contract} /></td>
                        <td>
                          {contract.hasPdf && (
                            <div className="admin-table__actions">
                              {contract.signatureStatus === 'pendente' && (
                                <button type="button" className="admin-btn admin-btn--sm" onClick={() => handleSignContract(contract)}>
                                  Assinar
                                </button>
                              )}
                              <button
                                type="button"
                                className="admin-btn admin-btn--sm admin-btn--secondary"
                                onClick={() => handlePreviewContract(contract)}
                              >
                                Ver
                              </button>
                              <button
                                type="button"
                                className="admin-btn admin-btn--sm admin-btn--secondary"
                                onClick={() => handleDownloadContract(contract)}
                              >
                                PDF
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="admin-panel">
            <div className="admin-panel__header">
              <h2>Dados da conta</h2>
            </div>
            <div className="admin-panel__body">
              <dl className="admin-detail-grid admin-detail-grid--account">
                <div className="admin-detail-grid__item admin-detail-grid__item--wide">
                  <dt>Razão social</dt>
                  <dd className="admin-detail-grid__value--emphasis">{client.name}</dd>
                </div>
                <div>
                  <dt>CNPJ</dt>
                  <dd>{client.cnpjMasked}</dd>
                </div>
                <div>
                  <dt>E-mail de faturamento</dt>
                  <dd>{client.email}</dd>
                </div>
                {client.contactName && (
                  <div>
                    <dt>Contato</dt>
                    <dd>{client.contactName}</dd>
                  </div>
                )}
              </dl>
            </div>
          </div>

          {invoices.length > 0 && (
            <div className="admin-panel">
              <div className="admin-panel__header">
                <div>
                  <h2>Últimas faturas</h2>
                  <p>Clique em uma fatura para ver os detalhes</p>
                </div>
                <button type="button" className="admin-btn admin-btn--secondary admin-btn--sm" onClick={() => setPage('invoices')}>
                  Ver todas
                </button>
              </div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Número</th>
                      <th>Emissão</th>
                      <th>Vencimento</th>
                      <th>Valor</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.slice(0, 5).map((inv) => (
                      <tr key={inv.id} className="admin-table__row-link" onClick={() => handleOpenInvoice(inv)}>
                        <td>{inv.number}</td>
                        <td>{formatDate(inv.issueDate)}</td>
                        <td>{formatDate(inv.dueDate)}</td>
                        <td>{formatBRL(inv.totalCents)}</td>
                        <td><StatusBadge status={inv.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {page === 'invoices' && (
        <>
          <AdminPageHeader
            title="Minhas faturas"
            subtitle={`${invoices.length} fatura${invoices.length === 1 ? '' : 's'} no histórico`}
          />

          {selectedInvoice && (
            <div className="admin-panel" style={{ marginBottom: 24 }}>
              <div className="admin-panel__header">
                <div>
                  <h2>{selectedInvoice.number}</h2>
                  <p>
                    Emitida em {formatDate(selectedInvoice.issueDate)} · Vencimento {formatDate(selectedInvoice.dueDate)}
                  </p>
                </div>
                <button type="button" className="admin-btn admin-btn--secondary admin-btn--sm" onClick={() => setSelectedInvoice(null)}>
                  Fechar
                </button>
              </div>
              <div className="admin-panel__body">
              <dl className="admin-detail-grid" style={{ marginBottom: 20 }}>
                <div>
                  <dt>Status</dt>
                  <dd><StatusBadge status={selectedInvoice.status} /></dd>
                </div>
                <div>
                  <dt>Valor total</dt>
                  <dd>{formatBRL(selectedInvoice.totalCents)}</dd>
                </div>
                {selectedInvoice.sentAt && (
                  <div>
                    <dt>Enviada em</dt>
                    <dd>{formatDate(selectedInvoice.sentAt.slice(0, 10))}</dd>
                  </div>
                )}
                {selectedInvoice.paidAt && (
                  <div>
                    <dt>Paga em</dt>
                    <dd>{formatDate(selectedInvoice.paidAt.slice(0, 10))}</dd>
                  </div>
                )}
              </dl>
              {selectedInvoice.items?.length > 0 && (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Descrição</th>
                        <th>Qtd.</th>
                        <th>Valor unit.</th>
                        <th>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedInvoice.items.map((item, index) => (
                        <tr key={`${item.description}-${index}`}>
                          <td>{item.description}</td>
                          <td>{item.quantity}</td>
                          <td>{formatBRL(item.unitPriceCents)}</td>
                          <td>{formatBRL(item.lineTotalCents)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {selectedInvoice.notes && (
                <div style={{ marginTop: 16 }}>
                  <p className="admin-stat-card__label">Observações</p>
                  <p style={{ whiteSpace: 'pre-wrap', margin: '8px 0 0' }}>{selectedInvoice.notes}</p>
                </div>
              )}
              <div className="admin-table__actions" style={{ marginTop: 20 }}>
                {selectedInvoice.hasPdf && (isOpenInvoice(selectedInvoice.status) || selectedInvoice.status === 'paga') && (
                  <button
                    type="button"
                    className="admin-btn admin-btn--sm admin-btn--secondary"
                    onClick={() => handleDownload(selectedInvoice.id, selectedInvoice.number)}
                  >
                    Baixar PDF
                  </button>
                )}
                {selectedInvoice.paymentLink && isOpenInvoice(selectedInvoice.status) && (
                  <PayButton link={selectedInvoice.paymentLink} />
                )}
              </div>
              </div>
            </div>
          )}

          {detailLoading && <p className="admin-loading-inline">Carregando detalhes...</p>}

          <div className="admin-panel">
            {invoices.length === 0 ? (
              <div className="admin-panel__body">
                <p className="area-lead">Nenhuma fatura disponível no momento.</p>
              </div>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Número</th>
                      <th>Emissão</th>
                      <th>Vencimento</th>
                      <th>Valor</th>
                      <th>Status</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.map((inv) => (
                      <tr key={inv.id}>
                        <td>{inv.number}</td>
                        <td>{formatDate(inv.issueDate)}</td>
                        <td>{formatDate(inv.dueDate)}</td>
                        <td>{formatBRL(inv.totalCents)}</td>
                        <td><StatusBadge status={inv.status} /></td>
                        <td>
                          <div className="admin-table__actions">
                            <button
                              type="button"
                              className="admin-btn admin-btn--sm admin-btn--secondary"
                              onClick={() => handleOpenInvoice(inv)}
                            >
                              Detalhes
                            </button>
                            {inv.hasPdf && (inv.status === 'paga' || isOpenInvoice(inv.status)) && (
                              <button
                                type="button"
                                className="admin-btn admin-btn--sm admin-btn--secondary"
                                onClick={() => handleDownload(inv.id, inv.number)}
                              >
                                PDF
                              </button>
                            )}
                            {inv.paymentLink && isOpenInvoice(inv.status) && (
                              <PayButton link={inv.paymentLink} />
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {page === 'nfse' && (
        <>
          <AdminPageHeader
            title="NFS-e"
            subtitle={`${nfseDocuments.length} nota${nfseDocuments.length === 1 ? '' : 's'} fiscal${nfseDocuments.length === 1 ? '' : 'is'} de serviço`}
          />
          <div className="admin-panel">
            {nfseDocuments.length === 0 ? (
              <div className="admin-panel__body">
                <p className="area-lead">Nenhuma NFS-e disponível no momento.</p>
              </div>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Número</th>
                      <th>Competência</th>
                      <th>Valor</th>
                      <th>Serviço</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {nfseDocuments.map((doc) => (
                      <tr key={doc.id}>
                        <td>{doc.number}</td>
                        <td>{formatDate(doc.competenceDate)}</td>
                        <td>{formatBRL(doc.amountCents)}</td>
                        <td>{doc.serviceCode || doc.serviceDescription || '—'}</td>
                        <td>
                          <div className="admin-table__actions">
                            {doc.hasPdf && (
                              <>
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
                                  Baixar PDF
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {page === 'contracts' && (
        <>
          <AdminPageHeader
            title="Contratos"
            subtitle={`${contracts.length} documento${contracts.length === 1 ? '' : 's'}`}
          />
          <div className="admin-panel">
            {contracts.length === 0 ? (
              <div className="admin-panel__body">
                <p className="area-lead">Nenhum contrato disponível no momento.</p>
              </div>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Número</th>
                      <th>Data</th>
                      <th>Status</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {contracts.map((contract) => (
                      <tr key={contract.id}>
                        <td>
                          {contract.number}
                          {contract.isRectified ? (
                            <span style={{ display: 'block', fontSize: 12, color: '#6b6b6b' }}>
                              retificado{contract.revision ? ` · rev. ${contract.revision}` : ''}
                            </span>
                          ) : null}
                        </td>
                        <td>{formatDate(contract.contractDate)}</td>
                        <td><ContractSignStatus contract={contract} /></td>
                        <td>
                          <div className="admin-table__actions">
                            {contract.signatureStatus === 'pendente' && (
                              <button type="button" className="admin-btn admin-btn--sm" onClick={() => handleSignContract(contract)}>
                                Assinar agora
                              </button>
                            )}
                            {contract.hasPdf && (
                              <>
                                <button
                                  type="button"
                                  className="admin-btn admin-btn--sm admin-btn--secondary"
                                  onClick={() => handlePreviewContract(contract)}
                                >
                                  Ver
                                </button>
                                <button
                                  type="button"
                                  className="admin-btn admin-btn--sm admin-btn--secondary"
                                  onClick={() => handleDownloadContract(contract)}
                                >
                                  Baixar PDF
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {pdfPreview && (
        <InvoicePdfPreviewModal
          title={pdfPreview.title}
          pdfUrl={pdfPreview.pdfUrl}
          loading={pdfPreview.loading}
          onClose={closePdfPreview}
        />
      )}
    </ClientShell>
  );
}
