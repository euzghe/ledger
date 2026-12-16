-- 1) Her para hareketi bir journal entry
CREATE TABLE journal_entries (
    id          UUID PRIMARY KEY,
    type        TEXT NOT NULL CHECK (type IN ('DEPOSIT', 'TRANSFER', 'CAPTURE', 'REVERSAL')),
    description TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2) Entry'nin altındaki hesap hareketleri (+ para girer, - para çıkar)
CREATE TABLE postings (
    id          BIGSERIAL PRIMARY KEY,
    entry_id    UUID NOT NULL REFERENCES journal_entries(id),
    account_id  UUID NOT NULL REFERENCES accounts(id),
    amount      BIGINT NOT NULL CHECK (amount <> 0),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_postings_account_id ON postings(account_id);
CREATE INDEX idx_postings_entry_id   ON postings(entry_id);

-- 3) Defter değiştirilemez: UPDATE ve DELETE yasak
CREATE FUNCTION forbid_mutation() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION '% is append-only', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER journal_entries_append_only
    BEFORE UPDATE OR DELETE ON journal_entries
    FOR EACH ROW EXECUTE FUNCTION forbid_mutation();

CREATE TRIGGER postings_append_only
    BEFORE UPDATE OR DELETE ON postings
    FOR EACH ROW EXECUTE FUNCTION forbid_mutation();

-- 4) Dışarıdan gelen paranın kaynağı olan sistem hesabı
INSERT INTO accounts (id, name, currency, kind)
VALUES ('00000000-0000-0000-0000-000000000001', 'External Funding', 'TRY', 'SYSTEM');