/**
 * Validação de e-mail em tempo linear (sem regex com backtracking, evita ReDoS).
 * Regras: até 254 caracteres, um único "@", sem espaços, domínio com ponto
 * e sem começar/terminar com ponto.
 */
export function isEmail(value) {
  const email = String(value || '');
  if (!email || email.length > 254 || /\s/.test(email)) return false;
  const at = email.indexOf('@');
  if (at < 1 || at !== email.lastIndexOf('@')) return false;
  const domain = email.slice(at + 1);
  const dot = domain.lastIndexOf('.');
  return dot > 0 && dot < domain.length - 1 && !domain.startsWith('.') && !domain.includes('..');
}
