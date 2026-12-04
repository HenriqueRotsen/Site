-- Aceite de proposta confirmado por código enviado ao e-mail do interessado.
CREATE TABLE IF NOT EXISTS proposal_accept_otp (
  id TEXT PRIMARY KEY,
  proposal_id TEXT NOT NULL REFERENCES proposals(id),
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL,
  ip_address TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_proposal_accept_otp_proposal ON proposal_accept_otp(proposal_id);
