import React, { useEffect, useRef, useState } from 'react';
import LogoHr from '../../../components/images/hr-cinza.png';
import { navIcons } from './navIcons';
import '../../../styles/AdminShell.css';
import '../../../styles/AppShell.css';

const COLLAPSE_KEY = 'portal-sidebar-collapsed';

function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === 'true';
  } catch {
    return false;
  }
}

function NavItem({ item, active, collapsed, onNavigate }) {
  return (
    <li>
      <button
        type="button"
        className={`app-nav__item${active ? ' is-active' : ''}`}
        onClick={() => onNavigate(item.key)}
        title={collapsed ? item.label : undefined}
        aria-current={active ? 'page' : undefined}
      >
        <span className="app-nav__icon">{item.icon}</span>
        <span className="app-nav__label">{item.label}</span>
        {item.badge ? <span className="app-nav__badge">{item.badge}</span> : null}
      </button>
    </li>
  );
}

function NavSections({ sections, activePage, collapsed, onNavigate }) {
  return sections.map((section) => (
    <div className="app-nav__section" key={section.label}>
      <p className="app-nav__heading">{section.label}</p>
      <ul>
        {section.items.map((item) => (
          <NavItem
            key={item.key}
            item={item}
            active={activePage === item.key}
            collapsed={collapsed}
            onNavigate={onNavigate}
          />
        ))}
      </ul>
    </div>
  ));
}

