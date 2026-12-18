-- Hesaba bloke tutar kolonu
ALTER TABLE accounts
    ADD COLUMN held_amount BIGINT NOT NULL DEFAULT 0 CHECK (held_amount >= 0);

-- Provizyonlar
CREATE TABLE holds (
    id                UUID PRIMARY KEY,
    account_id        UUID NOT NULL REFERENCES accounts(id),   -- parası bloke edilen
    to_account_id     UUID NOT NULL REFERENCES accounts(id),   -- capture'da parayı alacak (ör. otel)
    amount            BIGINT NOT NULL CHECK (amount > 0),
    status            TEXT NOT NULL CHECK (status IN ('ACTIVE', 'CAPTURED', 'VOIDED', 'EXPIRED')),
    expires_at        TIMESTAMPTZ NOT NULL,
    capture_entry_id  UUID REFERENCES journal_entries(id),     -- capture edilince oluşan işlem
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Süresi dolan AKTİF provizyonları hızlı bulmak için kısmi index
CREATE INDEX idx_holds_active_expiry ON holds(expires_at) WHERE status = 'ACTIVE';