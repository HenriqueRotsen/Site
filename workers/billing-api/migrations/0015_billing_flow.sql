-- Fluxo: contrato assinado gera faturas automaticamente
ALTER TABLE invoices ADD COLUMN contract_id TEXT;
ALTER TABLE invoices ADD COLUMN kind TEXT NOT NULL DEFAULT 'avulsa';   -- avulsa | implantacao | recorrente
ALTER TABLE invoices ADD COLUMN billing_cycle INTEGER;                 -- nº da parcela recorrente (1, 2, ...)
ALTER TABLE invoices ADD COLUMN pix_auto INTEGER NOT NULL DEFAULT 0;   -- código Pix gerado pelo sistema
CREATE INDEX IF NOT EXISTS idx_invoices_contract ON invoices(contract_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_invoices_contract_cycle ON invoices(contract_id, kind, billing_cycle);

ALTER TABLE contracts ADD COLUMN billing_status TEXT;          -- NULL | ativo | pausado | encerrado
ALTER TABLE contracts ADD COLUMN next_billing_date TEXT;       -- vencimento da próxima mensalidade
ALTER TABLE contracts ADD COLUMN billing_cycles_done INTEGER NOT NULL DEFAULT 0;
ALTER TABLE contracts ADD COLUMN auto_send_invoices INTEGER NOT NULL DEFAULT 1;
CREATE INDEX IF NOT EXISTS idx_contracts_billing ON contracts(billing_status, next_billing_date);
