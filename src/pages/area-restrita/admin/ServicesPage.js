import React, { useCallback, useEffect, useState } from 'react';
import { billingApi } from '../../../api/billing';
import { AdminPageHeader } from './AdminShell';
import { MoneyInput, PERIOD_LABELS, describePrice } from './money';
import '../../../styles/AdminPages.css';

const EMPTY = {
  name: '',
  category: '',
  description: '',
  deliverables: '',
  billingType: 'recorrente',
  setupFeeCents: 0,
  recurringFeeCents: 0,
  recurringPeriod: 'mensal',
  deliveryWeeks: '',
  contractTemplateId: '',
  proposalTemplateId: '',
};

/** Catálogo de serviços e preços: base para propostas, contratos e faturas. */
export function ServicesPage() {
  const [services, setServices] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState(null); // null = lista; {} = novo; {id..} = edição
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [data, tpl] = await Promise.all([
        billingApi.listServices(true),
        billingApi.listContractTemplates({ active: '1' }).catch(() => ({ templates: [] })),
      ]);
      setServices(data.services || []);
      setTemplates(tpl.templates || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openForm = (service) => {
    setError('');
    setMessage('');
    setEditing(service || {});
    setForm(
      service
        ? {
            ...EMPTY,
            ...service,
            deliveryWeeks: service.deliveryWeeks ?? '',
            contractTemplateId: service.contractTemplateId || '',
            proposalTemplateId: service.proposalTemplateId || '',
            recurringPeriod: service.recurringPeriod || 'mensal',
          }
        : EMPTY
    );
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editing?.id) await billingApi.updateService(editing.id, form);
      else await billingApi.createService(form);
      setMessage(editing?.id ? 'Serviço atualizado.' : 'Serviço criado.');
      setEditing(null);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const archive = async (service) => {
    if (!window.confirm(`Arquivar "${service.name}"? Ele deixa de aparecer em novas propostas e faturas.`)) return;
    try {
      await billingApi.archiveService(service.id);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const restore = async (service) => {
    try {
      await billingApi.restoreService(service.id);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const contractTemplates = templates.filter((t) => (t.kind || 'contrato') === 'contrato');
  const proposalTemplates = templates.filter((t) => t.kind === 'proposta');
  const visible = services.filter((s) => (showArchived ? !s.isActive : s.isActive));

  if (editing) {
    return (
      <>
        <AdminPageHeader
          title={editing.id ? 'Editar serviço' : 'Novo serviço'}
          subtitle="Preço e descrição usados em propostas, contratos e faturas"
          action={
            <button type="button" className="admin-btn admin-btn--secondary" onClick={() => setEditing(null)}>
              Voltar
            </button>
          }
        />
        {error && <div className="admin-alert admin-alert--error">{error}</div>}
        <div className="admin-panel">
          <form className="admin-form" onSubmit={save}>
            <div className="admin-form-section">
              <h3>Serviço</h3>
              <div className="admin-form-grid">
                <div className="admin-field">
                  <label htmlFor="svc-name">Nome</label>
                  <input id="svc-name" value={form.name} onChange={(e) => set('name')(e.target.value)} placeholder="Ex.: Sistema de gestão sob medida" required />
                </div>
                <div className="admin-field">
                  <label htmlFor="svc-cat">Categoria</label>
                  <input id="svc-cat" value={form.category} onChange={(e) => set('category')(e.target.value)} placeholder="Ex.: Sistemas, Sites, Segurança" list="svc-categories" />
                  <datalist id="svc-categories">
                    {['Sistemas', 'Sites e lojas', 'Segurança', 'Dados e IA', 'Consultoria', 'Suporte'].map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
              </div>
              <div className="admin-field">
                <label htmlFor="svc-desc">Descrição</label>
                <textarea id="svc-desc" rows={3} value={form.description} onChange={(e) => set('description')(e.target.value)} placeholder="Resumo que aparece na proposta" />
              </div>
              <div className="admin-field">
                <label htmlFor="svc-deliv">Entregas incluídas (uma por linha)</label>
                <textarea id="svc-deliv" rows={5} value={form.deliverables} onChange={(e) => set('deliverables')(e.target.value)} placeholder={'Levantamento de requisitos\nDesenvolvimento e testes\nTreinamento da equipe'} />
              </div>
            </div>

            <div className="admin-form-section">
              <h3>Cobrança</h3>
              <div className="svc-billing-toggle" role="radiogroup" aria-label="Tipo de cobrança">
                {[
                  ['recorrente', 'Recorrente', 'Implantação opcional + mensalidade'],
                  ['unico', 'Valor único', 'Projeto fechado, pago uma vez'],
                ].map(([key, label, hint]) => (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={form.billingType === key}
                    className={`svc-billing-option${form.billingType === key ? ' is-active' : ''}`}
                    onClick={() => set('billingType')(key)}
                  >
                    <strong>{label}</strong>
                    <small>{hint}</small>
                  </button>
                ))}
              </div>
              <div className="admin-form-grid">
                <div className="admin-field">
                  <label htmlFor="svc-setup">{form.billingType === 'unico' ? 'Valor do serviço' : 'Implantação (opcional)'}</label>
                  <MoneyInput id="svc-setup" value={form.setupFeeCents} onChange={set('setupFeeCents')} />
                </div>
                {form.billingType === 'recorrente' && (
                  <>
                    <div className="admin-field">
                      <label htmlFor="svc-rec">Mensalidade / assinatura</label>
                      <MoneyInput id="svc-rec" value={form.recurringFeeCents} onChange={set('recurringFeeCents')} />
                    </div>
                    <div className="admin-field">
                      <label htmlFor="svc-period">Período</label>
                      <select id="svc-period" value={form.recurringPeriod} onChange={(e) => set('recurringPeriod')(e.target.value)}>
                        {Object.entries(PERIOD_LABELS).map(([key, p]) => (
                          <option key={key} value={key}>{p.label}</option>
                        ))}
                      </select>
                    </div>
                  </>
                )}
                <div className="admin-field">
                  <label htmlFor="svc-weeks">Prazo de entrega (semanas)</label>
                  <input id="svc-weeks" type="number" min="1" value={form.deliveryWeeks} onChange={(e) => set('deliveryWeeks')(e.target.value)} placeholder="Opcional" />
                </div>
              </div>
              <p className="admin-field-hint">Preço exibido: <strong>{describePrice(form)}</strong></p>
            </div>

            <div className="admin-form-section">
              <h3>Modelos padrão</h3>
              <div className="admin-form-grid">
                <div className="admin-field">
                  <label htmlFor="svc-prop-tpl">Modelo de proposta</label>
                  <select id="svc-prop-tpl" value={form.proposalTemplateId} onChange={(e) => set('proposalTemplateId')(e.target.value)}>
                    <option value="">Escolher na hora</option>
                    {proposalTemplates.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </div>
                <div className="admin-field">
                  <label htmlFor="svc-ct-tpl">Modelo de contrato</label>
                  <select id="svc-ct-tpl" value={form.contractTemplateId} onChange={(e) => set('contractTemplateId')(e.target.value)}>
                    <option value="">Escolher na hora</option>
                    {contractTemplates.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <p className="admin-field-hint">Quando uma proposta deste serviço é aceita, o rascunho de contrato usa o modelo escolhido aqui.</p>
            </div>

            <div className="admin-form-actions">
              <button type="submit" className="admin-btn" disabled={saving}>
                {saving ? 'Salvando…' : editing.id ? 'Salvar alterações' : 'Criar serviço'}
              </button>
            </div>
          </form>
        </div>
      </>
    );
  }

  return (
    <>
      <AdminPageHeader
        title="Serviços e preços"
        subtitle="O que você oferece, com valores prontos para propostas, contratos e faturas"
        action={
          <button type="button" className="admin-btn" onClick={() => openForm(null)}>
            Novo serviço
          </button>
        }
      />
      {error && <div className="admin-alert admin-alert--error">{error}</div>}
      {message && <div className="admin-alert admin-alert--success">{message}</div>}

      <div className="svc-filter">
        <button type="button" className={!showArchived ? 'is-active' : ''} onClick={() => setShowArchived(false)}>
          Ativos ({services.filter((s) => s.isActive).length})
        </button>
        <button type="button" className={showArchived ? 'is-active' : ''} onClick={() => setShowArchived(true)}>
          Arquivados ({services.filter((s) => !s.isActive).length})
        </button>
      </div>

      {loading ? (
        <p className="admin-muted">Carregando…</p>
      ) : visible.length === 0 ? (
        <div className="admin-panel svc-empty">
          <p>{showArchived ? 'Nenhum serviço arquivado.' : 'Nenhum serviço cadastrado ainda.'}</p>
          {!showArchived && (
            <button type="button" className="admin-btn" onClick={() => openForm(null)}>
              Cadastrar o primeiro serviço
            </button>
          )}
        </div>
      ) : (
        <div className="svc-grid">
          {visible.map((service) => (
            <article key={service.id} className={`svc-card${service.isActive ? '' : ' is-archived'}`}>
              <div className="svc-card__top">
                {service.category && <span className="svc-card__cat">{service.category}</span>}
                <span className={`svc-card__type svc-card__type--${service.billingType}`}>
                  {service.billingType === 'unico' ? 'Valor único' : PERIOD_LABELS[service.recurringPeriod || 'mensal']?.label}
                </span>
              </div>
              <h3 className="svc-card__name">{service.name}</h3>
              {service.description && <p className="svc-card__desc">{service.description}</p>}
              <p className="svc-card__price">{describePrice(service)}</p>
              {service.deliverables && (
                <ul className="svc-card__deliv">
                  {service.deliverables.split('\n').filter(Boolean).slice(0, 4).map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
              <div className="svc-card__actions">
                {service.isActive ? (
                  <>
                    <button type="button" className="admin-btn admin-btn--sm admin-btn--secondary" onClick={() => openForm(service)}>
                      Editar
                    </button>
                    <button type="button" className="admin-btn admin-btn--sm admin-btn--secondary" onClick={() => archive(service)}>
                      Arquivar
                    </button>
                  </>
                ) : (
                  <button type="button" className="admin-btn admin-btn--sm" onClick={() => restore(service)}>
                    Reativar
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
