import React from 'react';
import { useLocation } from 'react-router-dom';
import { VerifyPanel } from './VerifyPanel';
import '../../styles/Home.css';
import '../../styles/PublicDocs.css';

/** Página pública: verificar a autenticidade de um contrato assinado. */
export function Verificar() {
  const { search } = useLocation();
  const code = new URLSearchParams(search).get('codigo') || '';

  return (
    <div className="home-page vp-page">
      <section className="vp-hero">
        <div className="hx-shell">
          <p className="hx-eyebrow hx-intro">Assinatura eletrônica</p>
          <h1 className="vp-hero__title hx-intro" style={{ animationDelay: '120ms' }}>
            Verificar <em>autenticidade</em>
          </h1>
          <p className="hx-text vp-hero__text hx-intro" style={{ animationDelay: '240ms' }}>
            Confira se um contrato foi emitido e assinado por esta plataforma e se o texto continua exatamente igual ao que foi assinado.
          </p>
        </div>
      </section>
      <section className="vp-body">
        <div className="hx-shell vp-body__inner">
          <VerifyPanel initialCode={code} />
        </div>
      </section>
    </div>
  );
}