function CreateMenu({ actions, collapsed, onNavigate, placement = 'down' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!actions?.length) return null;

  return (
    <div className={`app-create app-create--${placement}`} ref={ref}>
      <button
        type="button"
        className="app-create__btn"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        title={collapsed ? 'Criar' : undefined}
      >
        {navIcons.plus}
        <span className="app-nav__label">Criar</span>
      </button>
      {open && (
        <div className="app-create__menu" role="menu">
          {actions.map((action) => (
            <button
              key={action.key}
              type="button"
              role="menuitem"
              className="app-create__item"
              onClick={() => {
                setOpen(false);
                onNavigate(action.key);
              }}
            >
              <span className="app-nav__icon">{action.icon}</span>
              <span>
                <strong>{action.label}</strong>
                {action.hint && <small>{action.hint}</small>}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Layout das áreas logadas: menu lateral por seções (recolhível, escolha salva no navegador)
 * e, no celular, barra inferior com atalhos + menu completo em folha.
 */
export function AppShell({
  ariaLabel,
  sections,
  activePage,
  onNavigate,
  onLogout,
  createActions,
  bottomBar,
  account,
  children,
}) {
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [sheetOpen, setSheetOpen] = useState(false);
  const mainRef = useRef(null);

  const toggle = () => {
    setCollapsed((value) => {
      const next = !value;
      try {
        localStorage.setItem(COLLAPSE_KEY, String(next));
      } catch {
        /* sem armazenamento */
      }
      return next;
    });
  };

  const navigate = (key) => {
    setSheetOpen(false);
    onNavigate(key);
    if (mainRef.current) mainRef.current.scrollTop = 0;
  };

  useEffect(() => {
    if (!sheetOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event) => event.key === 'Escape' && setSheetOpen(false);
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [sheetOpen]);

  // Tabelas viram cartões no celular: cada célula recebe o título da sua coluna (data-label).
  useEffect(() => {
    const root = mainRef.current;
    if (!root || typeof MutationObserver === 'undefined') return undefined;
    const label = () => {
      root.querySelectorAll('table.admin-table').forEach((table) => {
        const heads = [...table.querySelectorAll('thead th')].map((th) => th.textContent.trim());
        if (!heads.length) return;
        table.classList.add('is-labelled');
        table.querySelectorAll('tbody tr').forEach((tr) => {
          [...tr.children].forEach((td, i) => {
            if (td.tagName === 'TD' && td.getAttribute('data-label') !== heads[i] && !td.hasAttribute('colspan')) {
              td.setAttribute('data-label', heads[i] || '');
            }
          });
        });
      });
    };
    label();
    const observer = new MutationObserver(label);
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  const allItems = sections.flatMap((section) => section.items);
  const barItems = (bottomBar || allItems.slice(0, 4).map((item) => item.key))
    .map((key) => allItems.find((item) => item.key === key))
    .filter(Boolean)
    .slice(0, 4);
  const activeInBar = barItems.some((item) => item.key === activePage);

  return (
    <div className={`app-shell${collapsed ? ' is-collapsed' : ''}`}>
      {/* ---------- Menu lateral (computador) ---------- */}
      <aside className="app-sidebar">
        <div className="app-sidebar__brand">
          <img src={LogoHr} alt="Henrique Rotsen" />
          <span className="app-sidebar__brand-name">Portal</span>
        </div>

        <CreateMenu actions={createActions} collapsed={collapsed} onNavigate={navigate} />

        <nav className="app-nav" aria-label={ariaLabel}>
          <NavSections sections={sections} activePage={activePage} collapsed={collapsed} onNavigate={navigate} />
        </nav>

        <div className="app-sidebar__footer">
          <div className="app-account" title={collapsed ? account?.title : undefined}>
            <span className="app-account__avatar" aria-hidden="true">
              {(account?.title || '?').trim().charAt(0).toUpperCase()}
            </span>
            <span className="app-account__text">
              <strong>{account?.title}</strong>
              {account?.lines?.map((line) => (
                <small key={line}>{line}</small>
              ))}
            </span>
          </div>
          <button type="button" className="app-sidebar__logout" onClick={onLogout} title={collapsed ? 'Sair' : undefined}>
            {navIcons.logout}
            <span className="app-nav__label">Sair</span>
          </button>
        </div>

        <button
          type="button"
          className="app-sidebar__toggle"
          onClick={toggle}
          title={collapsed ? 'Expandir menu' : 'Recolher menu'}
          aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
          aria-pressed={collapsed}
        >
          {collapsed ? navIcons.expand : navIcons.collapse}
        </button>
      </aside>

      {/* ---------- Topo (celular) ---------- */}
      <header className="app-topbar">
        <img src={LogoHr} alt="Henrique Rotsen" />
        <span className="app-topbar__title">Portal</span>
        <CreateMenu actions={createActions} collapsed onNavigate={navigate} placement="down-right" />
      </header>

      <main className="app-main" ref={mainRef}>
        <div className="admin-main__inner">{children}</div>
      </main>

      {/* ---------- Barra inferior (celular) ---------- */}
      <nav className="app-bottombar" aria-label={`${ariaLabel} (atalhos)`}>
        {barItems.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`app-bottombar__item${activePage === item.key ? ' is-active' : ''}`}
            onClick={() => navigate(item.key)}
            aria-current={activePage === item.key ? 'page' : undefined}
          >
            <span className="app-nav__icon">{item.icon}</span>
            <span>{item.short || item.label.split(' ')[0]}</span>
          </button>
        ))}
        <button
          type="button"
          className={`app-bottombar__item${!activeInBar && !sheetOpen ? ' is-active' : ''}${sheetOpen ? ' is-active' : ''}`}
          onClick={() => setSheetOpen(true)}
          aria-expanded={sheetOpen}
        >
          <span className="app-nav__icon">{navIcons.menu}</span>
          <span>Menu</span>
        </button>
      </nav>

      {/* ---------- Menu completo em folha (celular) ---------- */}
      {sheetOpen && (
        <div className="app-sheet" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" className="app-sheet__backdrop" aria-label="Fechar menu" onClick={() => setSheetOpen(false)} />
          <div className="app-sheet__panel">
            <span className="app-sheet__handle" aria-hidden="true" />
            <div className="app-sheet__head">
              <div className="app-account">
                <span className="app-account__avatar" aria-hidden="true">
                  {(account?.title || '?').trim().charAt(0).toUpperCase()}
                </span>
                <span className="app-account__text">
                  <strong>{account?.title}</strong>
                  {account?.lines?.[0] && <small>{account.lines[0]}</small>}
                </span>
              </div>
              <button type="button" className="app-sheet__close" onClick={() => setSheetOpen(false)} aria-label="Fechar menu">
                {navIcons.close}
              </button>
            </div>
            <nav className="app-nav app-nav--sheet" aria-label={ariaLabel}>
              <NavSections sections={sections} activePage={activePage} collapsed={false} onNavigate={navigate} />
            </nav>
            <button type="button" className="app-sheet__logout" onClick={onLogout}>
              {navIcons.logout} Sair
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
