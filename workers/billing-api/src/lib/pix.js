// Pix "copia e cola" (BR Code / EMV, padrão do Banco Central) gerado a partir da chave Pix.
// Usado para que cada fatura já saia com QR e código com o valor certo, sem colar link manualmente.

function field(id, value) {
  const v = String(value);
  return `${id}${String(v.length).padStart(2, '0')}${v}`;
}

export function crc16(payload) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i += 1) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b += 1) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function ascii(value, max) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase()
    .slice(0, max);
}

/** Normaliza a chave: e-mail, CPF/CNPJ (só dígitos), telefone (+55...) ou aleatória. */
export function normalizePixKey(raw) {
  const key = String(raw || '').trim();
  if (!key) return '';
  if (key.includes('@')) return key.toLowerCase();
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key)) return key.toLowerCase();
  const digits = key.replace(/\D/g, '');
  if (key.startsWith('+')) return `+${digits}`;
  if (/^\(?\d{2}\)?\s?9?\d{4}-?\d{4}$/.test(key) && !/^\d{11}$/.test(key)) return `+55${digits}`;
  if (digits.length === 11 || digits.length === 14) return digits;
  return key;
}

/** Gera o código Pix (estático, com valor) pronto para "copia e cola" e QR. */
export function buildPixPayload({ key, name, city, amountCents, txid, description }) {
  const pixKey = normalizePixKey(key);
  if (!pixKey) return null;
  const merchant = field('00', 'br.gov.bcb.pix') + field('01', pixKey) + (description ? field('02', ascii(description, 40)) : '');
  const amount = amountCents ? (Number(amountCents) / 100).toFixed(2) : null;
  const ref = String(txid || '***').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***';
  const payload =
    field('00', '01') +
    field('26', merchant) +
    field('52', '0000') +
    field('53', '986') +
    (amount ? field('54', amount) : '') +
    field('58', 'BR') +
    field('59', ascii(name, 25) || 'RECEBEDOR') +
    field('60', ascii(city, 15) || 'BRASIL') +
    field('62', field('05', ref)) +
    '6304';
  return payload + crc16(payload);
}

/** Confere se um código Pix colado é válido (estrutura + CRC) e extrai chave e valor. */
export function parsePixPayload(code) {
  const text = String(code || '').trim();
  if (!/^000201/.test(text) || text.length < 50) return { valid: false };
  const body = text.slice(0, -4);
  const crc = text.slice(-4).toUpperCase();
  if (!body.endsWith('6304') || crc16(body) !== crc) return { valid: false };
  const out = { valid: true };
  let i = 0;
  while (i < body.length - 4) {
    const id = body.slice(i, i + 2);
    const len = parseInt(body.slice(i + 2, i + 4), 10);
    const value = body.slice(i + 4, i + 4 + len);
    if (id === '54') out.amountCents = Math.round(parseFloat(value) * 100);
    if (id === '59') out.name = value;
    if (id === '26') {
      const keyMatch = value.match(/01(\d{2})/);
      if (keyMatch) out.key = value.substr(value.indexOf(keyMatch[0]) + 4, parseInt(keyMatch[1], 10));
    }
    i += 4 + (Number.isFinite(len) ? len : body.length);
  }
  return out;
}

/** "Belo Horizonte / MG" -> "Belo Horizonte" */
export function cityFromCityUf(cityUf) {
  return String(cityUf || '').split('/')[0].split('-')[0].trim();
}
