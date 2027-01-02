# GCD comics: access, import and production rollout

The public app reads comics from Supabase. It does not contact GCD or need a GCD
token to serve the homepage, Explore, or comic detail pages. Searches only find
titles already imported into this project's database.

## Arrange access

1. The project owner should register/sign in at https://www.comics.org/ and
   complete the account's verification requirements. Use an account controlled by
   the project, not a token embedded in client code.
2. Follow the [official API authentication instructions](https://github.com/GrandComicsDatabase/gcd-django/wiki/API#v2-authentication)
   to obtain a token from `POST https://www.comics.org/api/v2/auth/token/` using
   that account's username and password. Do this privately; do not paste the
   credentials into chat, issues, commits, shell command history or deployment logs.
3. Store the resulting token as `GCD_API_TOKEN` in the operator's secret store.
   The API uses `Authorization: Token ...`, not Bearer authentication.
4. Verify one narrow series search before importing. A successful mocked/local
   test is not verification that the production account has API access.

## Configuration

Use Node 22.18+ (or a newer supported version) for the TypeScript import command.
The workspace uses pnpm 12.28.0.

| Variable | Where | Value |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Web deployment and importer | Supabase **base** URL, without `/rest/v1/` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Web deployment | Publishable key for that same project |
| `NEXT_PUBLIC_SITE_URL` | Web deployment | Canonical HTTPS application URL |
| `SUPABASE_SECRET_KEY` | Importer; existing server features also use it | Privileged key for the target Supabase project; never use a `NEXT_PUBLIC_` prefix |
| `GCD_API_TOKEN` | Importer only | Project owner's GCD token |
| `GCD_DISPLAY_COVERS` | Importer only | `true` enables cover copying; omitted/false imports metadata only |
| `GCD_COVER_HOSTS` | Importer only | Exact trusted HTTPS image hostnames, comma-separated; defaults to `www.comics.org,comics.org` |

For local testing, use ignored `apps/web/.env.local` with the **local** Supabase
credentials. For production imports, inject variables into a trusted operator
environment. Injected environment variables take precedence over `.env.local`.
Do not reuse local database keys in production, or production keys in local tests.
Rotate any privileged key previously shared in chat before rollout.

## Import and verify locally

From the repository root:

```bash
pnpm install --frozen-lockfile
pnpm exec supabase start
pnpm exec supabase migration up --local
pnpm --filter web import:gcd --help
pnpm --filter web import:gcd --query Batman --pages 1
pnpm --filter web dev
```

The default content rating is `adult`, so newly imported titles are hidden from
ordinary visitors until reviewed. GCD does not provide a trustworthy age rating
in this series response. An authorized operator can review and edit each record's
`content_rating` in Supabase Studio/Table Editor. The existing web moderation
page imports manga and does not provide a comics rating editor. Only pass
`--rating general`, `--rating teen`, or
`--rating mature` if **all** selected results have been reviewed for that rating.
Reimporting never changes an existing record's rating or other curated metadata.

The command inserts missing series, then optionally fills missing cover URLs.
It leaves existing titles, ratings, reviews and cover choices unchanged. Reruns
reuse cached cover files and deduplicate on `(external_source, external_id)`.
This is a bounded initial importer, not a full catalog mirror or metadata refresh.
Use narrow queries; it follows GCD's `next` URL for at most 5 pages of 25 series.
Partial runs are safe to repeat, including after a failed cover download.

Verify `/explore?type=comics`, `/api/catalog?type=comics&page=1`, and
`/media/gcd-<series-id>`. Check logged-out, adult-opted-out and adult-enabled views,
search, pagination and a second import. Covers should use your Supabase Storage
origin; no GCD token or signed image URL should appear in browser responses.

## Covers and attribution

Read the [GCD usage and cover guidelines](https://github.com/GrandComicsDatabase/gcd-django/wiki/FAQ).
The data license does not grant ownership of cover artwork. Confirm the intended
cover usage before enabling it. The app footer links back to and credits GCD.

The migration creates the public `comic-covers` bucket with a 5 MB size limit and
JPEG/PNG/WebP/AVIF allowlist. Client uploads have no policy; the importer uses the
service role. Each cover is downloaded once and reused. Signed GCD URLs are not
stored in media records or returned to visitors. Downloads have a timeout, size
limit and exact host allowlist; redirects are refused. If GCD uses another image
host, verify it with GCD before explicitly adding that hostname. Never add a
wildcard or an arbitrary visitor-provided host.

Adult-rated entries are not given public cached covers by the importer. If a
previously published comic is later classified as adult, remove its public cover
object and clear its `cover_url` as part of moderation. Audit any legacy GCD
cover URLs before rollout; the importer deliberately preserves existing covers.

## Production rollout (maintainer/operator)

1. Review and merge this branch through the normal PR process.
2. Apply `20270111000000_comic_cover_storage.sql` using the team's established
   production migration procedure. Do not run a database reset in production.
3. Configure the web deployment's Supabase variables for its production project.
   Keep GCD credentials in the importer environment; no public import endpoint or
   automatic per-visitor import is installed.
4. In that trusted environment, run a bounded import with an explicit target:

   ```bash
   pnpm --filter web import:gcd --query Batman --pages 1 --project YOUR_PROJECT.supabase.co
   ```

   The hostname must exactly match `NEXT_PUBLIC_SUPABASE_URL`. The flag is an
   accidental-target guard, not authentication. The command defaults to restricted
   visibility; review/publish the records before expecting them in the public shelf.
5. Validate the deployed pages and imported records. Confirm attribution, age
   filtering and cover origins. Populate more titles through reviewed queries.

Run one importer at a time. Requests are sequential, spaced by one second, and
stop on authentication errors, unexpected responses, or HTTP 429. Honor the
provider's `Retry-After` before rerunning; do not repeatedly restart a throttled
job. GCD currently documents 2,000 authenticated requests/day per account, shared
with other integrations. This command does not coordinate a daily budget across
machines. Track account-wide usage before scheduling repeated jobs. Browsing
continues from Supabase during GCD outages or when import credentials are absent.

Verification commands:

```bash
pnpm --filter web test
pnpm --filter web lint
pnpm --filter web exec tsc --noEmit --incremental false
pnpm --filter web build
```

To pause imports, stop running the command or remove its token. Existing catalog
entries keep working. The migration is additive. Reverting to the previous app
code restores visitor-triggered imports/hotlinking, so do not use that as a cover
rollback; disable cover importing and remove affected cover objects if needed.
