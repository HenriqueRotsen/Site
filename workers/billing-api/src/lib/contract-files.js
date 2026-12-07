/** Arquivo do contrato: só o código. CT-9F3B-QW6H → Contrato-9F3B-QW6H.pdf; 1/2026 → Contrato-1-2026.pdf */
export function contractPdfFilename(number) {
  const value = String(number || '')
    .trim()
    .replace(/^CT-/i, '')
    .replace(/\//g, '-')
    .replace(/[^\w.\-]+/g, '_');
  return `Contrato-${value || 'previa'}.pdf`;
}
