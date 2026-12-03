import '../App.css';
import '../styles/Home.css';
import '../styles/Legal.css';
import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { COOKIE_TABLE, LEGAL, LEGAL_EMAIL, LEGAL_UPDATED } from '../data/legal';
import { openCookiePreferences } from '../lib/consent';

const PAGES = [
  { key: 'termos', to: '/termos' },
  { key: 'privacidade', to: '/privacidade' },
  { key: 'cookies', to: '/cookies' },
];

/** Termos de uso, Política de privacidade e Política de cookies. */
export function Legal({ page }) {
  const { t, i18n } = useTranslation();
  const lang = (i18n.resolvedLanguage || i18n.language || 'pt').startsWith('en') ? 'en' : 'pt';
  const content = LEGAL[page][lang];

  return (
    <div className="home-page legal-page">
      <section className="lg-hero">
        <div className="hx-shell">
          <p className="hx-eyebrow hx-intro" style={{ animationDelay: '100ms' }}>
            {content.eyebrow}
          </p>
          <h1 className="lg-hero__title hx-intro" style={{ animationDelay: '220ms' }}>
            {content.title}
          </h1>
          <p className="lg-hero__updated hx-intro" style={{ animationDelay: '320ms' }}>
            {t('legal.atualizado')} {LEGAL_UPDATED[lang]}
          </p>
          <nav className="lg-tabs hx-intro" style={{ animationDelay: '420ms' }} aria-label={t('legal.documentos')}>
            {PAGES.map((item) => (
              <Link
                key={item.key}
                to={item.to}
                className={`lg-tab${item.key === page ? ' is-active' : ''}`}
                aria-current={item.key === page ? 'page' : undefined}
              >
                {LEGAL[item.key][lang].title}
              </Link>
            ))}
          </nav>
        </div>
      </section>

      <section className="lg-body">
        <div className="hx-shell lg-body__grid">
          <aside className="lg-toc" aria-label={t('legal.nestaPagina')}>
            <p className="lg-toc__title">{t('legal.nestaPagina')}</p>
            <ol>
              {content.sections.map((section, index) => (
                <li key={section.title}>
                  <a href={`#secao-${index + 1}`} onClick={(e) => {
                    e.preventDefault();
                    document.getElementById(`secao-${index + 1}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}>
                    {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </aside>

          <article className="lg-article">
            <p className="lg-intro">{content.intro}</p>
            {content.sections.map((section, index) => (
              <section key={section.title} id={`secao-${index + 1}`} className="lg-section">
                <h2>
                  <span>{String(index + 1).padStart(2, '0')}</span> {section.title}
                </h2>
                {section.paragraphs?.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
                {section.list && (
                  <ul>
                    {section.list.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                )}
                {section.after && <p>{section.after}</p>}
                {section.table && (
                  <div className="lg-table-wrap">
                    <table className="lg-table">
                      <thead>
                        <tr>
                          <th>{t('legal.nome')}</th>
                          <th>{t('legal.tipo')}</th>
                          <th>{t('legal.finalidade')}</th>
                          <th>{t('legal.duracao')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {COOKIE_TABLE[lang].map((row) => (
                          <tr key={row.name}>
                            <td><code>{row.name}</code></td>
                            <td>{row.type}</td>
                            <td>{row.purpose}</td>
                            <td>{row.duration}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            ))}

            <div className="lg-contact">
              <p>{t('legal.duvidas')}</p>
              <div className="lg-contact__actions">
                <a href={`mailto:${LEGAL_EMAIL}`} className="hx-btn hx-btn--solid">
                  {LEGAL_EMAIL}
                </a>
                {page === 'cookies' && (
                  <button type="button" className="hx-btn hx-btn--ghost" onClick={openCookiePreferences}>
                    {t('footer.preferenciasCookies')}
                  </button>
                )}
              </div>
            </div>
          </article>
        </div>
      </section>
    </div>
  );
}
