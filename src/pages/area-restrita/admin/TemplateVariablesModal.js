import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const VAR_TYPES = [
  { value: 'text', label: 'Texto' },
  { value: 'textarea', label: 'Texto longo' },
  { value: 'date', label: 'Data' },
  { value: 'money', label: 'Dinheiro' },
  { value: 'number', label: 'Número' },
  { value: 'select', label: 'Lista' },
];
const TYPE_LABEL = Object.fromEntries(VAR_TYPES.map((t) => [t.value, t.label]));

/** Atalhos "curinga": as variáveis que quase todo modelo usa, sempre à mão. */
export const QUICK_VARIABLES = {
  contrato: [
    ['clientLegalName', 'Nome do cliente'],
    ['clientCnpj', 'CNPJ do cliente'],
    ['clientRepresentativeName', 'Representante'],
    ['clientRepresentativeCpf', 'CPF do representante'],
    ['contractDateFormatted', 'Data do contrato'],
    ['subscriptionFeeFormatted', 'Mensalidade'],
    ['issuerCivilName', 'Seu nome'],
  ],
  proposta: [
    ['prospectName', 'Nome do contato'],
    ['prospectCompany', 'Empresa'],
    ['serviceName', 'Serviço'],
    ['priceSummary', 'Investimento'],
    ['validUntil', 'Validade'],
  ],
};

/** Variáveis preenchidas pelo sistema, por tipo de modelo. */
export const AUTO_VARIABLE_GROUPS = {
  contrato: [
    {
      title: 'Contratada (seus dados)',
      items: [
        ['issuerName', 'Nome fantasia'],
        ['issuerLegalName', 'Nome empresarial'],
        ['issuerCivilName', 'Nome civil'],
        ['issuerCnpj', 'CNPJ'],
        ['issuerCpf', 'CPF do empresário'],
        ['issuerAddress', 'Endereço'],
        ['issuerCityUf', 'Cidade / UF'],
        ['issuerEmail', 'E-mail'],
        ['issuerPhone', 'Telefone'],
        ['issuerSite', 'Site'],
      ],
    },
    {
      title: 'Contratante (cliente)',
      items: [
        ['clientLegalName', 'Razão social'],
        ['clientTradeName', 'Nome fantasia'],
        ['clientCnpj', 'CNPJ'],
        ['clientAddress', 'Endereço completo'],
        ['clientZip', 'CEP'],
        ['clientCityUf', 'Cidade / UF'],
        ['clientEmail', 'E-mail'],
        ['clientPhone', 'Telefone'],
      ],
    },
    {
      title: 'Formatos prontos',
      items: [
        ['contractDateFormatted', 'Data do contrato (dd/mm/aaaa)'],
        ['contractDay', 'Dia do contrato'],
        ['contractMonthName', 'Mês por extenso'],
        ['contractYear', 'Ano'],
        ['startDateFormatted', 'Início da vigência (dd/mm/aaaa)'],
        ['implementationFeeFormatted', 'Implantação (R$)'],
        ['implementationFeeExtenso', 'Implantação por extenso'],
        ['subscriptionFeeFormatted', 'Mensalidade (R$)'],
        ['subscriptionFeeExtenso', 'Mensalidade por extenso'],
        ['firstMonthTotalFormatted', 'Total do 1º mês (R$)'],
        ['durationMonthsExtenso', 'Vigência por extenso'],
      ],
    },
  ],
  proposta: [
    {
      title: 'Interessado',
      items: [
        ['prospectName', 'Nome do contato'],
        ['prospectCompany', 'Empresa'],
      ],
    },
    {
      title: 'Serviço e valores',
      items: [
        ['serviceName', 'Serviço'],
        ['serviceDescription', 'Descrição do serviço'],
        ['serviceDeliverables', 'Entregas (lista)'],
        ['priceSummary', 'Resumo do investimento'],
        ['setupFee', 'Implantação / valor'],
        ['recurringFee', 'Mensalidade'],
        ['recurringPeriodLabel', 'Período da mensalidade'],
        ['deliveryWeeks', 'Prazo (semanas)'],
      ],
    },
    {
      title: 'Proposta',
      items: [
        ['proposalNumber', 'Número da proposta'],
        ['proposalDate', 'Data da proposta'],
        ['validUntil', 'Válida até'],
        ['issuerName', 'Seu nome'],
        ['issuerEmail', 'Seu e-mail'],
      ],
    },
  ],
};

