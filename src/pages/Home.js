import '../App.css';
import '../styles/Home.css';
import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import LogoHr from '../components/images/hr-branca.png';
import FotoRecorte from '../components/images/henrique-recorte.webp';
import LogoAika from '../components/images/clients/aika-editora.png';
import LogoJrl from '../components/images/clients/jrl-engenharia.png';
import LogoAdac from '../components/images/clients/adac-motors.webp';
import LogoRadioMemory from '../components/images/clients/radio-memory.png';
import LogoNox from '../components/images/clients/nox.png';
import LogoTatajuba from '../components/images/clients/instituto-tatajuba.png';
import LogoRamosSantana from '../components/images/clients/ramos-santana.png';
import Reveal from '../components/Reveal';
import ProjectShowcase from '../components/ProjectShowcase';
import { whatsappLink } from '../config/contact';

const TRUSTED_COMPANIES = [
  { name: 'Aika Editora', src: LogoAika },
  { name: 'JRL Engenharia', src: LogoJrl },
  { name: 'ADAC Motors', src: LogoAdac },
  { name: 'Radio Memory', src: LogoRadioMemory },
  { name: 'NOX Engenharia Off-site', src: LogoNox },
  { name: 'Instituto Tatajubá', src: LogoTatajuba },
  { name: 'Ramos e Santana Advogados', src: LogoRamosSantana, tone: 'soft' },
];

const SERVICES = ['sistemas', 'seguranca', 'plataformas', 'ia'];
const HIGHLIGHTS = ['h1', 'h2', 'h3', 'h4'];
const STEPS = ['p1', 'p2', 'p3', 'p4'];
const CREDENTIALS = ['c1', 'c2', 'c3'];

const SKILL_GROUPS = [
  { key: 'grupoDev', items: ['Next.js', 'React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Prisma', '.NET'] },
  { key: 'grupoSeguranca', items: ['MFA / RBAC', 'LGPD', 'Wazuh', 'TheHive', 'MISP', 'SonarQube', 'OWASP ZAP'] },
  { key: 'grupoIa', items: ['Python', 'PyTorch', 'Pandas', 'Scikit-learn', 'AWS', 'Azure DevOps'] },
];

