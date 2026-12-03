import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Reveal from './Reveal';
import { PROJECTS, getScreens } from '../data/projects';
import '../styles/ProjectShowcase.css';

export function pick(value, lang) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  return value[lang] || value.pt;
}

function Arrow({ dir = 'right' }) {
  return (
    <svg viewBox="0 0 28 10" fill="none" aria-hidden="true" className={`ps-arrow ps-arrow--${dir}`}>
      <path d="M0 5h26M22 1l4 4-4 4" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

function Lightbox({ screens, index, lang, projectName, onClose, onMove }) {
  const { t } = useTranslation();
  const screen = screens[index];

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowRight') onMove(1);
      if (event.key === 'ArrowLeft') onMove(-1);
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose, onMove]);

  if (!screen) return null;

  return createPortal(
    <div className="ps-lightbox" role="dialog" aria-modal="true" aria-label={projectName} onClick={onClose}>
      <div className="ps-lightbox__bar" onClick={(e) => e.stopPropagation()}>
        <span className="ps-lightbox__title">
          {projectName} <em>· {pick(screen.title, lang)}</em>
        </span>
        <span className="ps-lightbox__count">
          {String(index + 1).padStart(2, '0')} / {String(screens.length).padStart(2, '0')}
        </span>
        <button type="button" className="ps-lightbox__close" onClick={onClose} aria-label={t('projetos.fechar')}>
          <i className="fas fa-times" aria-hidden="true" />
        </button>
      </div>
      <div className="ps-lightbox__stage" onClick={(e) => e.stopPropagation()}>
        <img
          key={screen.src}
          src={screen.src}
          alt={`${projectName}: ${pick(screen.title, lang)}`}
          className={`ps-lightbox__img${screen.mobile ? ' is-mobile' : ''}`}
        />
      </div>
      {screens.length > 1 && (
        <>
          <button
            type="button"
            className="ps-lightbox__nav ps-lightbox__nav--prev"
            onClick={(e) => { e.stopPropagation(); onMove(-1); }}
            aria-label={t('projetos.anterior')}
          >
            <Arrow dir="left" />
          </button>
          <button
            type="button"
            className="ps-lightbox__nav ps-lightbox__nav--next"
            onClick={(e) => { e.stopPropagation(); onMove(1); }}
            aria-label={t('projetos.proxima')}
          >
            <Arrow />
          </button>
        </>
      )}
    </div>,
    document.body
  );
}

export function useLang() {
  const { i18n } = useTranslation();
  return (i18n.resolvedLanguage || i18n.language || 'pt').startsWith('en') ? 'en' : 'pt';
}

