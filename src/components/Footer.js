import React from 'react';
import { Link } from 'react-router-dom';
import { getYear } from 'date-fns';
import '../styles/Footer.css';
import LogoHr from './images/hr-branca.png';
import { useTranslation } from 'react-i18next';
import { openCookiePreferences } from '../lib/consent';

function Footer() {
  const anoAtual = getYear(new Date());
  const { t } = useTranslation();

  return (
    <footer className='site-footer'>
      <div className='site-footer__inner'>
        <div className='site-footer__brand'>
          <img src={LogoHr} alt='Henrique Rotsen' className='site-footer__logo' />
          <p className='site-footer__tagline'>{t('footer.tagline')}</p>
        </div>

        <nav className='site-footer__nav' aria-label='Rodapé'>
          <Link to='/'>Home</Link>
          <Link to='/projetos'>{t('header.projetos')}</Link>
          <Link to='/sobre'>{t('header.sobre')}</Link>
          <Link to='/contato'>{t('header.contato')}</Link>
        </nav>

        <div className='site-footer__social'>
          <a href='https://www.linkedin.com/in/henrique-rotsen-santos-ferreira/' target='_blank' rel='noopener noreferrer' aria-label='LinkedIn'>
            <i className='fab fa-linkedin-in' />
          </a>
          <a href='https://github.com/HenriqueRotsen' target='_blank' rel='noopener noreferrer' aria-label='GitHub'>
            <i className='fab fa-github' />
          </a>
        </div>
      </div>
      <div className='site-footer__bottom'>
        <span>Henrique Rotsen · {t('footer.texto1')} © {anoAtual}</span>
        <nav className='site-footer__legal' aria-label={t('legal.documentos')}>
          <Link to='/termos'>{t('footer.termos')}</Link>
          <Link to='/privacidade'>{t('footer.privacidade')}</Link>
          <Link to='/cookies'>{t('footer.cookies')}</Link>
          <button type='button' onClick={openCookiePreferences}>
            {t('footer.preferenciasCookies')}
          </button>
        </nav>
      </div>
    </footer>
  );
}

export default Footer;
