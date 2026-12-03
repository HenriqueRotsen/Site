import React from 'react';
import { useTranslation } from 'react-i18next';
import { whatsappLink } from '../config/contact';
import '../styles/WhatsAppButton.css';

/** Botão flutuante do WhatsApp (canto inferior direito). */
export default function WhatsAppButton() {
  const { t } = useTranslation();

  return (
    <a
      href={whatsappLink(t('whatsapp.mensagem'))}
      className="wa-float"
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t('whatsapp.rotulo')}
    >
      <span className="wa-float__label">{t('whatsapp.rotulo')}</span>
      <span className="wa-float__icon" aria-hidden="true">
        <i className="fab fa-whatsapp" />
      </span>
    </a>
  );
}
