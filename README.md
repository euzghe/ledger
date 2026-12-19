<p align="center">
  <img src="docs/logo.svg" width="120" alt="Ledger logo">
</p>

<h1 align="center">Ledger</h1>

<p align="center">
  A double-entry payment engine that stays correct under concurrency, retries and failures.<br>
  Append-only ledger · Idempotent transfers · Authorization holds · Proven by concurrency tests
</p>

<p align="center">
  <a href="#design-decisions">Design</a> ·
  <a href="#proven-by-tests">Tests</a> ·
  <a href="#api">API</a> ·
  <a href="#usability--accessibility">Accessibility</a> ·
  <a href="#running-locally">Run locally</a>
</p>

<p align="center">
  <a href="https://github.com/euzghe/ledger/actions/workflows/ci.yml"><img src="https://github.com/euzghe/ledger/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/java-17-orange" alt="Java 17">
  <img src="https://img.shields.io/badge/spring%20boot-4.2-6DB33F" alt="Spring Boot 4.2">
  <img src="https://img.shields.io/badge/postgresql-17-336791" alt="PostgreSQL 17">
  <img src="https://img.shields.io/badge/tested%20with-Testcontainers-2496ED" alt="Testcontainers">
  <img src="https://img.shields.io/badge/lighthouse%20a11y-100-brightgreen" alt="Lighthouse accessibility 100">
</p>

---
Every money movement is an immutable journal entry whose postings always sum to zero. Balances are protected by row-level locks, retried requests are deduplicated with idempotency keys, and card-style **authorization holds** reserve funds that can later be captured, voided, or automatically expired.

![Demo: a confirmed transfer and an authorization hold that expires](docs/demo.gif)

## Features

- **Accounts** with balance, held amount and available balance
- **Deposits** and **transfers** recorded as balanced journal entries
- **Idempotent transfers** via the `Idempotency-Key` header
- **Authorization holds**: place → capture / void, with automatic expiry
- **Append-only ledger**: history can never be updated or deleted
- **RFC 9457 Problem Details** for all error responses
- **Bilingual, accessible dashboard** (English / Türkçe), Lighthouse accessibility score 100

## Tech Stack

**Backend:** Java 17 · Spring Boot 4 · Spring Data JPA / Hibernate 7 · PostgreSQL 17 · Flyway · Testcontainers · JUnit 5

**Frontend:** Next.js 16 · React · TypeScript · Tailwind CSS

**Infra:** Docker · GitHub Actions

## Design Decisions

| Problem | Solution |
|---|---|
| Money must never appear or disappear | Double-entry: every entry's postings sum to 0. Deposits come from a `SYSTEM` funding account, so the sum of **all** balances is always 0. |
| History must be tamper-proof | `journal_entries` and `postings` are append-only, enforced **twice**: PostgreSQL triggers reject `UPDATE`/`DELETE`, and entities are `@Immutable`. Mistakes are fixed with reversal entries. |
| Floating-point rounding errors | Amounts are stored as `BIGINT` minor units (1250 = 12.50 TRY). |
| Lost updates under concurrency | Accounts are locked with `SELECT … FOR UPDATE` inside one transaction. |
| Deadlocks between opposite transfers | Accounts are always locked in sorted-ID order; hold rows are always locked before accounts. |
| Client retries after a timeout charging twice | `Idempotency-Key` is stored in the **same transaction** as the transfer, with a SHA-256 hash of the request. Three layers: check before locking, re-check after locking, primary-key constraint as the final guard. Same key + different body → `422`. |
| Spending reserved money | `available = balance − held`. Placing a hold writes no postings; only **capture** moves money. |
| Expiring holds safely across multiple instances | A scheduled job claims one expired hold at a time with `FOR UPDATE SKIP LOCKED`. |
| Balance cache drifting from the ledger | Reconciliation check: each account's `balance` must equal `SUM(postings.amount)`. |

## Proven by Tests

All tests run against a real PostgreSQL in Docker (Testcontainers) on every push.

