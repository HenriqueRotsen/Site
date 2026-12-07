/**
 * Nome do arquivo da fatura: só o código do documento, sem nome de cliente nem valores.
 * Ex.: FT-7K4Q-M2XD → Fatura-7K4Q-M2XD.pdf; faturas antigas NF-2026-0004 → Fatura-2026-0004.pdf.
 */
export function invoicePdfFilename(number) {
  const value = String(number || '').trim();
  if (!value || value === 'PRÉVIA') return 'Fatura-previa.pdf';
  const code = value.replace(/^(FT|NF|INV)-/i, '').replace(/[^\w.-]+/g, '_');
  return `Fatura-${code || 'previa'}.pdf`;
}
