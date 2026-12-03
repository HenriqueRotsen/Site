import '../App.css';
import '../styles/Home.css';
import '../styles/Sobre.css';
import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Reveal from '../components/Reveal';
import FotoRecorte from '../components/images/henrique-recorte.webp';
import ResumeEnglish from '../components/files/Henrique_Rotsen_resume_english.pdf';
import ResumePortuguese from '../components/files/Henrique_Rotsen_curriculo_portugues.pdf';
import ResumeLinkedin from '../components/files/Henrique_Rotsen_curriculo_linkedin.pdf';

const AREAS = ['software', 'seguranca', 'ia', 'gestao'];

// Trajetória profissional (fonte: currículo em PDF). Mais recente primeiro.
const CAREER = [
  {
    key: 'cto',
    period: { pt: 'Abr 2026 · atual', en: 'Apr 2026 · present' },
    companies: ['NOX Engenharia', 'Aika Editora', 'Ramos & Santana Advogados', 'JRL Engenharia', 'ADAC Motors'],
    current: true,
  },
  { key: 'radiomemory', period: { pt: 'Jan 2025 · atual', en: 'Jan 2025 · present' }, companies: ['Radio Memory'], current: true },
  { key: 'ufmg', period: { pt: 'Set 2024 · Nov 2025', en: 'Sep 2024 · Nov 2025' }, companies: ['UFMG'] },
  { key: 'plural', period: { pt: 'Mar 2024 · Set 2024', en: 'Mar 2024 · Sep 2024' }, companies: ['Plural Systems'] },
  { key: 'adac', period: { pt: 'Jan 2024 · Mar 2024', en: 'Jan 2024 · Mar 2024' }, companies: ['ADAC Motors'] },
  { key: 'universo', period: { pt: 'Jul 2021 · Dez 2023', en: 'Jul 2021 · Dec 2023' }, companies: ['Universo Licitações'] },
];

const EDUCATION = [
  { key: 'doutorado', period: '2026 · 2030' },
  { key: 'bacharelado', period: '2021 · 2025' },
  { key: 'puc', period: '2020' },
];

const PUBLICATIONS = [
  { key: 'semish', href: 'https://doi.org/10.5753/semish.2025.9055' },
  {
    key: 'quantica',
    href: 'https://horizontes.sbc.org.br/index.php/2025/05/a-computacao-quantica-e-a-ciberseguranca-o-futuro-promissor-e-seus-desafios/',
  },
];

const COURSES = ['Tempest Academy Conference 2024', "CS50's Introduction to Cybersecurity", 'Cisco Cyber Threat Management'];

const RESUMES = [
  { key: 'pt', file: ResumePortuguese, name: 'Henrique_Rotsen_curriculo_portugues.pdf' },
  { key: 'en', file: ResumeEnglish, name: 'Henrique_Rotsen_resume_english.pdf' },
  { key: 'linkedin', file: ResumeLinkedin, name: 'Henrique_Rotsen_curriculo_linkedin.pdf' },
];