function Arrow({ className = '' }) {
  return (
    <svg viewBox="0 0 28 10" fill="none" aria-hidden="true" className={`hx-arrow ${className}`}>
      <path d="M0 5h26M22 1l4 4-4 4" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

function SealRing({ text, id }) {
  return (
    <div className="hx-seal" aria-hidden="true">
      <svg viewBox="0 0 200 200" className="hx-seal__ring">
        <defs>
          <path id={id} d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0" />
        </defs>
        <text fill="currentColor" fontSize="12.5" fontWeight="600" letterSpacing="1">
          <textPath href={`#${id}`} textLength="486" lengthAdjust="spacing">
            {text}
          </textPath>
        </text>
      </svg>
      <img src={LogoHr} alt="" className="hx-seal__mark" />
    </div>
  );
}

function scrollToId(id) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export const Home = () => {
  const { t } = useTranslation();
  const marqueeLogos = [...TRUSTED_COMPANIES, ...TRUSTED_COMPANIES];

  return (
    <div className="home-page">
      {/* ================= HERO ================= */}
      <section className="hx-hero">
        <div className="hx-hero__bg" aria-hidden="true" />
        <div className="hx-shell hx-hero__grid">
          <div className="hx-hero__copy">
            <p className="hx-eyebrow hx-intro" style={{ animationDelay: '150ms' }}>
              {t('home.heroEyebrow')}
            </p>
            <h1 className="hx-hero__title hx-intro" style={{ animationDelay: '280ms' }}>
              {t('home.heroTitulo1')} <em>{t('home.heroDestaque')}</em> {t('home.heroTitulo2')}
            </h1>
            <p className="hx-hero__lead hx-intro" style={{ animationDelay: '420ms' }}>
              {t('home.heroTexto')}
            </p>
            <div className="hx-hero__cta hx-intro" style={{ animationDelay: '560ms' }}>
              <button type="button" className="hx-btn hx-btn--solid" onClick={() => scrollToId('projetos')}>
                {t('home.btnProjetos')}
              </button>
              <Link to="/contato" className="hx-btn hx-btn--ghost">
                {t('home.btnContato')} <Arrow />
              </Link>
            </div>
            <button
              type="button"
              className="hx-scroll hx-intro"
              style={{ animationDelay: '800ms' }}
              onClick={() => scrollToId('servicos')}
            >
              <span className="hx-scroll__line" aria-hidden="true" />
              {t('home.rolar')}
            </button>
          </div>

          <div className="hx-hero__media hx-intro" style={{ animationDelay: '200ms' }}>
            <div className="hx-halo" aria-hidden="true" />
            <img src={FotoRecorte} alt={t('home.marca')} className="hx-cutout" />
            <SealRing text={t('home.selo')} id="seal-hero" />
          </div>
        </div>
      </section>

      {/* ================= DESTAQUES ================= */}
      <section className="hx-highlights" aria-label={t('home.destaquesTitulo')}>
        <div className="hx-shell hx-highlights__grid">
          {HIGHLIGHTS.map((key, index) => (
            <Reveal key={key} delay={index * 110} className="hx-highlight">
              <p className="hx-highlight__value">{t(`home.${key}Valor`)}</p>
              <p className="hx-highlight__label">{t(`home.${key}Texto`)}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ================= SERVIÇOS ================= */}
      <section id="servicos" className="hx-section hx-services">
        <div className="hx-shell">
          <div className="hx-split">
            <Reveal>
              <p className="hx-eyebrow">01 · {t('home.servicosEyebrow')}</p>
              <h2 className="hx-title">
                {t('home.servicosTitulo1')} <em>{t('home.servicosDestaque')}</em>
              </h2>
            </Reveal>
            <Reveal delay={140}>
              <p className="hx-text">{t('home.servicosTexto')}</p>
            </Reveal>
          </div>

          <Reveal className="hx-cards">
            {SERVICES.map((key, index) => (
              <div key={key} className="hx-card" style={{ '--i': index }}>
                <div className="hx-card__top">
                  <span className="hx-card__num">0{index + 1}</span>
                  <span className="hx-card__line" aria-hidden="true" />
                </div>
                <h3 className="hx-card__title">{t(`home.s_${key}`)}</h3>
                <p className="hx-card__text">{t(`home.s_${key}Texto`)}</p>
              </div>
            ))}
          </Reveal>
        </div>
      </section>

      {/* ================= PROJETOS ================= */}
      <ProjectShowcase eyebrow={`02 · ${t('projetos.eyebrow')}`} />

      {/* ================= CLIENTES ================= */}
      <section className="hx-trust" aria-label={t('home.confiancaTitulo')}>
        <Reveal className="hx-shell">
          <p className="hx-eyebrow hx-trust__label">{t('home.confiancaTitulo')}</p>
        </Reveal>
        <div className="hx-trust__track-wrap">
          <div className="hx-trust__track">
            {marqueeLogos.map((company, index) => (
              <div
                className={`hx-trust__item${company.tone ? ` hx-trust__item--${company.tone}` : ''}`}
                key={`${company.name}-${index}`}
                aria-hidden={index >= TRUSTED_COMPANIES.length ? true : undefined}
              >
                <img src={company.src} alt={index < TRUSTED_COMPANIES.length ? company.name : ''} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= COMO TRABALHO ================= */}
      <section className="hx-section hx-process">
        <div className="hx-shell">
          <Reveal className="hx-center">
            <p className="hx-eyebrow">03 · {t('home.processoEyebrow')}</p>
            <h2 className="hx-title">
              {t('home.processoTitulo1')} <em>{t('home.processoDestaque')}</em>
            </h2>
          </Reveal>
          <Reveal className="hx-steps-wrap">
            <span className="hx-steps__line" aria-hidden="true" />
            <ol className="hx-steps">
              {STEPS.map((key, index) => (
                <li key={key} className="hx-step">
                  <span className="hx-step__num">{index + 1}</span>
                  <h3 className="hx-step__title">{t(`home.${key}`)}</h3>
                  <p className="hx-step__text">{t(`home.${key}Texto`)}</p>
                </li>
              ))}
            </ol>
          </Reveal>
        </div>
      </section>

      {/* ================= SOBRE ================= */}
      <section className="hx-section hx-about">
        <div className="hx-shell hx-about__grid">
          <div>
            <Reveal>
              <p className="hx-eyebrow">04 · {t('home.sobre')}</p>
              <h2 className="hx-title">
                {t('home.sobreTitulo1')} <em>{t('home.sobreDestaque')}</em>
              </h2>
              <p className="hx-text">{t('home.sobreTexto')}</p>
            </Reveal>
            <ol className="hx-creds">
              {CREDENTIALS.map((key, index) => (
                <Reveal as="li" key={key} delay={index * 110} className="hx-cred">
                  <span className="hx-cred__num">0{index + 1}</span>
                  <div>
                    <p className="hx-cred__title">{t(`home.${key}`)}</p>
                    <p className="hx-cred__text">{t(`home.${key}Texto`)}</p>
                  </div>
                </Reveal>
              ))}
            </ol>
            <Reveal delay={200} className="hx-about__links">
              <Link to="/projetos" className="hx-btn hx-btn--ink">
                {t('home.btnPesquisa')} <Arrow />
              </Link>
              <Link to="/sobre" className="hx-btn hx-btn--ink">
                {t('home.btnCurriculo')} <Arrow />
              </Link>
            </Reveal>
          </div>

          <Reveal delay={120} className="hx-skills">
            {SKILL_GROUPS.map((group) => (
              <div className="hx-skills__group" key={group.key}>
                <h3 className="hx-skills__title">{t(`home.${group.key}`)}</h3>
                <ul className="hx-chips">
                  {group.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
            <blockquote className="hx-quote">{t('home.frase')}</blockquote>
          </Reveal>
        </div>
      </section>

      {/* ================= CTA ================= */}
      <section className="hx-cta">
        <div className="hx-cta__glow" aria-hidden="true" />
        <div className="hx-shell hx-cta__inner">
          <Reveal variant="blur">
            <p className="hx-eyebrow">05 · {t('home.ctaEyebrow')}</p>
            <h2 className="hx-cta__title">
              {t('home.ctaTitulo1')} <em>{t('home.ctaDestaque')}</em>
            </h2>
            <p className="hx-text hx-cta__text">{t('home.ctaTexto')}</p>
            <div className="hx-cta__actions">
              <Link to="/contato" className="hx-btn hx-btn--solid">
                {t('home.btnContato')} <Arrow />
              </Link>
              <a
                href={whatsappLink(t('whatsapp.mensagem'))}
                target="_blank"
                rel="noopener noreferrer"
                className="hx-btn hx-btn--ghost"
              >
                <i className="fab fa-whatsapp" aria-hidden="true" /> WhatsApp
              </a>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
};
