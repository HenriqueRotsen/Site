import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { billingApi } from '../../../api/billing';
import { ProposalBody, ProposalHero, ProposalPrice } from '../../publico/PropostaPublica';
import '../../../styles/PublicDocs.css';

const A4_WIDTH = 794; // A4 a 96 dpi: a prévia do contrato tem a largura real do PDF.
const PROPOSAL_WIDTH = 1040; // largura de desktop da página pública da proposta.

/** Mostra `children` na largura real (`width`) reduzido para caber no painel, como uma miniatura viva. */
function Scaled({ width, children, contentHeight }) {
  const outerRef = useRef(null);
  const innerRef = useRef(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState(0);

  useLayoutEffect(() => {
    const outer = outerRef.current;
    if (!outer) return undefined;
    const update = () => setScale(Math.min(1, outer.clientWidth / width));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(outer);
    return () => ro.disconnect();
  }, [width]);

  useLayoutEffect(() => {
    if (contentHeight != null) {
      setHeight(contentHeight);
      return undefined;
    }
    const inner = innerRef.current;
    if (!inner) return undefined;
    const update = () => setHeight(inner.scrollHeight);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(inner);
    return () => ro.disconnect();
  }, [contentHeight, children]);

  return (
    <div ref={outerRef} className="tpl-scaled" style={{ height: height * scale || undefined, maxWidth: width, margin: '0 auto' }}>
      <div
        ref={innerRef}
        className="tpl-scaled__inner"
        style={{ width, transform: `scale(${scale})` }}
      >
        {children}
      </div>
    </div>
  );
}

function ContractFrame({ html }) {
  const frameRef = useRef(null);
  const [height, setHeight] = useState(1123);

  const measure = () => {
    const doc = frameRef.current?.contentDocument;
    if (!doc?.documentElement) return;
    setHeight(Math.max(1123, doc.documentElement.scrollHeight));
  };

  useEffect(() => {
    // As fontes chegam depois do load: mede de novo quando assentarem.
    const doc = frameRef.current?.contentDocument;
    doc?.fonts?.ready?.then(measure).catch(() => {});
  });

  return (
    <Scaled width={A4_WIDTH} contentHeight={height}>
      <iframe
        ref={frameRef}
        title="Prévia do contrato"
        className="tpl-preview__frame"
        sandbox="allow-same-origin"
        srcDoc={html}
        onLoad={measure}
        style={{ height }}
      />
    </Scaled>
  );
}

function ProposalSample({ proposal }) {
  return (
    <Scaled width={PROPOSAL_WIDTH}>
      <div className="pd-page pd-page--paper tpl-preview__proposal">
        <ProposalHero p={proposal} />
        <main className="pp-main">
          <div className="pp-grid">
            <article className="pp-doc">
              <ProposalBody text={proposal.bodyText} />
            </article>
            <aside className="pp-side">
              <ProposalPrice p={proposal}>
                <div className="pp-price__actions">
                  <span className="pd-btn pd-btn--solid pd-btn--block" aria-hidden="true">
                    Aceitar proposta
                  </span>
                </div>
              </ProposalPrice>
            </aside>
          </div>
        </main>
      </div>
    </Scaled>
  );
}

/**
 * Prévia ao vivo do modelo (contrato ou proposta) com dados de exemplo.
 * Atualiza sozinha ~0,5 s depois que o texto para de mudar.
 */
export function TemplatePreview({ kind, bodyTemplate, variables }) {
  const [state, setState] = useState({ loading: true });
  const seq = useRef(0);

  useEffect(() => {
    const id = ++seq.current;
    setState((prev) => ({ ...prev, loading: true }));
    const timer = setTimeout(async () => {
      try {
        const result = await billingApi.previewTemplate({ kind, bodyTemplate, variables });
        if (id !== seq.current) return;
        if (kind === 'proposta') setState({ loading: false, proposal: result.proposal });
        else setState({ loading: false, html: result });
      } catch (err) {
        if (id === seq.current) setState({ loading: false, error: err.message });
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [kind, bodyTemplate, variables]);

  const ready = kind === 'proposta' ? state.proposal : state.html;

  return (
    <div className={`tpl-preview${state.loading ? ' is-loading' : ''}`}>
      <div className="tpl-preview__bar">
        <span className="tpl-preview__dot" aria-hidden="true" />
        <span>{kind === 'proposta' ? 'Como o cliente vê a proposta' : 'Contrato em A4, como no PDF'}</span>
        <span className="tpl-preview__hint">
          dados de exemplo · <mark className="pp-sample">campos do modelo</mark>
        </span>
      </div>
      <div className="tpl-preview__stage">
        {state.error && !ready && <p className="admin-alert admin-alert--error">{state.error}</p>}
        {!ready && !state.error && (
          <div className="tpl-preview__empty">
            <span className="tpl-preview__spinner" aria-hidden="true" /> Montando a prévia…
          </div>
        )}
        {ready && kind === 'proposta' && <ProposalSample proposal={state.proposal} />}
        {ready && kind !== 'proposta' && <ContractFrame html={state.html} />}
      </div>
    </div>
  );
}
