// Números de documento não sequenciais: não revelam quantas propostas, contratos ou
// faturas já foram emitidos. Formato: PREFIXO-XXXX-XXXX (base32 Crockford, sem I/L/O/U).
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

function randomBlock(length) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  // 256 é múltiplo de 32: o módulo não introduz viés.
  return Array.from(bytes, (b) => ALPHABET[b % 32]).join('');
}

export function randomDocCode(prefix) {
  return `${prefix}-${randomBlock(4)}-${randomBlock(4)}`;
}

const TABLES = { proposals: 'proposals', contracts: 'contracts', invoices: 'invoices' };

/** Gera um número único na tabela (40 bits aleatórios; colisão é rara, mas conferimos). */
export async function uniqueDocNumber(db, table, prefix) {
  const name = TABLES[table];
  if (!name) throw new Error('Tabela inválida para número de documento.');
  for (let i = 0; i < 8; i += 1) {
    const candidate = randomDocCode(prefix);
    const exists = await db.prepare(`SELECT 1 FROM ${name} WHERE number = ?`).bind(candidate).first();
    if (!exists) return candidate;
  }
  throw new Error('Não foi possível gerar um número de documento.');
}
