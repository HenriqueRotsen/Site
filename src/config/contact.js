// Canais de contato usados no site.
export const WHATSAPP_NUMBER = '5531984546161';
export const WHATSAPP_DISPLAY = '+55 31 98454-6161';
export const CONTACT_EMAIL = 'contato@henriquerotsen.com.br';

export function whatsappLink(message) {
  const text = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${WHATSAPP_NUMBER}${text}`;
}

const IS_LOCAL_URL = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i;

/**
 * URL de API vinda de variável de ambiente. Em produção, um endereço local
 * (ex.: o worker de desenvolvimento do .env.local) é ignorado e vale o padrão.
 */
export function apiUrl(configured, productionDefault) {
  const value = String(configured || '').trim();
  if (process.env.NODE_ENV === 'production' && (!value || IS_LOCAL_URL.test(value))) return productionDefault;
  return value || (process.env.NODE_ENV === 'production' ? productionDefault : '');
}
