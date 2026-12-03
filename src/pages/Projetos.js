import '../App.css';
import '../styles/Home.css';
import '../styles/ProjectShowcase.css';
import '../styles/Projetos.css';
import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Reveal from '../components/Reveal';
import { ProjectDetail, pick, useLang } from '../components/ProjectShowcase';
import { PROJECTS } from '../data/projects';
import MDA from '../components/files/Mineracao_Dados_Apartamentos_EUA.pdf';

// Pesquisa e projetos acadêmicos (textos em translation.json → projetosPagina.*)
const RESEARCH = [
  {
    key: 'semish',
    tag: 'cyber',
    tags: ['OWASP', 'SAST', 'DAST'],
    link: { href: 'https://sol.sbc.org.br/index.php/semish/article/view/36832', label: 'lerArtigo' },
  },
  {
    key: 'quantica',
    tag: 'cyber',
    tags: ['Criptografia', 'Computação quântica'],
    link: {
      href: 'https://horizontes.sbc.org.br/index.php/2025/05/a-computacao-quantica-e-a-ciberseguranca-o-futuro-promissor-e-seus-desafios/',
      label: 'lerArtigo',
    },
  },
  {
    key: 'mineracao',
    tag: 'dados',
    tags: ['Python', 'Pandas', 'Itemsets', 'Subgrupos'],
    link: { href: MDA, label: 'baixarRelatorio', download: 'Mineracao_Dados_Apartamentos_EUA.pdf' },
  },
  {
    key: 'gps',
    tag: 'dados',
    tags: ['Arduino', 'C++', 'Python', 'Folium', 'Plotly'],
    link: {
      href: 'https://colab.research.google.com/drive/1xw8AI5gp2rZgYm2RLGmsxwaIqsB-6qwc?usp=sharing',
      label: 'verAnalise',
    },
  },
  {
    key: 'simplex',
    tag: 'otimizacao',
    tags: ['Python', 'Programação linear'],
    link: { href: 'https://github.com/HenriqueRotsen/Simplex', label: 'verCodigo' },
  },
];

function Arrow() {
  return (
    <svg viewBox="0 0 28 10" fill="none" aria-hidden="true" className="hx-arrow">
      <path d="M0 5h26M22 1l4 4-4 4" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

function scrollToId(id) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export const Projetos = () => {
  const { t } = useTranslation();
  const lang = useLang();

  return (
    <div className="home-page projetos-page">
      {/* ================= APRESENTAÇÃO ================= */}
      <section className="pj-hero">
        <div className="pj-hero__glow" aria-hidden="true" />
        <div className="hx-shell">
          <p className="hx-eyebrow hx-intro" style={{ animationDelay: '120ms' }}>
            {t('projetosPagina.eyebrow')}
          </p>
          <h1 className="pj-hero__title hx-intro" style={{ animationDelay: '240ms' }}>
            {t('projetosPagina.titulo1')} <em>{t('projetosPagina.tituloDestaque')}</em>
          </h1>
          <p className="hx-text pj-hero__text hx-intro" style={{ animationDelay: '380ms' }}>
            {t('projetosPagina.texto')}
          </p>

          <nav className="pj-index hx-intro" style={{ animationDelay: '520ms' }} aria-label={t('projetosPagina.indice')}>
            {PROJECTS.map((project, index) => (
              <button
                key={project.slug}
                type="button"
                className="pj-index__item"
                style={{ '--tab-accent': project.accent }}
                onClick={() => scrollToId(`projeto-${project.slug}`)}
              >
                <span className="pj-index__num">{String(index + 1).padStart(2, '0')}</span>
                <span className="pj-index__name">{project.name}</span>
                <span className="pj-index__cat">{pick(project.category, lang)}</span>
              </button>
            ))}
            <button type="button" className="pj-index__item pj-index__item--research" onClick={() => scrollToId('pesquisa')}>
              <span className="pj-index__num">+</span>
              <span className="pj-index__name">{t('projetosPagina.pesquisaCurto')}</span>
              <span className="pj-index__cat">{t('projetosPagina.pesquisaCat')}</span>
            </button>
          </nav>
        </div>
      </section>

      {/* ================= SISTEMAS ================= */}
      {PROJECTS.map((project, index) => (
        <section
          key={project.slug}
          id={`projeto-${project.slug}`}
          className={`pj-case${index % 2 ? ' pj-case--alt' : ''}`}
          style={{ '--ps-accent': project.accent }}
        >
          <div className="pj-case__glow" aria-hidden="true" />
          <div className="hx-shell">
            <Reveal className="pj-case__label">
              <span className="pj-case__num">{String(index + 1).padStart(2, '0')}</span>
              <span className="pj-case__line" aria-hidden="true" />
              <span className="pj-case__cat">{pick(project.category, lang)}</span>
            </Reveal>
            <Reveal>
              <ProjectDetail project={project} reverse={index % 2 === 1} headingLevel={2} />
            </Reveal>
          </div>
        </section>
      ))}

      {/* ================= PESQUISA ================= */}
      <section id="pesquisa" className="hx-section hx-about pj-research">
        <div className="hx-shell">
          <div className="hx-split">
            <Reveal>
              <p className="hx-eyebrow">{t('projetosPagina.pesquisaEyebrow')}</p>
              <h2 className="hx-title">
                {t('projetosPagina.pesquisaTitulo1')} <em>{t('projetosPagina.pesquisaDestaque')}</em>
              </h2>
            </Reveal>
            <Reveal delay={140}>
              <p className="hx-text">{t('projetosPagina.pesquisaTexto')}</p>
            </Reveal>
          </div>

          <div className="pj-research__grid">
            {RESEARCH.map((item, index) => (
              <Reveal key={item.key} delay={(index % 3) * 110} className="pj-paper">
                <p className="pj-paper__tag">{t(`projetosPagina.tag_${item.tag}`)}</p>
                <h3 className="pj-paper__title">{t(`projetosPagina.r_${item.key}`)}</h3>
                <p className="pj-paper__meta">{t(`projetosPagina.r_${item.key}Meta`)}</p>
                <p className="pj-paper__text">{t(`projetosPagina.r_${item.key}Texto`)}</p>
                <ul className="pj-paper__tags">
                  {item.tags.map((tag) => (
                    <li key={tag}>{tag}</li>
                  ))}
                </ul>
                <a
                  href={item.link.href}
                  className="pj-paper__link"
                  {...(item.link.download
                    ? { download: item.link.download }
                    : { target: '_blank', rel: 'noopener noreferrer' })}
                >
                  {t(`projetosPagina.${item.link.label}`)} <Arrow />
                </a>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ================= CTA ================= */}
      <section className="hx-cta">
        <div className="hx-cta__glow" aria-hidden="true" />
        <div className="hx-shell hx-cta__inner">
          <Reveal variant="blur">
            <p className="hx-eyebrow">{t('home.ctaEyebrow')}</p>
            <h2 className="hx-cta__title">
              {t('projetosPagina.ctaTitulo1')} <em>{t('projetosPagina.ctaDestaque')}</em>
            </h2>
            <p className="hx-text hx-cta__text">{t('home.ctaTexto')}</p>
            <div className="hx-cta__actions">
              <Link to="/contato" className="hx-btn hx-btn--solid">
                {t('home.btnContato')} <Arrow />
              </Link>
              <Link to="/sobre" className="hx-btn hx-btn--ghost">
                {t('header.sobre')}
              </Link>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
};
