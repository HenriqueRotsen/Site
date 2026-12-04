// Modelos de proposta criados automaticamente (kind = 'proposta').
// Marcação: linhas com "# " viram seções, "- " viram itens de lista, linha em branco separa parágrafos.
// As variáveis de sistema (PROPOSAL_SYSTEM_VARIABLES) são preenchidas a partir da proposta e do serviço.

export const PROPOSAL_SYSTEM_VARIABLES = [
  { key: 'prospectName', label: 'Nome do contato' },
  { key: 'prospectCompany', label: 'Empresa' },
  { key: 'proposalNumber', label: 'Número da proposta' },
  { key: 'proposalDate', label: 'Data da proposta' },
  { key: 'validUntil', label: 'Válida até' },
  { key: 'serviceName', label: 'Serviço' },
  { key: 'serviceDescription', label: 'Descrição do serviço' },
  { key: 'serviceDeliverables', label: 'Entregas (lista)' },
  { key: 'setupFee', label: 'Valor de implantação / único' },
  { key: 'recurringFee', label: 'Mensalidade' },
  { key: 'recurringPeriodLabel', label: 'Período da mensalidade' },
  { key: 'priceSummary', label: 'Resumo do investimento' },
  { key: 'deliveryWeeks', label: 'Prazo (semanas)' },
  { key: 'issuerName', label: 'Seu nome' },
  { key: 'issuerEmail', label: 'Seu e-mail' },
];

export const PROPOSAL_SYSTEM_KEYS = new Set(PROPOSAL_SYSTEM_VARIABLES.map((v) => v.key));

export const PROPOSAL_TEMPLATE_SEEDS = [
  {
    id: 'tpl-proposta-sistema',
    name: 'Proposta · Sistema sob medida',
    description: 'Para sistemas, plataformas e áreas de cliente com implantação e mensalidade.',
    variables: [
      { key: 'diagnostico', label: 'Diagnóstico (o problema do cliente)', type: 'textarea', required: true, defaultValue: '' },
      { key: 'objetivo', label: 'Objetivo do projeto', type: 'textarea', required: false, defaultValue: '' },
    ],
    bodyTemplate: `Olá, {{prospectName}}!

Obrigado pela conversa. Preparei esta proposta para a {{prospectCompany}} com base no que você me contou.

# O desafio
{{diagnostico}}

# A solução
{{serviceDescription}}

{{objetivo}}

# O que está incluído
{{serviceDeliverables}}

# Segurança desde a base
- Acesso por perfil, com permissões para cada pessoa da equipe
- Login com verificação em duas etapas e registro de auditoria
- Dados protegidos e cuidado com a LGPD

# Investimento
{{priceSummary}}

# Prazo
Entrega estimada em {{deliveryWeeks}} semanas a partir da assinatura do contrato, com entregas parciais para você acompanhar.

# Próximos passos
- Você aceita a proposta por este link
- Envio o contrato para assinatura eletrônica
- Começamos com a reunião de levantamento

Proposta válida até {{validUntil}}.

{{issuerName}}`,
  },
  {
    id: 'tpl-proposta-projeto',
    name: 'Proposta · Projeto com valor fechado',
    description: 'Para sites, lojas e projetos pontuais pagos uma única vez.',
    variables: [
      { key: 'contexto', label: 'Contexto do projeto', type: 'textarea', required: true, defaultValue: '' },
      { key: 'formaPagamento', label: 'Forma de pagamento', type: 'text', required: false, defaultValue: '50% na assinatura e 50% na entrega, via Pix' },
    ],
    bodyTemplate: `Olá, {{prospectName}}!

Segue a proposta para {{serviceName}} da {{prospectCompany}}.

# Contexto
{{contexto}}

# Escopo
{{serviceDescription}}

# Entregas
{{serviceDeliverables}}

# Investimento
{{priceSummary}}

Forma de pagamento: {{formaPagamento}}.

# Prazo
{{deliveryWeeks}} semanas a partir da assinatura do contrato.

Proposta válida até {{validUntil}}.

{{issuerName}}`,
  },
];
