-- Assinatura eletrônica de contratos
ALTER TABLE contracts ADD COLUMN signature_status TEXT;      -- NULL (só envio) | pendente | assinado | cancelado
ALTER TABLE contracts ADD COLUMN content_hash TEXT;          -- SHA-256 do documento congelado (body_html)
ALTER TABLE contracts ADD COLUMN issuer_signature_json TEXT;
ALTER TABLE contracts ADD COLUMN client_signature_json TEXT;
ALTER TABLE contracts ADD COLUMN evidence_hmac TEXT;         -- HMAC do servidor sobre hash + assinaturas
ALTER TABLE contracts ADD COLUMN sign_token_hash TEXT;
ALTER TABLE contracts ADD COLUMN sign_token_expires_at TEXT;
ALTER TABLE contracts ADD COLUMN signed_at TEXT;
ALTER TABLE contracts ADD COLUMN signed_pdf_key TEXT;
ALTER TABLE contracts ADD COLUMN signed_pdf_checksum TEXT;
ALTER TABLE contracts ADD COLUMN proposal_id TEXT;
ALTER TABLE contracts ADD COLUMN service_id TEXT;

CREATE INDEX IF NOT EXISTS idx_contracts_content_hash ON contracts(content_hash);
CREATE INDEX IF NOT EXISTS idx_contracts_signed_pdf ON contracts(signed_pdf_checksum);
CREATE UNIQUE INDEX IF NOT EXISTS idx_contracts_sign_token ON contracts(sign_token_hash);

-- Códigos de confirmação enviados ao e-mail de quem assina
CREATE TABLE IF NOT EXISTS contract_sign_otp (
  id TEXT PRIMARY KEY,
  contract_id TEXT NOT NULL REFERENCES contracts(id),
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL,
  ip_address TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_contract_sign_otp_contract ON contract_sign_otp(contract_id);

-- Contrato assinado não pode ser alterado nem apagado
CREATE TRIGGER IF NOT EXISTS contracts_protect_signed_update
BEFORE UPDATE ON contracts
WHEN OLD.signature_status = 'assinado'
  AND (
    NEW.body_html IS NOT OLD.body_html
    OR NEW.body_text IS NOT OLD.body_text
    OR NEW.content_hash IS NOT OLD.content_hash
    OR NEW.issuer_signature_json IS NOT OLD.issuer_signature_json
    OR NEW.client_signature_json IS NOT OLD.client_signature_json
    OR NEW.evidence_hmac IS NOT OLD.evidence_hmac
    OR NEW.signature_status IS NOT OLD.signature_status
  )
BEGIN
  SELECT RAISE(ABORT, 'Contrato assinado não pode ser alterado.');
END;

CREATE TRIGGER IF NOT EXISTS contracts_protect_signed_delete
BEFORE DELETE ON contracts
WHEN OLD.signature_status = 'assinado'
BEGIN
  SELECT RAISE(ABORT, 'Contrato assinado não pode ser apagado.');
END;
