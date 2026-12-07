-- Fatura sem NFS-e por decisão do emissor ("dispensar NFS-e"): some da lista de pendências.
ALTER TABLE invoices ADD COLUMN nfse_waived_at TEXT;
ALTER TABLE invoices ADD COLUMN nfse_waived_reason TEXT;