function Arrow() {
  return (
    <svg viewBox="0 0 28 10" fill="none" aria-hidden="true" className="hx-arrow">
      <path d="M0 5h26M22 1l4 4-4 4" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

export const Sobre = () => {
  const { t, i18n } = useTranslation();
  const lang = (i18n.resolvedLanguage || i18n.language || 'pt').startsWith('en') ? 'en' : 'pt';

  return (
    <div className="home-page sobre-page">
      {/* ================= APRESENTAÇÃO ================= */}
      <section className="sb-hero">
        <div className="hx-shell sb-hero__grid">
          <div className="sb-hero__copy">
            <p className="hx-eyebrow hx-intro" style={{ animationDelay: '120ms' }}>
              {t('sobre.eyebrow')}
            </p>
            <h1 className="sb-hero__title hx-intro" style={{ animationDelay: '240ms' }}>
              {t('sobre.titulo1')} <em>{t('sobre.tituloDestaque')}</em>
            </h1>
            <p className="hx-text sb-hero__text hx-intro" style={{ animationDelay: '380ms' }}>
              {t('sobre.resumo')}
            </p>
            <div className="sb-hero__facts hx-intro" style={{ animationDelay: '520ms' }}>
              {['f1', 'f2', 'f3'].map((key) => (
                <div key={key} className="sb-fact">
                  <span className="sb-fact__value">{t(`sobre.${key}Valor`)}</span>
                  <span className="sb-fact__label">{t(`sobre.${key}Texto`)}</span>
                </div>
              ))}
            </div>
            <div className="hx-hero__cta hx-intro" style={{ animationDelay: '640ms' }}>
              <a href="#curriculos" className="hx-btn hx-btn--solid" onClick={(e) => {
                e.preventDefault();
                document.getElementById('curriculos')?.scrollIntoView({ behavior: 'smooth' });
              }}>
                {t('sobre.btnBaixar')}
              </a>
              <Link to="/contato" className="hx-btn hx-btn--ghost">
                {t('home.btnContato')} <Arrow />
              </Link>
            </div>
          </div>
          <div className="sb-hero__media hx-intro" style={{ animationDelay: '200ms' }}>
            <div className="hx-halo" aria-hidden="true" />
            <img src={FotoRecorte} alt="Henrique Rotsen" className="hx-cutout" />
          </div>
        </div>
      </section>

      {/* ================= ÁREAS DE ATUAÇÃO ================= */}
      <section className="hx-section sb-areas">
        <div className="hx-shell">
          <div className="hx-split">
            <Reveal>
              <p className="hx-eyebrow">01 · {t('sobre.areasEyebrow')}</p>
              <h2 className="hx-title">
                {t('sobre.areasTitulo1')} <em>{t('sobre.areasDestaque')}</em>
              </h2>
            </Reveal>
            <Reveal delay={140}>
              <p className="hx-text">{t('sobre.areasTexto')}</p>
            </Reveal>
          </div>
          <ul className="sb-areas__list">
            {AREAS.map((key, index) => (
              <Reveal as="li" key={key} delay={index * 90} className="sb-area">
                <span className="sb-area__num">0{index + 1}</span>
                <div className="sb-area__body">
                  <h3 className="sb-area__title">{t(`sobre.a_${key}`)}</h3>
                  <p className="sb-area__text">{t(`sobre.a_${key}Texto`)}</p>
                </div>
                <span className="sb-area__fill" aria-hidden="true" />
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      {/* ================= TRAJETÓRIA ================= */}
      <section className="hx-section sb-career">
        <div className="hx-shell">
          <Reveal className="hx-center">
            <p className="hx-eyebrow">02 · {t('sobre.trajetoriaEyebrow')}</p>
            <h2 className="hx-title">
              {t('sobre.trajetoriaTitulo1')} <em>{t('sobre.trajetoriaDestaque')}</em>
            </h2>
          </Reveal>
          <ol className="sb-timeline">
            {CAREER.map((item, index) => (
              <Reveal as="li" key={item.key} delay={index * 60} className={`sb-job${item.current ? ' is-current' : ''}`}>
                <span className="sb-job__dot" aria-hidden="true" />
                <p className="sb-job__period">{item.period[lang]}</p>
                <div className="sb-job__card">
                  <h3 className="sb-job__role">{t(`sobre.j_${item.key}`)}</h3>
                  <ul className="sb-job__companies">
                    {item.companies.map((company) => (
                      <li key={company}>{company}</li>
                    ))}
                  </ul>
                  <p className="sb-job__text">{t(`sobre.j_${item.key}Texto`)}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ================= FORMAÇÃO ================= */}
      <section className="hx-section hx-about sb-education">
        <div className="hx-shell hx-about__grid">
          <div>
            <Reveal>
              <p className="hx-eyebrow">03 · {t('sobre.formacaoEyebrow')}</p>
              <h2 className="hx-title">
                {t('sobre.formacaoTitulo1')} <em>{t('sobre.formacaoDestaque')}</em>
              </h2>
            </Reveal>
            <ol className="hx-creds">
              {EDUCATION.map((item, index) => (
                <Reveal as="li" key={item.key} delay={index * 110} className="hx-cred">
                  <span className="hx-cred__num">{item.period}</span>
                  <div>
                    <p className="hx-cred__title">{t(`sobre.e_${item.key}`)}</p>
                    <p className="hx-cred__text">{t(`sobre.e_${item.key}Texto`)}</p>
                  </div>
                </Reveal>
              ))}
            </ol>
          </div>

          <Reveal delay={120} className="hx-skills sb-extra">
            <h3 className="hx-skills__title">{t('sobre.publicacoes')}</h3>
            <ul className="sb-pubs">
              {PUBLICATIONS.map((pub) => (
                <li key={pub.key}>
                  <a href={pub.href} target="_blank" rel="noopener noreferrer">
                    <span>{t(`sobre.p_${pub.key}`)}</span>
                    <small>{t(`sobre.p_${pub.key}Fonte`)}</small>
                    <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
            <h3 className="hx-skills__title sb-extra__gap">{t('sobre.cursos')}</h3>
            <ul className="hx-chips">
              {COURSES.map((course) => (
                <li key={course}>{course}</li>
              ))}
            </ul>
            <h3 className="hx-skills__title sb-extra__gap">{t('sobre.idiomas')}</h3>
            <ul className="hx-chips">
              <li>{t('sobre.idiomaPt')}</li>
              <li>{t('sobre.idiomaEn')}</li>
            </ul>
          </Reveal>
        </div>
      </section>

      {/* ================= CURRÍCULOS ================= */}
      <section id="curriculos" className="hx-section sb-resumes">
        <div className="hx-shell">
          <Reveal className="hx-center">
            <p className="hx-eyebrow">04 · {t('sobre.curriculoEyebrow')}</p>
            <h2 className="hx-title">
              {t('sobre.curriculoTitulo1')} <em>{t('sobre.curriculoDestaque')}</em>
            </h2>
            <p className="hx-text sb-resumes__text">{t('sobre.curriculoTexto')}</p>
          </Reveal>
          <div className="sb-resumes__grid">
            {RESUMES.map((resume, index) => (
              <Reveal key={resume.key} delay={index * 110}>
                <a href={resume.file} download={resume.name} className="sb-resume">
                  <span className="sb-resume__icon" aria-hidden="true">
                    <i className={resume.key === 'linkedin' ? 'fab fa-linkedin-in' : 'far fa-file-lines'} />
                  </span>
                  <span className="sb-resume__title">{t(`sobre.r_${resume.key}`)}</span>
                  <span className="sb-resume__meta">{t(`sobre.r_${resume.key}Meta`)}</span>
                  <span className="sb-resume__cta">
                    {t('sobre.baixarPdf')} <i className="fas fa-arrow-down" aria-hidden="true" />
                  </span>
                </a>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
