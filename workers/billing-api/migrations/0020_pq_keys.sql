-- Chaves públicas do selo pós-quântico já usadas: contratos selados continuam verificáveis
-- mesmo após troca da semente (rotação de chave).
CREATE TABLE IF NOT EXISTS pq_keys (
  key_id TEXT PRIMARY KEY,
  algorithm TEXT NOT NULL,
  public_key TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Registro de chave não se altera nem se apaga.
CREATE TRIGGER IF NOT EXISTS pq_keys_immutable_update
BEFORE UPDATE ON pq_keys
BEGIN
  SELECT RAISE(ABORT, 'Chave pública registrada não pode ser alterada.');
END;

CREATE TRIGGER IF NOT EXISTS pq_keys_immutable_delete
BEFORE DELETE ON pq_keys
BEGIN
  SELECT RAISE(ABORT, 'Chave pública registrada não pode ser apagada.');
END;
