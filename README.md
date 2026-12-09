# Safekeeping Live

Current project: private source repository and owner-protected Supabase backend. Website deployment and first user login pending. Database schema already applied; do not rerun it. The frontend is configured with the project's publishable key only. Private seed and user uploads are excluded from Git.

Optional workflow templates are in `deployment/optional-workflows/` and are not active. Do not activate the API worker until credentials, costs and limits are explicitly approved. Host the `site/` directory on an HTTPS static host supporting private repositories; no build step. Import the private backup only after logging in. Do not put password, service-role or API keys in the repository. 

# Safekeeping Live v2.0 — deployment candidate

This is the original v1.4 interface with private Supabase state, authenticated uploads, a version-checked save, review-only web-discovery feed, and a GitHub Actions search/deploy workflow. **Not deployed.** No credentials included. API calls have not been run live. Source citations are required for search suggestions; human verification is still required. PDFs/images are stored, not automatically OCRed; document/ZIP text extraction happens in the browser. Searches cover public indexed sources, not authenticated LinkedIn, WhatsApp or personal ChatGPT chats.

## Deployment (one-time)

1. Create a new dedicated Supabase project. Run `schema.sql` once in the SQL editor. In Authentication, create your own email/password user with confirmed email; disable public sign-ups. Record the user UUID. Do not share credentials or service-role keys in chat.
2. Replace the two placeholders in `site/config.js` with project URL and **public/publishable (anon)** key only. Never use a secret or service-role key here. The website code may be public, but database records and files are protected by owner RLS policies. Configure an allowed site origin as required by your auth settings.
3. Create a new repository, `safekeeping-live`, and commit only this package's code (including `.github/workflows/`), not personal backups. Enable GitHub Pages with GitHub Actions as the source. Public Pages may require a public repository on some plans; the site contains no opportunity seed, private notes or history. If you want the website URL itself private, choose a private authenticated host instead. Run the deploy workflow and open the resulting Pages URL.
4. Sign in. Import the separately supplied `Safekeeping_Live_Seed.json` for the 78 original opportunities/history, or preferably export your current v1.4 JSON backup and import it so newer edits survive. Current v1.4 backups do not include the decision-history array, so first import the private seed, then your updated backup. The import dialog replaces records by design. Existing attachments from offline IndexedDB must be reattached. Do not commit private backups. Verify record count, rank, a test upload, and refresh on another browser.
5. In repo Settings → Secrets and variables → Actions, set repository **variables** `SUPABASE_URL`, `SAFEKEEPING_OWNER_UUID`, optional `OPENAI_MODEL` (default gpt-4.1-mini). Add repository **secrets** `SUPABASE_SERVICE_ROLE_KEY` and `OPENAI_API_KEY`. OpenAI API use incurs separate usage charges, and Actions/Supabase limits depend on account plan. Configure API project spend alerts and disable the workflow if not desired. Secrets must never appear in config.js or repository content.
6. Run `Safekeeping daily discovery` manually once. Verify Actions run success and the `sk_runs` row, then refresh the dashboard. Scheduled workflow runs at 02:30 UTC (~08:00 IST; GitHub can delay schedules). New leads appear in Intake and Review, with citations/official listing links and review drafts. Approve to push into the main categories; reject to suppress them. Deadline-change suggestions can be applied without changing application status/rank/checklists. Searches can miss postings; source metadata and human review are safeguards, not guarantees. No automated submission of applications.

## Operational notes

- The Friday reminder is inside the dashboard. No external notifications are required. It recalculates on load/open.
- Cloud state uses optimistic version checks; simultaneous edits on two devices may conflict. Export a backup before reloading or manually reconciling. Do not use two editing tabs at once. The dashboard refreshes every minute when idle. Failed saves are retried and clearly indicated.
- Worker sends only public opportunity URLs and general category rules to the API, not uploaded documents or chat context. Recheck batch is bounded. Private or token-bearing URLs are skipped. Original files use a private bucket. ZIP, plain text, and DOCX links are extracted locally; other file types need manual review.
- GitHub Pages only hosts static assets; authenticated data lives in Supabase. If you deploy on a different host, serve the `site/` directory and keep the scheduled worker server-side.
- Run `python -m unittest discover -s worker -p 'test_*.py'` for local parsing tests. To test the live stack, perform steps 1–6. Keep the offline backup until migration is verified.
