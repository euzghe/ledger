CREATE TABLE idempotency_keys (
    key           TEXT PRIMARY KEY,           -- istemcinin gönderdiği anahtar
    request_hash  TEXT NOT NULL,              -- isteğin parmak izi (SHA-256)
    entry_id      UUID NOT NULL REFERENCES journal_entries(id),  -- oluşan işlem
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);