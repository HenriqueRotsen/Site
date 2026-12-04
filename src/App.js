import './styles/animations.css';
import Header from './components/Header.js';
import { HashRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { lazy, Suspense } from 'react';
import { Home } from './pages/Home.js'
import { Sobre } from './pages/Sobre.js'
import { Contato } from './pages/Contato.js'
import { Projetos } from './pages/Projetos.js'
import { Legal } from './pages/Legal.js'
import Footer from './components/Footer.js'
import ScrollToTop from './components/ScrollToTop';
import WhatsAppButton from './components/WhatsAppButton';
import CookieConsent from './components/CookieConsent';

const AreaRestrita = lazy(() => import('./pages/area-restrita/AreaRestrita.js').then((m) => ({ default: m.AreaRestrita })));
const AdminPortal = lazy(() => import('./pages/area-restrita/AdminPortal.js').then((m) => ({ default: m.AdminPortal })));
const ClientPortal = lazy(() => import('./pages/area-restrita/ClientPortal.js').then((m) => ({ default: m.ClientPortal })));
const AssinarContrato = lazy(() => import('./pages/publico/AssinarContrato.js').then((m) => ({ default: m.AssinarContrato })));
const PropostaPublica = lazy(() => import('./pages/publico/PropostaPublica.js').then((m) => ({ default: m.PropostaPublica })));
const Verificar = lazy(() => import('./pages/publico/Verificar.js').then((m) => ({ default: m.Verificar })));

function AreaLoading() {
  return <div style={{ minHeight: '40vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Carregando...</div>;
}

function AppRoutes() {
  const location = useLocation();
  // Área logada e documentos abertos por link (assinatura, proposta) não usam o menu do site.
  const isAreaRestrita = location.pathname.startsWith('/area-restrita');
  const isStandaloneDoc = /^\/(assinar|proposta)\//.test(location.pathname);
  const hideSiteChrome = isAreaRestrita || isStandaloneDoc;

  return (
    <>
      <ScrollToTop />
      {!hideSiteChrome && <Header />}
      <Suspense fallback={<AreaLoading />}>
        {isStandaloneDoc ? (
          <Routes>
            <Route path="/assinar/:token" element={<AssinarContrato />} />
            <Route path="/proposta/:token" element={<PropostaPublica />} />
          </Routes>
        ) : isAreaRestrita ? (
          <Routes>
            <Route path="/area-restrita" element={<AreaRestrita />} />
            <Route path="/area-restrita/admin" element={<AdminPortal />} />
            <Route path="/area-restrita/admin/clientes/:slug" element={<AdminPortal />} />
            <Route path="/area-restrita/cliente" element={<ClientPortal />} />
          </Routes>
        ) : (
          <main key={location.pathname} className="page-transition">
            <Routes location={location}>
              <Route path="/" element={<Home />} />
              <Route path="/sobre" element={<Sobre />} />
              <Route path="/curriculo" element={<Navigate to="/sobre" replace />} />
              <Route path="/contato" element={<Contato />} />
              <Route path="/projetos" element={<Projetos />} />
              <Route path="/trabalhos" element={<Navigate to="/projetos" replace />} />
              <Route path="/termos" element={<Legal page="termos" />} />
              <Route path="/privacidade" element={<Legal page="privacidade" />} />
              <Route path="/cookies" element={<Legal page="cookies" />} />
              <Route path="/verificar" element={<Verificar />} />
            </Routes>
          </main>
        )}
      </Suspense>
      {!hideSiteChrome && <Footer />}
      {!hideSiteChrome && <WhatsAppButton />}
      <CookieConsent />
    </>
  );
}

function App() {
  return (
    <HashRouter>
      <AppRoutes />
    </HashRouter>
  )
}

export default App;