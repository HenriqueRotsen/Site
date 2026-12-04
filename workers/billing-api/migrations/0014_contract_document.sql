-- Documento completo congelado no envio (é o que o hash cobre e o que o cliente vê)
ALTER TABLE contracts ADD COLUMN document_html TEXT;
ALTER TABLE contracts ADD COLUMN title TEXT;

DROP TRIGGER IF EXISTS contracts_protect_signed_update;
CREATE TRIGGER contracts_protect_signed_update
BEFORE UPDATE ON contracts
WHEN OLD.signature_status = 'assinado'
  AND (
    NEW.document_html IS NOT OLD.document_html
    OR NEW.body_html IS NOT OLD.body_html
    OR NEW.body_text IS NOT OLD.body_text
    OR NEW.content_hash IS NOT OLD.content_hash
    OR NEW.issuer_signature_json IS NOT OLD.issuer_signature_json
    OR NEW.client_signature_json IS NOT OLD.client_signature_json
    OR NEW.evidence_hmac IS NOT OLD.evidence_hmac
    OR NEW.signature_status IS NOT OLD.signature_status
    OR NEW.number IS NOT OLD.number
    OR NEW.revision IS NOT OLD.revision
  )
BEGIN
  SELECT RAISE(ABORT, 'Contrato assinado não pode ser alterado.');
END;

-- Documento pendente de assinatura também não muda: alteração só via retificação (nova revisão, novo hash)
CREATE TRIGGER IF NOT EXISTS contracts_protect_pending_document
BEFORE UPDATE ON contracts
WHEN OLD.signature_status = 'pendente'
  AND NEW.revision = OLD.revision
  AND (NEW.document_html IS NOT OLD.document_html OR NEW.content_hash IS NOT OLD.content_hash)
BEGIN
  SELECT RAISE(ABORT, 'O documento enviado para assinatura não pode ser alterado.');
END;
