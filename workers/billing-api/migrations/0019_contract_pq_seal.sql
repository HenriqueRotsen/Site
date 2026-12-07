-- Selo pós-quântico (ML-DSA-65, NIST FIPS 204) do registro de assinaturas.
ALTER TABLE contracts ADD COLUMN pq_seal_json TEXT;

-- Contrato assinado: o selo pós-quântico também passa a ser imutável.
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
    OR NEW.pq_seal_json IS NOT OLD.pq_seal_json
    OR NEW.signature_status IS NOT OLD.signature_status
    OR NEW.number IS NOT OLD.number
    OR NEW.revision IS NOT OLD.revision
  )
BEGIN
  SELECT RAISE(ABORT, 'Contrato assinado não pode ser alterado.');
END;