function normalize(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

function VariableEditor({ variable, idx, onUpdate, onLockKey, onRemove, onDone }) {
  return (
    <div className="tvm-edit">
      <div className="tvm-edit__grid">
        <label className="tvm-field">
          <span>Rótulo (aparece no formulário)</span>
          <input autoFocus value={variable.label} onChange={(e) => onUpdate(idx, 'label', e.target.value)} placeholder="Ex.: Prazo de entrega" />
        </label>
        <label className="tvm-field">
          <span>Chave no texto</span>
          <input
            className="tvm-mono"
            value={variable.key}
            onChange={(e) => onUpdate(idx, 'key', e.target.value)}
            onBlur={() => onLockKey(idx)}
            spellCheck={false}
          />
        </label>
        <label className="tvm-field">
          <span>Valor padrão</span>
          <input value={variable.defaultValue || ''} onChange={(e) => onUpdate(idx, 'defaultValue', e.target.value)} placeholder="Opcional" />
        </label>
      </div>
      <div className="tvm-field">
        <span>Tipo</span>
        <div className="tvm-types" role="radiogroup" aria-label="Tipo">
          {VAR_TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={variable.type === t.value}
              className={variable.type === t.value ? 'is-active' : ''}
              onClick={() => onUpdate(idx, 'type', t.value)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      {variable.type === 'select' && (
        <label className="tvm-field">
          <span>Opções da lista (separadas por vírgula)</span>
          <input
            value={(variable.options || []).join(', ')}
            onChange={(e) =>
              onUpdate(
                idx,
                'options',
                e.target.value.split(',').map((o) => o.trim()).filter(Boolean)
              )
            }
            placeholder="mensal, trimestral, anual"
          />
        </label>
      )}
      <div className="tvm-edit__foot">
        <label className="tvm-switch">
          <input type="checkbox" checked={Boolean(variable.required)} onChange={(e) => onUpdate(idx, 'required', e.target.checked)} />
          <span className="tvm-switch__track" aria-hidden="true" />
          Obrigatória ao enviar
        </label>
        <div className="tvm-edit__actions">
          <button type="button" className="admin-btn admin-btn--sm admin-btn--danger" onClick={() => onRemove(idx)}>
            Remover
          </button>
          <button type="button" className="admin-btn admin-btn--sm" onClick={onDone}>
            Pronto
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Pop-up de variáveis do modelo: busca, variáveis do modelo (editáveis) e automáticas.
 * Clicar em "Inserir" coloca {{chave}} onde está o cursor do texto.
 */
export function TemplateVariablesModal({ kind = 'contrato', variables, onInsert, onUpdate, onLockKey, onAdd, onRemove, onClose }) {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('modelo');
  const [editing, setEditing] = useState(null);
  const searchRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && (editing !== null ? setEditing(null) : onClose());
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    searchRef.current?.focus();
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose, editing]);

  const q = normalize(query);
  const groups = [
    { title: 'Mais usadas', items: QUICK_VARIABLES[kind] || QUICK_VARIABLES.contrato },
    ...(AUTO_VARIABLE_GROUPS[kind] || AUTO_VARIABLE_GROUPS.contrato),
  ];
  const own = useMemo(
    () =>
      variables
        .map((v, idx) => ({ ...v, idx }))
        .filter((v) => !q || normalize(`${v.label} ${v.key}`).includes(q)),
    [variables, q]
  );
  const autoFiltered = groups
    .map((g) => ({ ...g, items: g.items.filter(([key, label]) => !q || normalize(`${label} ${key}`).includes(q)) }))
    .filter((g) => g.items.length);
  const autoCount = groups.slice(1).reduce((n, g) => n + g.items.length, 0);
  const pending = variables.filter((v) => !String(v.label || '').trim()).length;

  // Com busca, mostra os dois grupos juntos
  const showOwn = q || tab === 'modelo';
  const showAuto = q || tab === 'auto';

  const addNew = () => {
    setQuery('');
    setTab('modelo');
    onAdd();
    setEditing(variables.length);
  };

  return createPortal(
    <div className="tvm-overlay" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="tvm" role="dialog" aria-modal="true" aria-label="Variáveis do modelo">
        <header className="tvm__head">
          <div>
            <h2>Variáveis</h2>
            <p>Clique em inserir para colocar a variável onde está o cursor no texto.</p>
          </div>
          <button type="button" className="tvm__close" onClick={onClose} aria-label="Fechar">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </header>

        <div className="tvm__tools">
          <label className="tvm-search">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input ref={searchRef} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar variável por nome ou chave…" />
          </label>
          {!q && (
            <div className="tvm-tabs" role="tablist">
              <button type="button" role="tab" aria-selected={tab === 'modelo'} className={tab === 'modelo' ? 'is-active' : ''} onClick={() => setTab('modelo')}>
                Deste modelo <span>{variables.length}</span>
              </button>
              <button type="button" role="tab" aria-selected={tab === 'auto'} className={tab === 'auto' ? 'is-active' : ''} onClick={() => setTab('auto')}>
                Automáticas <span>{autoCount}</span>
              </button>
            </div>
          )}
        </div>

        <div className="tvm__body">
          {showOwn && (
            <section className="tvm-group">
              {q && <h3 className="tvm-group__title">Deste modelo</h3>}
              {!q && (
                <p className="tvm-group__hint">
                  Campos que você preenche ao enviar o {kind === 'proposta' ? 'proposta' : 'contrato'}.
                  {pending ? ` ${pending} sem rótulo.` : ''}
                </p>
              )}
              {own.length === 0 ? (
                <p className="tvm-empty">{q ? 'Nenhuma variável do modelo encontrada.' : 'Este modelo ainda não tem variáveis próprias.'}</p>
              ) : (
                <ul className="tvm-list">
                  {own.map((v) => (
                    <li key={`${v.key}-${v.idx}`} className={`tvm-item${editing === v.idx ? ' is-editing' : ''}`}>
                      <div className="tvm-item__row">
                        <button type="button" className="tvm-item__main" onClick={() => setEditing(editing === v.idx ? null : v.idx)}>
                          <strong>{v.label || <em>Sem rótulo</em>}</strong>
                          <code>{`{{${v.key}}}`}</code>
                        </button>
                        <span className="tvm-item__meta">
                          <span className="tvm-tag">{TYPE_LABEL[v.type] || 'Texto'}</span>
                          {v.required && <span className="tvm-tag tvm-tag--req">Obrigatória</span>}
                        </span>
                        <button type="button" className="admin-btn admin-btn--sm" onClick={() => onInsert(v.key)}>
                          Inserir
                        </button>
                      </div>
                      {editing === v.idx && (
                        <VariableEditor
                          variable={variables[v.idx]}
                          idx={v.idx}
                          onUpdate={onUpdate}
                          onLockKey={onLockKey}
                          onRemove={(i) => {
                            setEditing(null);
                            onRemove(i);
                          }}
                          onDone={() => setEditing(null)}
                        />
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {!q && (
                <button type="button" className="tvm-add" onClick={addNew}>
                  + Nova variável
                </button>
              )}
            </section>
          )}

          {showAuto &&
            autoFiltered.map((group) => (
              <section key={group.title} className="tvm-group">
                <h3 className="tvm-group__title">{group.title}</h3>
                <ul className="tvm-chips">
                  {group.items.map(([key, label]) => (
                    <li key={key}>
                      <button type="button" className="tvm-chip" onClick={() => onInsert(key)} title={`Inserir {{${key}}}`}>
                        <span>{label}</span>
                        <code>{key}</code>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          {showAuto && q && autoFiltered.length === 0 && <p className="tvm-empty">Nenhuma variável automática encontrada.</p>}
        </div>
      </div>
    </div>,
    document.body
  );
}
