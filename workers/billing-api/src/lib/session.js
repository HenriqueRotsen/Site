import { randomToken, sha256Hex, uuid, nowIso, addHours, isExpired } from './crypto.js';

const COOKIE_NAME = 'billing_session';

/** Sessão padrão: 30 dias, renovada a cada uso (deslizante). */
export const DEFAULT_SESSION_HOURS = 24 * 30;
/** Renova no máximo uma vez a cada 24 h, para não escrever no banco a cada requisição. */
const RENEW_AFTER_HOURS = 24;

export function sessionHours(env) {
  const hours = parseInt(env.SESSION_HOURS || '', 10);
  return Number.isFinite(hours) && hours > 0 ? hours : DEFAULT_SESSION_HOURS;
}

export function sessionCookieOptions(env) {
  return { secure: env.DEV_BOOTSTRAP_ADMIN !== 'true' };
}

function cookieFlags(maxAgeSeconds, { secure = true } = {}) {
  const parts = [`Path=/`, `HttpOnly`, `SameSite=Strict`, `Max-Age=${maxAgeSeconds}`];
  if (secure) parts.splice(2, 0, 'Secure');
  return parts.join('; ');
}

export function sessionCookie(token, maxAgeSeconds, options = {}) {
  return `${COOKIE_NAME}=${token}; ${cookieFlags(maxAgeSeconds, options)}`;
}

export function clearSessionCookie(options = {}) {
  return `${COOKIE_NAME}=; ${cookieFlags(0, options)}`;
}

export function parseSessionCookie(request) {
  const cookie = request.headers.get('Cookie') || '';
  const match = cookie.match(new RegExp(`${COOKIE_NAME}=([^;]+)`));
  return match ? match[1] : null;
}

export async function createSession(db, { role, adminId, clientId, hours }) {
  const token = randomToken(32);
  const tokenHash = await sha256Hex(token);
  const id = uuid();
  const expiresAt = addHours(nowIso(), hours);
  await db
    .prepare(
      `INSERT INTO sessions (id, token_hash, role, admin_id, client_id, expires_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .bind(id, tokenHash, role, adminId || null, clientId || null, expiresAt)
    .run();
  return { token, expiresAt, sessionId: id };
}

export async function getSession(db, request) {
  const token = parseSessionCookie(request);
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const row = await db
    .prepare(
      `SELECT id, role, admin_id, client_id, expires_at FROM sessions WHERE token_hash = ?`
    )
    .bind(tokenHash)
    .first();
  if (!row || isExpired(row.expires_at)) {
    if (row) {
      await db.prepare('DELETE FROM sessions WHERE id = ?').bind(row.id).run();
    }
    return null;
  }
  return { ...row, token };
}

export async function destroySession(db, request) {
  const token = parseSessionCookie(request);
  if (!token) return;
  const tokenHash = await sha256Hex(token);
  await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
}

export async function requireAdmin(db, request) {
  const session = await getSession(db, request);
  if (!session || session.role !== 'admin') return null;
  return session;
}

export async function requireClient(db, request) {
  const session = await getSession(db, request);
  if (!session || session.role !== 'client') return null;
  return session;
}

export async function cleanupExpiredSessions(db) {
  await db.prepare(`DELETE FROM sessions WHERE expires_at < ?`).bind(nowIso()).run();
  await db.prepare(`DELETE FROM client_otp WHERE expires_at < ?`).bind(nowIso()).run();
  await db.prepare(`DELETE FROM admin_otp WHERE expires_at < ?`).bind(nowIso()).run();
}

/**
 * Sessão deslizante: se a sessão do cookie é válida e foi renovada há mais de 24 h,
 * estende a validade por mais `hours` e devolve o Set-Cookie atualizado.
 * Retorna null quando não há nada a renovar.
 */
export async function renewSessionIfNeeded(db, request, env) {
  const token = parseSessionCookie(request);
  if (!token) return null;
  const hours = sessionHours(env);
  const tokenHash = await sha256Hex(token);
  const row = await db
    .prepare('SELECT id, expires_at FROM sessions WHERE token_hash = ?')
    .bind(tokenHash)
    .first();
  if (!row || isExpired(row.expires_at)) return null;

  const remainingMs = new Date(row.expires_at).getTime() - Date.now();
  if (remainingMs > (hours - RENEW_AFTER_HOURS) * 3600000) return null;

  const expiresAt = addHours(nowIso(), hours);
  await db.prepare('UPDATE sessions SET expires_at = ? WHERE id = ?').bind(expiresAt, row.id).run();
  return sessionCookie(token, hours * 3600, sessionCookieOptions(env));
}
