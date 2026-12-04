import React from 'react';
import { AppShell } from './AppShell';
import { navIcons } from './navIcons';

const CLIENT_SECTIONS = [
  {
    label: 'Minha conta',
    items: [{ key: 'home', label: 'Visão geral', short: 'Início', icon: navIcons.home }],
  },
  {
    label: 'Financeiro',
    items: [
      { key: 'invoices', label: 'Minhas faturas', short: 'Faturas', icon: navIcons.invoices },
      { key: 'nfse', label: 'NFS-e', icon: navIcons.nfse },
    ],
  },
  {
    label: 'Documentos',
    items: [{ key: 'contracts', label: 'Contratos', icon: navIcons.contracts }],
  },
];

export function ClientShell({ clientName, clientCnpjMasked, clientEmail, activePage, onNavigate, onLogout, children }) {
  return (
    <AppShell
      ariaLabel="Menu do cliente"
      sections={CLIENT_SECTIONS}
      bottomBar={['home', 'invoices', 'nfse', 'contracts']}
      activePage={activePage}
      onNavigate={onNavigate}
      onLogout={onLogout}
      account={{ title: clientName, lines: [clientCnpjMasked, clientEmail].filter(Boolean) }}
    >
      {children}
    </AppShell>
  );
}

export { AdminPageHeader, StatusBadge, StatCard } from './AdminShell';
