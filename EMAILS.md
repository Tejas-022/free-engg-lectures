# Automatic emails

Two emails go out automatically from Free Engg Lectures (freeengsupport@gmail.com, through Brevo):

1. **New lectures:** whenever `lectures.js` changes on GitHub and a lecture gets a YouTube ID, every signed-up student who hasn't unsubscribed gets an email listing the new lectures, with links to the website. This runs from `.github/workflows/announce.yml` and `scripts/announce.mjs`.
2. **Welcome:** every new sign-up gets a welcome email listing everything that's live. Supabase sends it the moment the account is created (trigger `students_welcome`). The list in it is refreshed by the same GitHub action.

Every email has an unsubscribe link. It opens the website, which marks the student as `unsubscribed` in Supabase.

## One-time setup

1. **Brevo API key:** Brevo → SMTP & API → API Keys → Generate a new API key. (This is different from the SMTP key used for password resets.)
2. **Supabase → SQL Editor**, run this line on its own, with your key in place of the text in quotes:
   `select vault.create_secret('PASTE-YOUR-BREVO-API-KEY-HERE', 'brevo_api_key');`
3. **Supabase → SQL Editor**, run all of `supabase_emails.sql`.
4. **GitHub → the free-engg-lectures repo → Settings → Secrets and variables → Actions → New repository secret**:
   name `SUPABASE_SERVICE_ROLE_KEY`, value = Supabase → Project Settings → API Keys → `service_role` key (secret; never put it in the website files).

## Everyday use

Nothing to do. Add the new lecture to `lectures.js` with its `youtubeId`, push, and the email goes out within a minute or two.

## By hand (GitHub → Actions → "Email students about new lectures" → Run workflow)

- `ids`: lecture ids to announce, e.g. `HTU3,HTU4`. Leave empty to compare with the previous version.
- `test_to`: your own email, to send a test only to yourself first.

## Limits and checks

- Brevo's free plan sends about 300 emails a day. Past that, Brevo holds the rest.
- Sent emails show in Brevo → Transactional → Logs. Opt-outs: Supabase → Table Editor → students → `unsubscribed`.
- To remove someone who replies "stop", tick `unsubscribed` on their row.