| Test | What it proves |
|---|---|
| `TransferConcurrencyTest` | 100 simultaneous 1 TRY transfers from a 50 TRY account → **exactly 50 succeed, 50 rejected**, no negative balance, ledger sums to 0, zero reconciliation mismatches. Removing the row lock makes this test fail (lost updates). |
| `IdempotencyTest` | 10 concurrent requests with the same key → **exactly one** journal entry, money moved once. |
| `HoldTest` | Capture and void racing on the same hold (repeated 10×) → **exactly one wins** every time; expired holds release funds without moving money. |

## Usability & Accessibility

The dashboard was designed with the dialogue principles of **ISO 9241-110** and the success criteria of **WCAG 2.2 AA** in mind. No formal certification is claimed: usability in the sense of ISO 9241-11 has to be measured with real users.

| Principle | How it shows up |
|---|---|
| Error tolerance | Input is validated before sending. Irreversible actions (transfer, capture, void) need an explicit confirmation step. A retry after a network error reuses the same idempotency key, so it can never charge twice. |
| Controllability | Every confirmation can be cancelled; switching tabs keeps what you typed. |
| Self-descriptiveness | Holds are explained in plain words (capture = charge, void = release); the sender's available balance is shown while you type. |
| Conformity with expectations | Language switcher (English / Türkçe); money and dates follow the selected locale (`₺40.00` / `₺40,00`). |
| Suitability for the task | Summary first: ledger health and balances sit above the forms. |

**Accessibility:** Lighthouse accessibility score **100**, plus manual keyboard testing · visible keyboard focus · WAI-ARIA tabs with arrow-key navigation · status messages announced to screen readers (`aria-live`) · AA colour contrast · `<html lang>` follows the selected language · tables scroll horizontally on small screens.

<details>
<summary>Full dashboard screenshot</summary>

![Dashboard](docs/dashboard.png)

</details>

Translations are type-checked: the Turkish dictionary is typed as `Record<Key, string>`, so a missing translation fails the build.

## API

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/accounts` | Open an account |
| `GET` | `/accounts/{id}` | Balance, held and available amount |
| `POST` | `/deposits` | Deposit funds |
| `POST` | `/transfers` | Transfer (requires `Idempotency-Key`) |
| `POST` | `/holds` | Place an authorization hold |
| `POST` | `/holds/{id}/capture` | Capture a hold (moves money) |
| `POST` | `/holds/{id}/void` | Release a hold |
| `GET` | `/holds` | 50 most recent holds |
| `GET` | `/holds/{id}` | Hold status |
| `GET` | `/accounts` | List all accounts |
| `GET` | `/entries` | 50 most recent journal entries with postings |
| `GET` | `/reconciliation` | Ledger health: balance vs. postings for every account |

Example:

```bash
curl -X POST localhost:8080/transfers \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: payment-001" \
  -d '{"fromAccountId":"…","toAccountId":"…","amount":1000,"description":"Rent"}'
```

## Running Locally

### Option A — backend in Docker (only Docker and Node needed)

```bash
docker build -t ledger-api .
docker compose --profile app up -d   # PostgreSQL + API on http://localhost:8080

cd frontend
npm install
npm run dev                          # dashboard on http://localhost:3000
```

The image is a multi-stage build: a JDK stage compiles the jar, and only a slim JRE stage ships. Tests are not run in the image; they run on every push in GitHub Actions.

### Option B — for development

Requirements: Java 17+, Node 20+, Docker

```bash
# Backend
docker compose up -d        # PostgreSQL on port 55432
./mvnw spring-boot:run      # API on http://localhost:8080
./mvnw test                 # full test suite (uses Testcontainers)

# Frontend (in a second terminal)
cd frontend
npm install
npm run dev                 # dashboard on http://localhost:3000
```

## Known Limitations

- `POST /deposits` does not yet accept an `Idempotency-Key` (transfers do).
- Locking the single `SYSTEM` funding account on every deposit makes it a hot row under heavy load; a production design would compute its balance from postings instead of caching it.

## Roadmap

- [x] Next.js dashboard: accounts, ledger view, transfers, holds, reconciliation status
- [x] English / Turkish UI, confirmation steps, WCAG 2.2 AA improvements
- [ ] Idempotent deposits
- [ ] Deployment
