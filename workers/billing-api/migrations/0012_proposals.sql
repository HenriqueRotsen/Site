-- Modelos passam a ter tipo: contrato ou proposta
ALTER TABLE contract_templates ADD COLUMN kind TEXT NOT NULL DEFAULT 'contrato';
CREATE INDEX IF NOT EXISTS idx_contract_templates_kind ON contract_templates(kind, is_active);

-- Propostas comerciais enviadas a interessados (sem cadastro)
CREATE TABLE IF NOT EXISTS proposals (
  id TEXT PRIMARY KEY,
  number TEXT NOT NULL UNIQUE,
  template_id TEXT REFERENCES contract_templates(id),
  service_id TEXT REFERENCES services(id),
  status TEXT NOT NULL DEFAULT 'rascunho'
    CHECK (status IN ('rascunho', 'enviada', 'visualizada', 'aceita', 'recusada', 'cancelada')),
  title TEXT NOT NULL,
  prospect_name TEXT NOT NULL,            -- pessoa de contato
  prospect_company TEXT,                  -- empresa
  prospect_email TEXT NOT NULL,
  prospect_phone TEXT,
  logo_key TEXT,                          -- R2
  logo_type TEXT,
  body_text TEXT NOT NULL,                -- texto já preenchido
  variables_json TEXT,
  setup_fee_cents INTEGER NOT NULL DEFAULT 0,
  recurring_fee_cents INTEGER NOT NULL DEFAULT 0,
  recurring_period TEXT,
  valid_until TEXT,
  access_token_hash TEXT UNIQUE,
  sent_at TEXT,
  viewed_at TEXT,
  view_count INTEGER NOT NULL DEFAULT 0,
  accepted_at TEXT,
  acceptance_json TEXT,                   -- quem aceitou, IP, navegador, hash
  declined_at TEXT,
  decline_reason TEXT,
  client_id TEXT REFERENCES clients(id),
  contract_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_proposals_status ON proposals(status);
CREATE INDEX IF NOT EXISTS idx_proposals_created ON proposals(created_at);

CREATE TABLE IF NOT EXISTS proposal_sequences (
  year INTEGER PRIMARY KEY,
  last_number INTEGER NOT NULL DEFAULT 0
);
