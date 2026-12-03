/**
 * Consentimento de cookies (LGPD).
 * Essenciais (sessão do Portal, idioma, esta escolha) estão sempre ativos.
 * O único opcional é o Google Analytics, carregado só depois do aceite.
 */
export const CONSENT_VERSION = 1;
export const CONSENT_KEY = 'hr-cookie-consent';
export const CONSENT_COOKIE = 'hr_cookie_consent';
export const CONSENT_EVENT = 'hr:cookie-consent';
export const OPEN_PREFERENCES_EVENT = 'hr:cookie-preferences';

const GA_ID = 'G-C3TQPLR8Z6';

export function readConsent() {
  try {
    const value = JSON.parse(localStorage.getItem(CONSENT_KEY) || 'null');
    return value?.v === CONSENT_VERSION ? value : null;
  } catch {
    return null;
  }
}

export function saveConsent({ analytics }) {
  const value = { v: CONSENT_VERSION, analytics: Boolean(analytics), at: new Date().toISOString() };
  try {
    localStorage.setItem(CONSENT_KEY, JSON.stringify(value));
  } catch {
    /* sem armazenamento: a escolha vale só nesta visita */
  }
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${CONSENT_COOKIE}=${value.analytics ? 'todos' : 'essenciais'}; Path=/; Max-Age=${60 * 60 * 24 * 365}; SameSite=Lax${secure}`;
  applyConsent(value);
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: value }));
  return value;
}

export function openCookiePreferences() {
  window.dispatchEvent(new Event(OPEN_PREFERENCES_EVENT));
}

// ---- Google Analytics (somente com consentimento) ----

let gaLoaded = false;

function loadAnalytics() {
  if (gaLoaded || typeof document === 'undefined') return;
  gaLoaded = true;
  window[`ga-disable-${GA_ID}`] = false;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    window.dataLayer.push(arguments);
  };
  window.gtag('js', new Date());
  window.gtag('config', GA_ID, { anonymize_ip: true });
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(script);
}

function removeAnalyticsCookies() {
  const host = window.location.hostname;
  const domains = ['', host, `.${host}`, `.${host.replace(/^www\./, '')}`];
  document.cookie.split(';').forEach((part) => {
    const name = part.split('=')[0].trim();
    if (name === '_ga' || name.startsWith('_ga_') || name === '_gid') {
      domains.forEach((domain) => {
        document.cookie = `${name}=; Path=/; Max-Age=0${domain ? `; Domain=${domain}` : ''}`;
      });
    }
  });
}

/** Aplica a escolha: carrega o GA com aceite; ao retirar, desliga e apaga os cookies dele. */
export function applyConsent(consent = readConsent()) {
  if (consent?.analytics) {
    loadAnalytics();
  } else {
    window[`ga-disable-${GA_ID}`] = true;
    removeAnalyticsCookies();
  }
}
