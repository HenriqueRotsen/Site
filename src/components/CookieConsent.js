import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { OPEN_PREFERENCES_EVENT, applyConsent, readConsent, saveConsent } from '../lib/consent';
import '../styles/CookieConsent.css';

/** Aviso de cookies: aparece na primeira visita e pelo link "Preferências de cookies" do rodapé. */
export default function CookieConsent() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(false);
  const [analytics, setAnalytics] = useState(false);

  useEffect(() => {
    const current = readConsent();
    applyConsent(current);
    if (!current) setOpen(true);
    else setAnalytics(current.analytics);

    const reopen = () => {
      setAnalytics(Boolean(readConsent()?.analytics));
      setCustom(true);
      setOpen(true);
    };
    window.addEventListener(OPEN_PREFERENCES_EVENT, reopen);
    return () => window.removeEventListener(OPEN_PREFERENCES_EVENT, reopen);
  }, []);

  if (!open) return null;

  const choose = (value) => {
    saveConsent({ analytics: value });
    setOpen(false);
    setCustom(false);
  };

  return (
    <div className="cc" role="dialog" aria-live="polite" aria-label={t('cookies.titulo')}>
      <div className="cc__head">
        <span className="cc__icon" aria-hidden="true">
          <i className="fas fa-cookie-bite" />
        </span>
        <p className="cc__title">{t('cookies.titulo')}</p>
      </div>
      <p className="cc__text">
        {t('cookies.texto')}{' '}
        <Link to="/cookies" onClick={() => setOpen(false)}>
          {t('cookies.politica')}
        </Link>
      </p>

      {custom && (
        <div className="cc__options">
          <label className="cc__option">
            <input type="checkbox" checked disabled />
            <span>
              <strong>{t('cookies.essenciais')}</strong>
              <small>{t('cookies.essenciaisTexto')}</small>
            </span>
          </label>
          <label className="cc__option">
            <input type="checkbox" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} />
            <span>
              <strong>{t('cookies.analise')}</strong>
              <small>{t('cookies.analiseTexto')}</small>
            </span>
          </label>
        </div>
      )}

      <div className="cc__actions">
        {custom ? (
          <button type="button" className="cc__btn cc__btn--ghost" onClick={() => choose(analytics)}>
            {t('cookies.salvar')}
          </button>
        ) : (
          <button type="button" className="cc__btn cc__btn--link" onClick={() => setCustom(true)}>
            {t('cookies.personalizar')}
          </button>
        )}
        <button type="button" className="cc__btn cc__btn--ghost" onClick={() => choose(false)}>
          {t('cookies.soEssenciais')}
        </button>
        <button type="button" className="cc__btn cc__btn--solid" onClick={() => choose(true)}>
          {t('cookies.aceitarTodos')}
        </button>
      </div>
    </div>
  );
}
