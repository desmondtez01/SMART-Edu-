# e-Invoice (LHDN MyInvois) — status and go-live steps

**What works today (sandbox):** supplier profile, buyer TIN rules (general-public TIN `EI00000000010`), tax types,
UBL-style JSON built per bill, pre-submission validation, and a status lifecycle
(Submitted → Valid → Cancelled within 72 h) against a **local mock**. Nothing is sent to LHDN.
Code: `src/domain/einvoice.js` (builder, validator, `mockAdapter`, `liveAdapter` stub), UI in `src/features/billing/EinvoicePanel.jsx`.

**What is NOT done (needs you):**
1. Register for MyInvois and obtain a client id/secret (sandbox first) from the LHDN portal. Intermediary or taxpayer-ERP login both work.
2. Build a small server-side proxy (e.g. a Supabase Edge Function) that holds the secret, fetches the OAuth token and calls
   `POST /api/v1.0/documentsubmissions`, `GET /documents/{uuid}/details`, `PUT /documents/state/{uuid}/state`.
   **Never put the client secret in the web/mobile app.**
3. Implement `liveAdapter.submit/getStatus/cancel` to call that proxy, then select *Production* in e-Invoice settings.
4. Validate the JSON against LHDN's SDK (field names, MSIC and classification codes, state codes, digital signature requirement for
   the production version) — the layout here follows UBL 2.1 JSON v1.0 but is not certified.
5. Confirm with your accountant which invoices must be e-invoiced and whether consolidated invoices are needed for B2C.
