import React from 'react';
import { Link } from 'react-router-dom';
import LogoHr from '../../components/images/hr-branca.png';
import '../../styles/Home.css';
import '../../styles/PortalAuth.css';

const TABS = [
  { key: 'cliente', to: '/area-restrita/cliente', label: 'Sou cliente' },
  { key: 'admin', to: '/area-restrita/admin', label: 'Administração' },
];

const FEATURES = [
  { icon: 'fas fa-file-invoice-dollar', title: 'Faturas e pagamentos', text: 'Valores, vencimentos e PDFs de cada cobrança.' },
  { icon: 'fas fa-receipt', title: 'Notas fiscais', text: 'Todas as NFS-e emitidas, prontas para baixar.' },
  { icon: 'fas fa-file-signature', title: 'Contratos', text: 'Leitura e histórico dos contratos assinados.' },
];

/** Tela de entrada do Portal: painel da marca + formulário com abas Cliente / Administração. */
export function PortalAuth({ tab, title, subtitle, children }) {
  return (
    <div className="home-page pa">
      <div className="pa-bg" aria-hidden="true" />

      <header className="pa-top hx-shell">
        <Link to="/" className="pa-logo" aria-label="Henrique Rotsen, voltar ao site">
          <img src={LogoHr} alt="" />
        </Link>
        <Link to="/" className="pa-back">
          <i className="fas fa-arrow-left" aria-hidden="true" /> Voltar ao site
        </Link>
      </header>

      <main className="pa-stage hx-shell">
        <section className="pa-intro">
          <p className="hx-eyebrow hx-intro" style={{ animationDelay: '100ms' }}>Portal</p>
          <h1 className="pa-intro__title hx-intro" style={{ animationDelay: '220ms' }}>
            Sua área <em>segura</em>, em um só lugar.
          </h1>
          <ul className="pa-features">
            {FEATURES.map((item, index) => (
              <li key={item.title} className="hx-intro" style={{ animationDelay: `${360 + index * 100}ms` }}>
                <span className="pa-features__icon" aria-hidden="true">
                  <i className={item.icon} />
                </span>
                <span>
                  <strong>{item.title}</strong>
                  <small>{item.text}</small>
                </span>
              </li>
            ))}
          </ul>
          <p className="pa-security hx-intro" style={{ animationDelay: '700ms' }}>
            <i className="fas fa-shield-halved" aria-hidden="true" />
            Plataforma segura, com acesso exclusivo para clientes e administração.
          </p>
        </section>

        <section className="pa-panel">
          <div className="pa-card hx-intro" style={{ animationDelay: '200ms' }}>
            <nav className="pa-tabs" aria-label="Tipo de acesso">
              {TABS.map((item) => (
                <Link
                  key={item.key}
                  to={item.to}
                  replace
                  className={`pa-tab${tab === item.key ? ' is-active' : ''}`}
                  aria-current={tab === item.key ? 'page' : undefined}
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            <div className="pa-card__body" key={`${tab}-${title}`}>
              <h2 className="pa-card__title">{title}</h2>
              {subtitle && <p className="pa-card__subtitle">{subtitle}</p>}
              {children}
            </div>
          </div>

          <p className="pa-legal">
            Ao entrar, você concorda com os <Link to="/termos">Termos de uso</Link> e a{' '}
            <Link to="/privacidade">Política de privacidade</Link>.
          </p>
        </section>
      </main>
    </div>
  );
}

export function PortalAlert({ type = 'error', children }) {
  return (
    <div className={`pa-alert pa-alert--${type}`} role={type === 'error' ? 'alert' : 'status'}>
      <i className={type === 'error' ? 'fas fa-circle-exclamation' : 'fas fa-circle-check'} aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}

export function PortalLoading() {
  return (
    <div className="home-page pa-loading" role="status">
      <img src={LogoHr} alt="" className="pa-loading__mark" />
      <span>Carregando…</span>
    </div>
  );
}
