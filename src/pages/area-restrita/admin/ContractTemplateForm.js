import React, { useRef, useState } from 'react';
import { TemplateVariablesModal, QUICK_VARIABLES } from './TemplateVariablesModal';
import { TemplatePreview } from './TemplatePreview';
import {
  renameKeyInBody,
  stripKeyFromBody,
  syncVariablesFromBody,
} from '../../../utils/templateVarSync';

const BLOCK_SHORTCUTS = [
  {
    id: 'title',
    label: 'Título',
    snippet: '[TITLE]\nTítulo do contrato\n[/TITLE]\n\n',
  },
  {
    id: 'table',
    label: 'Tabela',
    snippet: '[TABLE]\nColuna A | Coluna B\nValor 1 | Valor 2\n[/TABLE]\n\n',
  },
  {
    id: 'checklist',
    label: 'Checklist',
    snippet: '[CHECKLIST]\nItem a conferir\nOutro item\n[/CHECKLIST]\n\n',
  },
];

const PROPOSAL_SHORTCUTS = [
  { id: 'section', label: 'Seção', snippet: '# Título da seção\n' },
  { id: 'list', label: 'Lista', snippet: '- Item\n- Outro item\n' },
  { id: 'values', label: 'Tabela de valores', snippet: '- Implantação: {{setupFee}}\n- Mensalidade: {{recurringFee}}\n' },
  { id: 'quote', label: 'Destaque', snippet: '> Frase em destaque\n' },
];

/** Guarda a rolagem da página (e de painéis roláveis) para restaurar depois de focar o texto. */
function captureScroll(el) {
  const saved = [[window, window.scrollX, window.scrollY]];
  for (let node = el?.parentElement; node; node = node.parentElement) {
    if (node.scrollHeight > node.clientHeight || node.scrollWidth > node.clientWidth) {
      saved.push([node, node.scrollLeft, node.scrollTop]);
    }
  }
  return () => {
    for (const [target, x, y] of saved) {
      if (target === window) window.scrollTo(x, y);
      else {
        target.scrollLeft = x;
        target.scrollTop = y;
      }
    }
  };
}

export const PROPOSAL_AUTO_FIELDS = [
  ['prospectName', 'Nome do contato'],
  ['prospectCompany', 'Empresa'],
  ['serviceName', 'Serviço'],
  ['serviceDescription', 'Descrição do serviço'],
  ['serviceDeliverables', 'Entregas (lista)'],
  ['priceSummary', 'Resumo do investimento'],
  ['setupFee', 'Implantação / valor'],
  ['recurringFee', 'Mensalidade'],
  ['deliveryWeeks', 'Prazo (semanas)'],
  ['validUntil', 'Válida até'],
  ['proposalNumber', 'Nº da proposta'],
  ['issuerName', 'Seu nome'],
];

export const emptyTemplateForm = {
  kind: 'contrato',
  name: '',
  description: '',
  bodyTemplate: '',
  variables: [],
};

