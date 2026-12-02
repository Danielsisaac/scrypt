# Scrypt v1

Scrypt is a multi-page dissertation workspace with client folders/projects, Paystack checkout, evidence-grounded drafting, admin controls, and editable DOCX/PDF exports. The web app and BullMQ worker are separate processes.

## Local setup

Requirements: Node.js 22+, npm, and Docker Desktop with Compose. Ollama and LibreOffice are provided by Compose. On Windows, run these commands in PowerShell.

1. Copy `.env.example` to `.env`; replace `AUTH_SECRET` with a random value of at least 32 characters and `ADMIN_BOOTSTRAP_TOKEN` with a one-time random token. Leave payment keys blank to disable checkout until Paystack test keys are configured.
2. Start dependencies and app: `docker compose up --build`.
3. In another terminal, initialize the database: `docker compose exec web npx prisma migrate deploy`, then `docker compose exec web npm run db:seed`.
4. Pull local models: `docker compose exec ollama ollama pull qwen3:8b` and `docker compose exec ollama ollama pull nomic-embed-text`.
5. Open http://localhost:3000. Email previews are available at http://localhost:8025; MinIO console at http://localhost:9001.
6. Create the owner using `docker compose exec web npm run admin:bootstrap`. The command checks the private bootstrap token, asks for a verified email and password interactively, and enables first-login MFA enrollment. No default password or public admin-registration path exists.

For direct local Node development, start Postgres/Redis/MinIO/Mailpit/Ollama with Compose, set local service URLs in `.env`, run `npm.cmd install`, `npm.cmd run db:deploy`, `npm.cmd run db:seed`, then run `npm.cmd run dev` and `npm.cmd run worker` in separate terminals. `npm.cmd run style:calibrate` reads the three supplied calibration DOCX files and fails if any are absent or unreadable.

## Operating flow

- Public signup always creates a client. Verify the emailed link, then log in separately. Admin login routes to `/admin`; every admin API independently checks role and MFA.
- Login includes a password recovery flow: request a single-use email link, choose and confirm a new password, then return to the home page to log in. Configure the existing `APP_URL` and mail settings so reset links reach users.
- The owner invites further admins from the dashboard. Do not expose the bootstrap token or `.env`.
- Admins configure package prices and caps before checkout can be enabled. A project remains locked until a verified Paystack webhook (or server-side Paystack transaction verification) confirms amount and currency. Configure Paystack webhook URL as `/api/payments/paystack/webhook`.
- Client outline approval starts drafting. Documents, claim support, source metadata, review actions, and job progress are retained in the audit trail.
- Deleted client projects leave the workspace and remain in a compressed admin-only archive.

## Configuration

See `.env.example`. Paystack uses `PAYSTACK_SECRET_KEY` and `PAYSTACK_PUBLIC_KEY`; never expose the secret key in client code. Production must use HTTPS, a strong `AUTH_SECRET`, private object storage, a managed database/Redis, real SMTP, backups, and provider-specific webhook secrets. `CORE_LICENSE_APPROVED` defaults to false: obtain explicit permission for a paid/restricted service before enabling the CORE adapter. Review `docs/sources.md` before enabling external providers; quotas, fees, and licenses can change.

The style contract is calibrated from `calibration/doc-a-human.docx`, `doc-b-humanized.docx`, and `doc-c-ai-original.docx`. A held-out portion of doc-a is reserved for validation. Only admin-accepted revisions may produce a new shared profile version; client text is not training data.

Completed manuscript sections are rewritten server-side before display and export using the local Ollama writer model configured by `OLLAMA_BASE_URL` and `OLLAMA_WRITER_MODEL`. Users can choose a tone, intensity, and candidate; their selection is saved with the section and used for later exports. Rewriting requires Ollama to be running; if it is unavailable, the original section remains available with a notice.

## Checks

`npm.cmd run typecheck`, `npm.cmd test`, and `npm.cmd run build`. Local end-to-end exercise: signup → verification in Mailpit → separate login → create folder/project → upload documents → Paystack test checkout → webhook confirmation → edit/approve outline → wait for worker → inspect evidence and audit trail → download DOCX/PDF. Test payment events through Paystack test mode; never fabricate production webhook signatures.

Deployment notes and provider requirements: `docs/sources.md`, `docs/decisions.md`, and `docs/style-contract-schema.json`.
