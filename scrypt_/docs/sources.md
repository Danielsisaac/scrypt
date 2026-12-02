# External source and payment notes

Reviewed 2026-10-28. Provider terms and limits change; verify them before production launch.

## Payments

- Paystack international card acceptance: https://support.paystack.com/en/articles/2130690. Nigerian business accounts must be enabled for international payments. USD settlement eligibility currently requires an eligible Zenith USD domiciliary account; confirm with Paystack before advertising USD payouts.
- Paystack pricing: https://paystack.com/pricing?q=%2Fpricing. The published international card rates currently state 3.9% + NGN 100 on NGN charges and 3.9% on USD charges. Fees and eligibility can change.
- Production activation requires merchant KYC, live API keys, webhook configuration, currency settings, and a verified settlement account. Local development uses test mode.

## Literature services

| Service | Current implementation / operational note | Terms / source |
| --- | --- | --- |
| OpenAlex | Metadata and abstracts; optional API key and polite contact email. Apply publication-year filter before ranking. | https://help.openalex.org/api/authentication/ |
| Crossref | DOI metadata and DOI existence verification. Configure `CROSSREF_MAILTO`; respect live rate-limit headers. | https://www.crossref.org/documentation/retrieve-metadata/rest-api/access-and-authentication/ |
| Semantic Scholar | Metadata and abstracts; optional API key. Introductory access is rate limited (commonly 1 request/sec). | https://www.semanticscholar.org/product/api |
| Europe PMC | Metadata, abstracts, and licensed full-text XML from its own service. Full text is used only when the record declares a reusable license; check article-level license. | https://dev.europepmc.org/RestfulWebService |
| PubMed / NCBI E-utilities | Metadata and abstracts, not presumed reusable full text. Configure `NCBI_TOOL`, `NCBI_EMAIL`, optionally `NCBI_API_KEY`; default limit 3 requests/sec without a key, up to 10 with a key. | https://www.ncbi.nlm.nih.gov/books/NBK25497/ and https://www.ncbi.nlm.nih.gov/home/about/policies/ |
| Unpaywall | DOI-based OA location discovery; requires `UNPAYWALL_EMAIL`, documented limit 100,000 requests/day. Scrypt stores links/license metadata and does not fetch arbitrary supplied URLs. | https://unpaywall.org/api |
| arXiv | Metadata and abstracts only; worker spaces API calls by at least 3 seconds. Do not download or retain eprints without permission. Display acknowledgement below. | https://github.com/arXiv/arxiv-docs/blob/develop/source/help/api/user-manual.md |
| CORE | Adapter is disabled unless both `CORE_API_KEY` and `CORE_LICENSE_APPROVED=true` are configured. Obtain written permission for a monetized or restricted service before enabling. | https://core.ac.uk/services/api and https://core.ac.uk/terms |

### Notices

NCBI resources are provided subject to NCBI policies; Scrypt does not imply NCBI endorsement. Article abstracts and full text may have copyright or license restrictions. The user must provide project files they have rights to use. arXiv acknowledgement: “Thank you to arXiv for use of its open access interoperability.”