function slugKey(label) {
  return String(label || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .replace(/^[0-9]/, '')
    .toLowerCase()
    .slice(0, 40);
}

/** Insere no ponto do cursor (última posição conhecida); sem cursor ainda, no fim do texto. */
function insertAtCursor(selection, current, snippet) {
  const text = current || '';
  const start = Math.min(selection?.start ?? text.length, text.length);
  const end = Math.min(Math.max(selection?.end ?? start, start), text.length);
  return { next: `${text.slice(0, start)}${snippet}${text.slice(end)}`, cursor: start + snippet.length };
}

export function ContractTemplateForm({
  form,
  setForm,
  submitting,
  onCancel,
  onSubmit,
  isEdit = false,
}) {
  const bodyRef = useRef(null);
  const [varsOpen, setVarsOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  // Última seleção do texto: os atalhos e o pop-up de variáveis tiram o foco do campo.
  const selectionRef = useRef(null);
  const rememberSelection = (e) => {
    selectionRef.current = { start: e.target.selectionStart, end: e.target.selectionEnd };
  };

  const applyBody = (nextBody, variables = form.variables) => {
    setForm((prev) => ({
      ...prev,
      bodyTemplate: nextBody,
      variables: syncVariablesFromBody(nextBody, variables),
    }));
  };

  const updateVar = (idx, field, value) => {
    setForm((prev) => {
      const variables = [...prev.variables];
      const current = { ...variables[idx] };
      const oldKey = current.key;

      if (field === 'label' && !current.keyLocked) {
        current.label = value;
        current.key = slugKey(value) || current.key;
      } else if (field === 'key') {
        current.key = String(value || '').replace(/[^a-zA-Z0-9_]/g, '');
      } else {
        current[field] = value;
      }

      variables[idx] = current;

      let bodyTemplate = prev.bodyTemplate;
      if (field === 'key' && oldKey && current.key && oldKey !== current.key) {
        bodyTemplate = renameKeyInBody(bodyTemplate, oldKey, current.key);
      }

      return {
        ...prev,
        bodyTemplate,
        variables:
          field === 'key'
            ? syncVariablesFromBody(bodyTemplate, variables)
            : variables,
      };
    });
  };

  const addVar = () => {
    const key = `campo_${form.variables.length + 1}`;
    const variables = [
      ...form.variables,
      { key, label: '', type: 'text', required: false, defaultValue: '', keyLocked: false },
    ];
    insertText(`{{${key}}}`, variables, { keepFocusOutside: true });
  };

  const removeVar = (idx) => {
    setForm((prev) => {
      const target = prev.variables[idx];
      const key = target?.key;
      const bodyTemplate = key ? stripKeyFromBody(prev.bodyTemplate, key) : prev.bodyTemplate;
      const variables = prev.variables.filter((_, i) => i !== idx);
      return {
        ...prev,
        bodyTemplate,
        variables: syncVariablesFromBody(bodyTemplate, variables),
      };
    });
  };

  const insertText = (snippet, variables = form.variables, { keepFocusOutside = false } = {}) => {
    const el = bodyRef.current;
    const restoreScroll = captureScroll(el);
    const { next, cursor } = insertAtCursor(selectionRef.current, form.bodyTemplate, snippet);
    selectionRef.current = { start: cursor, end: cursor };
    applyBody(next, variables);
    requestAnimationFrame(() => {
      const area = bodyRef.current;
      if (!area) return;
      if (!keepFocusOutside) {
        // Foca sem rolar a página e deixa o cursor logo depois do que foi inserido.
        area.focus({ preventScroll: true });
        area.setSelectionRange(cursor, cursor);
      }
      // A página fica onde estava; só o campo de texto acompanha o cursor, se precisar.
      restoreScroll();
      setTimeout(restoreScroll, 0);
    });
  };

  const insertPlaceholder = (key) => {
    if (!key) return;
    insertText(`{{${key}}}`);
  };

  const onBodyChange = (e) => {
    applyBody(e.target.value, form.variables);
  };

  return (
    <form className="admin-form" onSubmit={onSubmit}>
      <section className="nfse-card">
        <header className="nfse-card__header">
          <h3>{isEdit ? 'Editar modelo' : 'Novo modelo'}</h3>
        </header>
        <div className="nfse-card__body">
          <div className="admin-form-grid">
            <div className="admin-field" style={{ gridColumn: '1 / -1' }}>
              <label>Nome do modelo</label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
                placeholder="Ex.: Implantação e suporte de sistemas"
              />
            </div>
            <div className="admin-field" style={{ gridColumn: '1 / -1' }}>
              <label>Descrição</label>
              <input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Uso interno: quando usar este modelo"
              />
            </div>
            <div className="admin-field" style={{ gridColumn: '1 / -1' }}>
              <label>Tipo de modelo</label>
              <div className="tpl-kind" role="radiogroup" aria-label="Tipo de modelo">
                {[
                  ['contrato', 'Contrato', 'Enviado para assinatura eletrônica'],
                  ['proposta', 'Proposta', 'Enviada a interessados, com aceite online'],
                ].map(([key, label, hint]) => (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={(form.kind || 'contrato') === key}
                    className={`svc-billing-option${(form.kind || 'contrato') === key ? ' is-active' : ''}`}
                    onClick={() => setForm({ ...form, kind: key })}
                  >
                    <strong>{label}</strong>
                    <small>{hint}</small>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="nfse-card">
        <header className="nfse-card__header tpl-text-header">
          <h3>Texto do modelo</h3>
          <button
            type="button"
            className={`admin-btn admin-btn--sm ${previewOpen ? '' : 'admin-btn--secondary'} tpl-preview-btn`}
            onClick={() => setPreviewOpen((v) => !v)}
            aria-expanded={previewOpen}
          >
            {previewOpen ? 'Voltar a escrever' : 'Ver prévia'}
          </button>
        </header>
        <div className="nfse-card__body">
          <div className="tpl-block-shortcuts">
            <span className="tpl-block-shortcuts__label">Inserir bloco</span>
            <div className="tpl-block-shortcuts__list">
              {(form.kind === 'proposta' ? PROPOSAL_SHORTCUTS : BLOCK_SHORTCUTS).map((block) => (
                <button
                  key={block.id}
                  type="button"
                  className="admin-btn admin-btn--sm admin-btn--secondary"
                  onClick={() => insertText(block.snippet)}
                >
                  {block.label}
                </button>
              ))}
            </div>
          </div>
          {/\[SIGNATURES\][\s\S]*?\[\/SIGNATURES\]/i.test(form.bodyTemplate || '') && (
            <div className="admin-alert admin-alert--info tpl-sig-note">
              <span>
                A seção de assinaturas agora é automática: o contrato sai assinado eletronicamente, com as partes e o registro no
                final. O bloco de assinaturas deste texto é ignorado.
              </span>
              <button
                type="button"
                className="admin-btn admin-btn--sm"
                onClick={() => applyBody(String(form.bodyTemplate).replace(/\n*\[SIGNATURES\][\s\S]*?\[\/SIGNATURES\]\n*/gi, '\n\n').trim() + '\n')}
              >
                Remover bloco
              </button>
            </div>
          )}
          <div className="tpl-vars-bar">
            <span className="tpl-block-shortcuts__label">Atalhos</span>
            <div className="tpl-vars-bar__chips">
              {(QUICK_VARIABLES[form.kind === 'proposta' ? 'proposta' : 'contrato']).map(([key, label]) => (
                <button key={key} type="button" className="tpl-chip" title={`Insere {{${key}}}`} onClick={() => insertPlaceholder(key)}>
                  {label}
                </button>
              ))}
            </div>
            <button type="button" className="tpl-vars-btn" onClick={() => setVarsOpen(true)}>
              <span aria-hidden="true">{'{ }'}</span> Todas as variáveis
              <span className="tpl-vars-btn__count">{form.variables.length}</span>
            </button>
          </div>
          {varsOpen && (
            <TemplateVariablesModal
              kind={form.kind === 'proposta' ? 'proposta' : 'contrato'}
              variables={form.variables}
              onInsert={(key) => {
                setVarsOpen(false);
                insertPlaceholder(key);
              }}
              onUpdate={updateVar}
              onLockKey={(idx) =>
                setForm((prev) => {
                  const variables = [...prev.variables];
                  variables[idx] = { ...variables[idx], keyLocked: true };
                  return { ...prev, variables };
                })
              }
              onAdd={addVar}
              onRemove={removeVar}
              onClose={() => setVarsOpen(false)}
            />
          )}
          <div className={`tpl-workspace tpl-workspace--${previewOpen ? 'preview' : 'edit'}`}>
            <div className="admin-field tpl-workspace__editor">
              <textarea
                ref={bodyRef}
                rows={24}
                value={form.bodyTemplate}
                onChange={onBodyChange}
                onSelect={rememberSelection}
                onKeyUp={rememberSelection}
                onClick={rememberSelection}
                onBlur={rememberSelection}
                required
                placeholder="Escreva o texto ou use os atalhos acima"
              />
            </div>
            {previewOpen && (
              <div className="tpl-workspace__preview">
                <TemplatePreview
                  kind={form.kind === 'proposta' ? 'proposta' : 'contrato'}
                  bodyTemplate={form.bodyTemplate}
                  variables={form.variables}
                />
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="admin-form-actions">
        <button type="button" className="admin-btn admin-btn--secondary" onClick={onCancel} disabled={submitting}>
          Cancelar
        </button>
        <button type="submit" className="admin-btn" disabled={submitting}>
          {submitting ? 'Salvando...' : isEdit ? 'Salvar modelo' : 'Criar modelo'}
        </button>
      </div>
    </form>
  );
}