/** Detalhe de um projeto: texto, mockups de navegador/celular, miniaturas e tela cheia. */
export function ProjectDetail({ project, reverse = false, headingLevel = 3 }) {
  const { t } = useTranslation();
  const lang = useLang();
  const screens = useMemo(() => getScreens(project.slug), [project.slug]);
  const [shot, setShot] = useState(0);
  const [lightbox, setLightbox] = useState(null);

  const desktop = screens.filter((s) => !s.mobile);
  const mobile = screens.find((s) => s.mobile);
  const main = desktop[shot] || desktop[0];
  const Heading = `h${headingLevel}`;

  const moveLightbox = useCallback(
    (step) => setLightbox((current) => (current === null ? null : (current + step + screens.length) % screens.length)),
    [screens.length]
  );
  const closeLightbox = useCallback(() => setLightbox(null), []);
  const openLightbox = (screen) => setLightbox(Math.max(0, screens.indexOf(screen)));

  return (
    <div className={`ps-body${reverse ? ' ps-body--reverse' : ''}`} style={{ '--ps-accent': project.accent }}>
      <div className="ps-info">
        <p className="ps-client">{pick(project.client, lang)}</p>
        <Heading className="ps-name">{project.name}</Heading>
        <p className="ps-tagline">{pick(project.tagline, lang)}</p>
        <p className="ps-desc">{pick(project.description, lang)}</p>
        <ul className="ps-features">
          {pick(project.features, lang).map((feature, i) => (
            <li key={feature} style={{ animationDelay: `${180 + i * 70}ms` }}>
              {feature}
            </li>
          ))}
        </ul>
        <ul className="ps-stack" aria-label="Stack">
          {project.stack.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        {screens.length > 0 && (
          <button type="button" className="hx-btn hx-btn--ghost ps-open" onClick={() => openLightbox(main || screens[0])}>
            {t('projetos.verTelas')} <Arrow />
          </button>
        )}
      </div>

      <div className="ps-visual">
        <div className={`ps-device${mobile ? ' has-phone' : ''}`}>
          <div className="ps-browser">
            <div className="ps-browser__bar" aria-hidden="true">
              <span className="ps-dots"><i /><i /><i /></span>
              <span className="ps-url">
                <i className="fas fa-lock" />
                {project.address}
              </span>
            </div>
            <div className="ps-screen">
              {main ? (
                <button
                  type="button"
                  className="ps-screen__btn"
                  onClick={() => openLightbox(main)}
                  aria-label={`${t('projetos.ampliar')}: ${pick(main.title, lang)}`}
                >
                  <img key={main.src} src={main.src} alt={`${project.name}: ${pick(main.title, lang)}`} />
                  <span className="ps-zoom" aria-hidden="true">
                    <i className="fas fa-expand" />
                  </span>
                </button>
              ) : (
                <div className="ps-placeholder">
                  <span className="ps-placeholder__name">{project.name}</span>
                  <span className="ps-placeholder__note">{t('projetos.emBreve')}</span>
                </div>
              )}
            </div>
          </div>
          {mobile && (
            <button
              type="button"
              className="ps-phone"
              onClick={() => openLightbox(mobile)}
              aria-label={`${t('projetos.ampliar')}: ${pick(mobile.title, lang)}`}
            >
              <img src={mobile.src} alt={`${project.name}: ${pick(mobile.title, lang)}`} />
            </button>
          )}
        </div>

        {desktop.length > 1 && (
          <div className="ps-thumbs" role="tablist" aria-label={t('projetos.telas')}>
            {desktop.map((screen, i) => (
              <button
                key={screen.src}
                type="button"
                role="tab"
                aria-selected={i === shot}
                className={`ps-thumb${i === shot ? ' is-active' : ''}`}
                onClick={() => setShot(i)}
              >
                <span className="ps-thumb__img">
                  <img src={screen.src} alt="" loading="lazy" />
                </span>
                <span className="ps-thumb__label">{pick(screen.title, lang)}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {lightbox !== null && (
        <Lightbox
          screens={screens}
          index={lightbox}
          lang={lang}
          projectName={project.name}
          onClose={closeLightbox}
          onMove={moveLightbox}
        />
      )}
    </div>
  );
}

/** Vitrine da Home: abas com os projetos e o detalhe do projeto selecionado. */
export default function ProjectShowcase({ eyebrow }) {
  const { t } = useTranslation();
  const lang = useLang();
  // Abre no primeiro projeto que já tem telas.
  const [active, setActive] = useState(() => Math.max(0, PROJECTS.findIndex((p) => getScreens(p.slug).length > 0)));
  const project = PROJECTS[active];

  return (
    <section id="projetos" className="ps" style={{ '--ps-accent': project.accent }}>
      <div className="ps-glow" aria-hidden="true" />
      <div className="hx-shell">
        <div className="ps-head">
          <Reveal>
            <p className="hx-eyebrow">{eyebrow}</p>
            <h2 className="hx-title">
              {t('projetos.titulo1')} <em>{t('projetos.tituloDestaque')}</em>
            </h2>
          </Reveal>
          <Reveal delay={120}>
            <p className="hx-text ps-head__text">{t('projetos.texto')}</p>
          </Reveal>
        </div>

        <Reveal delay={80}>
          <div className="ps-tabs" role="tablist" aria-label={t('projetos.titulo1')}>
            {PROJECTS.map((p, index) => (
              <button
                key={p.slug}
                type="button"
                role="tab"
                aria-selected={index === active}
                className={`ps-tab${index === active ? ' is-active' : ''}`}
                style={{ '--tab-accent': p.accent }}
                onClick={() => setActive(index)}
              >
                <span className="ps-tab__num">{String(index + 1).padStart(2, '0')}</span>
                <span className="ps-tab__name">{p.name}</span>
                <span className="ps-tab__cat">{pick(p.category, lang)}</span>
              </button>
            ))}
          </div>
        </Reveal>

        <ProjectDetail key={project.slug} project={project} />

        <Reveal className="ps-more">
          <Link to="/projetos" className="hx-btn hx-btn--ghost">
            {t('projetos.verTodos')} <Arrow />
          </Link>
        </Reveal>
      </div>
    </section>
  );
}
