-- Catálogo de serviços e preços (usado em propostas, contratos e faturas)
CREATE TABLE IF NOT EXISTS services (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT,
  description TEXT,
  deliverables TEXT,                      -- um item por linha
  billing_type TEXT NOT NULL DEFAULT 'recorrente' CHECK (billing_type IN ('recorrente', 'unico')),
  setup_fee_cents INTEGER NOT NULL DEFAULT 0,      -- implantação ou valor único
  recurring_fee_cents INTEGER NOT NULL DEFAULT 0,  -- mensalidade/assinatura
  recurring_period TEXT CHECK (recurring_period IN ('mensal', 'trimestral', 'semestral', 'anual')),
  delivery_weeks INTEGER,
  contract_template_id TEXT REFERENCES contract_templates(id),
  proposal_template_id TEXT REFERENCES contract_templates(id),
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_services_active ON services(is_active, sort_order);
