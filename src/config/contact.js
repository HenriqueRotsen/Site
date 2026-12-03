// Canais de contato usados no site.
export const WHATSAPP_NUMBER = '5531984546161';
export const WHATSAPP_DISPLAY = '+55 31 98454-6161';
export const CONTACT_EMAIL = 'contato@henriquerotsen.com.br';

export function whatsappLink(message) {
  const text = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${WHATSAPP_NUMBER}${text}`;
}
