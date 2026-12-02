# Scrypt v1 decisions

- A project is the billable unit; folders organize projects.
- Public registration creates client accounts only. The initial owner is bootstrapped via a private CLI command; additional admins are invited. Admin pages and APIs require role authorization and admins must enroll TOTP MFA.
- A project starts locked. A verified Paystack event unlocks outline generation; client approval starts drafting. Admin review and holds are optional.
- Topic-only projects are limited to Chapters 1–2 with default caps of 10,000 / 20,000 / 45,000 words for bachelor’s / master’s / PhD. Other scopes require project documents. Prices remain unset until configured by an admin.
- User documents are private and tenant-scoped. Deletion removes them from the client workspace and retains an admin-only compressed archive.
- Only supported claims are exported, each claim is labelled `CLIENT_DOC` or `LITERATURE`, and unsupported claims remain auditable. Provider URLs are not fetched as arbitrary URLs; this avoids SSRF and unreviewed reuse.
- The shared style profile is versioned. Calibration requires all three supplied files, reserves 15% of doc-a for holdout validation, and stores rules rather than source text. Only admin-accepted revisions can update the profile; client content does not train it.
- Local models run through Ollama; web and worker processes are separate. Secrets, storage, email, models, and payments are configured by environment.
- No AI-assistance disclosure appears in product copy, as explicitly requested.

