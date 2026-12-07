// Selo pós-quântico do registro de assinaturas.
//
// Algoritmo: ML-DSA-65 (Module-Lattice-Based Digital Signature Algorithm), padronizado pelo
// NIST no FIPS 204 (agosto de 2024), categoria de segurança 3. Implementação: @noble/post-quantum.
//
// O servidor assina a mesma "evidência canônica" do selo HMAC (hash SHA-256 do documento +
// registros das assinaturas). Diferente do HMAC, a verificação usa só a CHAVE PÚBLICA, publicada
// em /public/signing-key; a página de verificação confere o selo com ela.
// A chave privada é derivada da semente SIGNATURE_PQ_SEED (32 bytes em hex, secret do Worker).

import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { sha256Hex } from './crypto.js';

export const PQ_ALGORITHM = 'ML-DSA-65';
export const PQ_STANDARD = 'NIST FIPS 204';
export const PQ_CONTEXT = 'henriquerotsen.com.br/contrato/v1';

const encoder = new TextEncoder();
let cached = null; // { seedHex, keys, keyId, publicKeyB64 }

function hexToBytes(hex) {
  const clean = String(hex || '').trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(clean)) return null;
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i += 1) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function toBase64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(binary);
}

function fromBase64(b64) {
  const binary = atob(String(b64 || ''));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

async function keysFor(env) {
  const seedHex = String(env.SIGNATURE_PQ_SEED || '').trim().toLowerCase();
  if (cached && cached.seedHex === seedHex) return cached;
  cached = null;
  const seed = hexToBytes(seedHex);
  if (!seed) return null;
  const keys = ml_dsa65.keygen(seed);
  const publicKeyB64 = toBase64(keys.publicKey);
  // Identificador curto da chave: 16 primeiros hex do SHA-256 da chave pública.
  const keyId = (await sha256Hex(publicKeyB64)).slice(0, 16);
  cached = { seedHex, keys, keyId, publicKeyB64 };
  return cached;
}

export function pqConfigured(env) {
  return Boolean(hexToBytes(env.SIGNATURE_PQ_SEED));
}

/** Chave pública para verificação independente. */
export async function pqPublicKey(env) {
  const k = await keysFor(env);
  if (!k) return null;
  return {
    algorithm: PQ_ALGORITHM,
    standard: PQ_STANDARD,
    context: PQ_CONTEXT,
    keyId: k.keyId,
    publicKey: k.publicKeyB64,
    encoding: 'base64',
  };
}

/** Registra a chave pública atual (uma vez) para verificar selos antigos após rotação. */
async function registerKey(env, k) {
  if (!env?.DB || k.registered) return;
  try {
    await env.DB.prepare('INSERT OR IGNORE INTO pq_keys (key_id, algorithm, public_key) VALUES (?, ?, ?)')
      .bind(k.keyId, PQ_ALGORITHM, k.publicKeyB64)
      .run();
    k.registered = true;
  } catch (err) {
    console.error('pq key register failed', err?.message);
  }
}

async function publicKeyById(env, keyId) {
  const k = await keysFor(env);
  if (k && k.keyId === keyId) return fromBase64(k.publicKeyB64);
  if (!env?.DB) return null;
  const row = await env.DB.prepare('SELECT public_key FROM pq_keys WHERE key_id = ? AND algorithm = ?')
    .bind(keyId, PQ_ALGORITHM)
    .first();
  if (!row?.public_key) return null;
  // Confere que a chave guardada corresponde ao identificador.
  if ((await sha256Hex(row.public_key)).slice(0, 16) !== keyId) return null;
  return fromBase64(row.public_key);
}

/** Assina a evidência canônica (texto). Devolve o selo para guardar no contrato, ou null sem chave. */
export async function pqSeal(env, canonicalText, at = new Date()) {
  const k = await keysFor(env);
  if (!k) return null;
  await registerKey(env, k);
  const signature = ml_dsa65.sign(encoder.encode(canonicalText), k.keys.secretKey, {
    context: encoder.encode(PQ_CONTEXT),
  });
  return {
    algorithm: PQ_ALGORITHM,
    standard: PQ_STANDARD,
    context: PQ_CONTEXT,
    keyId: k.keyId,
    signature: toBase64(signature),
    evidenceSha256: await sha256Hex(canonicalText),
    sealedAt: at.toISOString(),
  };
}

/** Confere o selo com a chave pública atual. */
export async function pqVerify(env, canonicalText, seal) {
  if (!seal?.signature) return { present: false, valid: false };
  const publicKey = await publicKeyById(env, seal.keyId);
  if (!publicKey) return { present: true, valid: false, reason: 'chave não registrada' };
  try {
    const valid = ml_dsa65.verify(fromBase64(seal.signature), encoder.encode(canonicalText), publicKey, {
      context: encoder.encode(seal.context || PQ_CONTEXT),
    });
    return { present: true, valid, algorithm: seal.algorithm, keyId: seal.keyId, sealedAt: seal.sealedAt };
  } catch {
    return { present: true, valid: false, reason: 'selo inválido' };
  }
}
