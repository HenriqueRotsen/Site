import React from 'react';

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatCents(cents) {
  return brl.format((Number(cents) || 0) / 100);
}

export const PERIOD_LABELS = {
  mensal: { label: 'Mensal', suffix: '/mês' },
  trimestral: { label: 'Trimestral', suffix: '/trimestre' },
  semestral: { label: 'Semestral', suffix: '/semestre' },
  anual: { label: 'Anual', suffix: '/ano' },
};

/** "R$ 2.000,00 + R$ 500,00/mês" a partir dos valores de um serviço ou proposta. */
export function describePrice({ billingType, setupFeeCents, recurringFeeCents, recurringPeriod }) {
  const parts = [];
  if (billingType === 'unico' || !recurringFeeCents) {
    if (setupFeeCents) parts.push(formatCents(setupFeeCents));
  } else {
    if (setupFeeCents) parts.push(`${formatCents(setupFeeCents)} de implantação`);
    parts.push(`${formatCents(recurringFeeCents)}${PERIOD_LABELS[recurringPeriod || 'mensal']?.suffix || ''}`);
  }
  return parts.join(' + ') || '—';
}

/** Campo de dinheiro com máscara (digita só números; guarda em centavos). */
export function MoneyInput({ value, onChange, id, placeholder = 'R$ 0,00', ...props }) {
  const display = value ? formatCents(value) : '';
  return (
    <input
      id={id}
      inputMode="numeric"
      value={display}
      placeholder={placeholder}
      onChange={(event) => {
        const digits = event.target.value.replace(/\D/g, '').slice(0, 12);
        onChange(digits ? parseInt(digits, 10) : 0);
      }}
      {...props}
    />
  );
}
