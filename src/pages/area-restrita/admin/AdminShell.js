import React from 'react';
import { AppShell } from './AppShell';
import { navIcons } from './navIcons';
import '../../../styles/AdminShell.css';

/** Menu da administração, por seções. `key` = página do AdminPortal. */
export const ADMIN_SECTIONS = [
  {
    label: 'Visão geral',
    items: [{ key: 'dashboard', label: 'Insights', icon: navIcons.dashboard }],
  },
  {
    label: 'Comercial',
    items: [
      { key: 'proposals', label: 'Propostas', icon: navIcons.proposals },
      { key: 'contracts', label: 'Contratos', icon: navIcons.contracts },
      { key: 'contract-templates', label: 'Modelos', icon: navIcons.templates },
    ],
  },
  {
    label: 'Financeiro',
    items: [
      { key: 'invoices', label: 'Faturas', icon: navIcons.invoices },
      { key: 'nfse', label: 'NFS-e', icon: navIcons.nfse },
      { key: 'services', label: 'Serviços e preços', short: 'Serviços', icon: navIcons.services },
    ],
  },
  {
    label: 'Cadastros',
    items: [
      { key: 'clients', label: 'Clientes', icon: navIcons.clients },
      { key: 'issuer', label: 'Meus dados', short: 'Dados', icon: navIcons.issuer },
    ],
  },
  {
    label: 'Segurança',
    items: [{ key: 'verify', label: 'Verificar assinatura', short: 'Verificar', icon: navIcons.verify }],
  },
];

export const ADMIN_CREATE_ACTIONS = [
  { key: 'proposals', label: 'Proposta', hint: 'Enviar a um interessado, sem cadastro', icon: navIcons.proposals },
  { key: 'new-contract', label: 'Contrato', hint: 'Gerar e enviar para assinatura', icon: navIcons.contracts },
  { key: 'new-invoice', label: 'Fatura', hint: 'Cobrança avulsa ou mensal', icon: navIcons.invoices },
  { key: 'new-client', label: 'Cliente', hint: 'Cadastrar empresa', icon: navIcons.clients },
];

export function AdminShell({ userEmail, activePage, onNavigate, onLogout, sections = ADMIN_SECTIONS, createActions = ADMIN_CREATE_ACTIONS, bottomBar, children }) {
  return (
    <AppShell
      ariaLabel="Menu administrativo"
      sections={sections}
      createActions={createActions}
      bottomBar={bottomBar || ['dashboard', 'proposals', 'contracts', 'invoices']}
      activePage={activePage}
      onNavigate={onNavigate}
      onLogout={onLogout}
      account={{ title: userEmail, lines: ['Administrador'] }}
    >
      {children}
    </AppShell>
  );
}

export function AdminPageHeader({ title, subtitle, action }) {
  return (
    <div className="admin-page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatusBadge({ status }) {
  const labels = {
    rascunho: 'Rascunho',
    enviada: 'Enviada',
    enviado: 'Enviado',
    retificado: 'Retificado',
    paga: 'Paga',
    atrasada: 'Atrasada',
    cancelada: 'Cancelada',
    active: 'Ativo',
    inactive: 'Inativo',
  };
  const tone = status === 'enviado' ? 'enviada' : status === 'retificado' ? 'atrasada' : status;
  return (
    <span className={`admin-badge admin-badge--${tone}`}>
      {labels[status] || status}
    </span>
  );
}

const statIcons = {
  revenue: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
    </svg>
  ),
  pending: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </svg>
  ),
  overdue: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <path d="M12 9v4M12 17h.01" />
    </svg>
  ),
  clients: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
};

export function StatCard({ icon, label, value, hint, tone = 'default' }) {
  return (
    <article className={`admin-stat-card admin-stat-card--${tone}`}>
      <div className="admin-stat-card__top">
        <div className="admin-stat-card__icon">{statIcons[icon]}</div>
      </div>
      <p className="admin-stat-card__label">{label}</p>
      <p className="admin-stat-card__value">{value}</p>
      {hint && <p className="admin-stat-card__hint">{hint}</p>}
    </article>
  );
}
