
## Archived Handoff 2026-12-28
- ⚠️ [2026-12-28] Test DB `faithlink_test` created on `br-still-poetry-b471dgdx`; Neon MCP read verifies current_database and owner. `.env.test.local` ignored, holds test-only URLs; `scripts/test-env.mjs` checks exact endpoint, branch, DB, and live identity before writes, but local `pg` times out/ECONNRESET. `Test-NetConnection` port 5432 true; MCP read works. No schema writes or fixtures. Removed migration/test commands until safe and runnable. Existing migration journal omits 0002 and later quiz/achievement schema; new DB empty. Blocker: local pg connectivity. Next: diagnose endpoint/TLS/network, then reconcile schema; no production or ordinary dev DB writes.
- ✅ [2026-12-28] Neon project `crimson-forest-33142254`: schema-only `development` branch `br-still-poetry-b471dgdx` ready, exactly one read-write endpoint `ep-sparkling-lab-b4kyicwm`; organization plan Free. Initial create attempt HTTP 412 (suspend setting disallowed); retry with provider defaults succeeded. Next: create `faithlink_test` using `neondb_owner`, then guard.
- ❌ [2026-12-28] Neon schema-only branch create rejected HTTP 412: Free account cannot modify suspend interval. Targeted retry will omit endpoint settings and use Neon defaults; no branch was created by the rejected request.
- 🔄 [2026-12-28] Approved test setup: create one schema-only `development` branch in project `crimson-forest-33142254` with one Free read-write endpoint, then `faithlink_test`; verify Neon metadata before DB writes. Plan: guard env/identity; reconcile schema; add synthetic JWT fixtures and church route tests; verify and commit. Stop if Free capacity, identity, or migration state is ambiguous.
- ⚠️ [2026-12-28] Test environment inspection: Neon Postgres via `pg`/Drizzle, Neon Auth JWKS; no Prisma. `.env.local` names DATABASE_URL, DATABASE_URL_UNPOOLED, NEON_BRANCH, NEON_AUTH_BASE_URL, NEON_AUTH_JWKS_URL but targets a non-test branch. No `.env.test*`, test scripts, fixture cleanup, or test JWT helper. `test/church.test.ts` performs a DB read; prior run failed ECONNREFUSED. No external resource, migration, or DB write performed. Next: approved isolated branch (prefer schema-only to avoid copying user data), separate branch Auth endpoints, and an identity guard before migration/seed/cleanup/tests.
- ⚠️ [2026-12-28] Church security integration verification blocked: no dedicated test DATABASE_URL/JWKS or fixture cleanup; `.env.local` identifies a non-test branch. Do not run write tests there. Next: configure isolated test database/auth and add route/transaction tests.
- ⚠️ [2026-12-28] Security foundation task: fixed auth error boundary, `/api/me` allowlist, strict profile/church validation, missing-church 404; added validation checks. Permission and validation tests pass. No DATABASE_URL or JWKS configured here, so authenticated multi-church and transaction integration tests remain unimplemented/unverified. No migration or deployment.
- (done) [2026-10-19] Membership hardening. Files: `src/db/schema.ts`, `drizzle/0002_membership_hierarchy.sql`, `src/auth/church-permissions.ts` (new), `src/middleware/tenant.ts:requireChurchPermission`, `src/services/membership.ts` (new), `src/routes/church.ts`, `src/validation/church.ts`, `src/routes/lesson.ts|quiz.ts` (named permissions), `src/routes/profile.ts` (isPrimaryAdmin), `src/index.ts` (CORS PATCH), tests. Change: primary-admin flag, role labels, role/remove/leave/rejoin, directory, PATCH church, primary transfer. Prod migration + deploy need user OK.
- ✅ [2026-10-16] POST /api/auth/password-reset (`src/routes/auth.ts`): Zod body + password rule (`src/validation/auth.ts`), proxies Neon Auth `/email-otp/reset-password` with a trusted Origin, maps errors to FE codes, then best-effort Resend email (`src/services/email.ts`, REST, no SDK). `neon.ts` env RESEND_API_KEY/RESEND_FROM read from the deploy shell. Verified: tsc clean, `test/auth.test.ts` 4/4 (fetch mocked). Not deployed: run `neon deploy` with RESEND_API_KEY exported (needs user OK). Sandbox sender delivers only to the Resend account owner.
- ✅ [2026-10-15] Prod Neon Auth trusted domain `https://faithlinkwebapp.vercel.app` added (verified: origin accepted, others INVALID_ORIGIN). `neon.ts` CORS now Vercel + localhost. FE `auth-client.ts` uses `@neondatabase/auth` (sign up/in, email OTP verify+resend, Google, OTP password reset via `emailOtp.sendVerificationOtp(type forget-password)` + `emailOtp.resetPassword`). SDK throws AuthApiError (not {data,error}); OTP errors = `validation_failed` + message. 55 FE tests, build OK.
- ✅ [2026-10-14] FE↔BE local wiring: CORS allowlist `src/config/cors.ts:parseAllowedOrigins` + `src/index.ts` cors origin fn; value in `neon.ts` functions.api.env (`neon dev` ignores `.env.local` custom vars) + `dev.port` 8787; `npm run dev` = `neon dev`. FE: Vite strictPort 5173, `.env.example`, `.env.local` (VITE_API_BASE_URL, VITE_NEON_AUTH_URL). Verified: tsc clean; curl preflight from 5173 → allow-origin, other origin → none; 401 carries allow-origin; parser edge cases throw. `neon deploy` not run (prod still `*` until deployed).
- ✅ Neon Auth production (br-soft-butterfly-b482q79w): OTP verification required, sent on sign-up/sign-in, auto sign-in after verify (CLI `neon neon-auth config email-password update`).
- ✅ `src/middleware/auth.ts:requireAuth` 403s unless JWT `emailVerified === true` (Zod `verifiedClaimSchema`). `tsc --noEmit` clean. Not deployed (`neon deploy` pending).
- ✅ Verified on test branch `auth-link-test` (br-gentle-hill-b40xewcx, base ep-winter-moon-b4ngz6hr): real JWT has `emailVerified`; unverified sign-in 403; duplicate sign-up creates no row. Test users authtest1/2@example.com live only on that branch.
- ✅ Added login-screen UX guidance (Google-only users) to auth-and-profile.md.
- ✅ Google-link tested live (ecybug@gmail.com): verified→links (credential+google, 1 user); unverified→`account_not_linked`, no takeover. Docs updated. Remaining: ask user before deleting branch auth-link-test; `neon deploy` not run.
- (done, kept for context) Google-link leg (needs user's Gmail; user must add `https://ep-winter-moon-b4ngz6hr.neonauth.c-6.us-east-2.aws.neon.tech/neondb/auth/callback/google` to Google Cloud redirect URIs) + pre-hijack test. Then ask user before deleting the test branch.
- ✅ Google: own client ID/secret set via MCP (type standard). Secret was pasted in chat; never written to files. Redirect URI `{NEON_AUTH_BASE_URL}/callback/google` must be registered in Google Cloud (user to confirm).
- (superseded 2026-10-15: Vercel domain added) Trusted domains empty, allow_localhost on. Frontend not built/hosted yet; add origin(s) when known; turn off localhost for prod. `list_auth_trusted_domains` 404'd with branch name; use branch id.
- ✅ Frontend auth contract documented in auth-and-profile.md.
- ✅ Docs: auth-and-profile.md, DECISIONS (ADR 006-007), CHANGELOG, PROJECT_CONTEXT doc map. AGENTS.md §2 "locate, don't browse" rule added.
- Last completed: Phase 6 (achievements, streaks, stats endpoints; deployed).
- Next action: grep `docs/AI/FAITHLINK_MVP_ARCHITECTURE_PLAN.md` for the Phase 7 heading; read that section only.

## 2026-12-28 church security handoff details
- ✅ [2026-12-28] User-requested commit-message rule added to root AGENTS.md near ECC git-workflow and logged as D-019. Prior church integration task committed as b6daa1d; this documentation commit uses the new subject-plus-bullets format.
- ✅ [2026-12-28] Connectivity resolved by disconnecting ProtonVPN per user instruction; leave it disconnected. Test URLs in ignored .env.test.local now explicitly use sslmode=verify-full. Live guard passes; test baseline journal has one entry; 12 tables, 26 indexes, 26 constraints match; no test-owned rows or rollback constraint remain. Church integration, permission, foundation, JWKS, guard, strict test typing, and tsc --noEmit pass. Focused diff review clean; committed as b6daa1d.
- ?/?? [2026-12-28] Authenticated church route suite passed all assertions in one run; intentional rollback CHECK returned 500 and left no church/member. First failed run exposed a test-only module import shape, fixed for runtime; strict NodeNext typing still needs a narrow annotation. No production code changes.
- ? [2026-12-28] First authenticated route run failed before first assertion: test/church-integration.test.ts used default.default, but test module export is default. Fixtures.cleanup ran; targeted import fix, one rerun planned.
- ? [2026-12-28] db:migrate:test passed through live pooled/direct guard; Drizzle test baseline applied only to faithlink_test, and post-migration schema guard passed. Next: run the single authenticated church suite and inspect failures.
- ?? [2026-12-28] ProtonVPN WireGuard stopped and route moved to WiFi; user explicitly said do not reconnect. db:check:test now passes pooled and direct checks. Plan: inspect Free usage; guarded Drizzle baseline on faithlink_test only; run route suite, fix one targeted failure if needed; verify TypeScript and review/commit.
- ?? [2026-12-28] Connectivity diagnosis: native Windows Node 25; exact direct/pooled endpoint and faithlink_test URLs, sslmode=require, channel_binding=require; DNS consistent, no IPv6/proxy. Neon MCP SELECT confirms database/owner. TCP 5432 connects via ProtonVPN but SSLRequest gets no response on three IPs; WiFi-bound probe EACCES. VPN change pending user approval; no DB writes.
- ?? [2026-12-28] Generated current-schema test baseline; guard checks tables, key constraints, indexes and FKs. Offline permission, foundation, JWKS and guard tests pass; TypeScript passes. Live DB guard times out; no migration or integration writes. ECC and diff review found no secret values or production auth changes; commit follows.
- 🔄 [2026-12-28] Continue integration setup: local socket reaches test host but SSLRequest and direct TLS time out; no DB writes. Plan: add test-only JWKS/synthetic JWT fixture, guarded route test runner and run-owned DB fixtures; prepare migration reconciliation offline. Validate TypeScript and non-DB tests; stop DB-backed execution until live guard passes.
- ✅/⚠️ [2026-12-28] Verified Neon still Free: one new schema-only `development` branch, one read-write endpoint, `faithlink_test` and `neondb`; no extra project or compute. `.env.test.local` ignored (`git check-ignore`); syntax and TypeScript checks pass; permission and foundation validation suites pass. `npm run db:check:test` blocked by local pg timeout; direct 30s pg probe ECONNRESET. MCP read succeeds. Integration tests, auth fixture, migration and cleanup unimplemented/unrun. Next: resolve local pg connection only; then implement guarded migration reconciliation and tests. No DB schema/data writes beyond approved database creation.
- ✅ [2026-10-19] Verified: tsc clean; all 7 suites pass on temp branch; DB constraint + backfill checks; 13-step e2e service run (scratch script, not in repo). Fixed during verification: Drizzle wraps pg errors (`membership.ts:isUniqueViolation`), directory memberCount subquery bound to wrong `id`. Placed permissions in `src/services/church-permissions.ts` (plan said `src/auth/`). Do not re-read: church-permissions.ts, membership.ts, church.ts (verified).

### 2026-12-29 prior Learning/Quiz audit handoff notes
- ✅ [2026-12-29] Read-only architecture audit and implementation sequence completed in the Learning & Quiz canvas; targeted MVP roadmap §§3–5, 7–8, security/UX sections checked. Exa cross-checked external skill and assessment guidance. Runtime learning tests remain UNVERIFIED; no feature or database changes.
- ✅ [2026-12-29] All four installed skill files and upstream MIT license match GitHub blob hashes at pinned revision; `git diff --check` clean. Previous open-risk note that this was not a Git repository is stale: `git status` and `git diff` both work. Commit this seven-file documentation/skill change with a conventional subject and bullet body.
- 🔄 [2026-12-29] Add upstream MIT license notice at `.agents/skills/ADDYOSMANI_LICENSE.txt` for the four pinned skill files; file accounting is now seven backend files including working.md and DECISIONS.md.
- ⚠️ [2026-12-29] Scope authority discrepancy: AGENTS §9 names missing `FAITHLINK_MVP_ARCHITECTURE_PLAN.md`; latest owner instruction identifies existing `FAITHLINK_MVP_ROADMAP.md`. Use targeted roadmap sections for this audit and plan; no phase implementation starts.
- ⚠️ [2026-12-29] Skill-installer helper failed because Python is unavailable (`python` alias and `py -3` both fail). Use pinned GitHub raw files for the same four skill files; verify hashes against downloaded source before planning.
- 🔄 [2026-12-29] Plan (read-only feature audit): install pinned Addy Osmani `spec-driven-development`, `planning-and-task-breakdown`, and `api-and-interface-design` in `.agents/skills/`; inspect only Learning/Quiz roadmap sections and existing audit anchors; produce audit and ordered implementation plan without feature changes.
- 🔄 Validate the four installed skill files and final diff; no database, frontend source, or feature implementation operations. Skill source revision: `addyosmani/agent-skills@702dac3bb2282d8c88c003acb15070e21331cd08`.

### 2026-12-29 Milestone 1 completed handoff
- ? [2026-12-29] Final authenticated quiz routes 7/7 PASS after answer FK change; existing church integration 1/1, permission, foundation, and TypeScript checks PASS. Guarded post-run read shows 0 quiz/attempt/snapshot fixture rows and active-attempt index present. Staged diff review and secret-pattern check clean; production migration remains a separate step.
- ✅ [2026-12-29] Guarded `db:migrate:test` applied only `test/migrations/0001_handy_omega_sentinel.sql` to faithlink_test and post-migration schema guard passed. Test DB had 0 pre-existing quiz/attempt rows; production rows were not inspected. Next: authenticated route/state regressions.
- ✅ [2026-12-29] Core service/schema pass: ownership and same-church lesson checks, one-correct validation, server-only snapshot, serialized answer/complete, and one-active-attempt index implemented; `npx tsc --noEmit` passed. Guarded Drizzle generated test migration `0001_handy_omega_sentinel.sql`, with safe answer-ID backfill added; next apply to faithlink_test and write authenticated tests.
- 🔄 [2026-12-29] Snapshot design: separate `quiz_attempt_snapshots` JSONB keyed by attempt ID (never serialized in normal attempt responses); add answer `selected_option_snapshot_id` for deleted choices and partial unique index for one in-progress attempt per user/quiz. Existing completed attempts without snapshots stay legacy; legacy in-progress attempts must restart safely.
- 🔄 [2026-12-29] Plan 1/4: change `src/services/quiz.ts`, `src/validation/quiz.ts`, and `src/routes/quiz.ts` for nested ownership, same-church lesson links, exactly-one-correct checks, and established 400/404/409 responses.
- 🔄 [2026-12-29] Plan 2/4: add an attempt snapshot table, answer snapshot option ID, and one-in-progress partial unique index in `src/db/schema.ts` plus `test/migrations/*`; keep existing production migration history untouched and run only guarded test migration.
- 🔄 [2026-12-29] Plan 3/4: extend guarded `scripts/test-env.mjs`/`package.json` commands and add authenticated `test/quiz-security-integration.test.ts` using synthetic auth and run-owned fixtures; cover concurrent starts, answers, completion, edits, tenant boundaries, and stored rows.
- 🔄 [2026-12-29] Plan 4/4: verify church/foundation suites, new quiz suites, test schema, `tsc --noEmit`, diff/security review; update quiz feature note and Handoff, then commit with conventional subject and bullet body. No frontend or production DB operations.
- ? [2026-12-29] Client option IDs are now ownership-checked before replacement; original attempt choice IDs and grading survive option edits via server-only snapshots. Legacy completed attempts retain saved results; legacy in-progress attempts restart safely. Production migration remains separately gated.
- 🔄 [2026-12-29] Milestone 1 write-ahead: verify current quiz paths, then add service-level ownership/lesson validation, attempt snapshots and concurrency constraints, guarded migrations, and authenticated regressions. `faithlink_test` guard passes; preflight shows 0 quizzes/attempts, 0 invalid questions, 0 duplicate in-progress groups. No production operations.

## Release handoff before consolidation ? 2026-12-30
## Handoff
- [2026-12-30] RELEASED: atomic production schema apply succeeded; Neon API deployment 13 completed and active, existing CORS/RESEND secrets inherited. Hosted JS uses production Auth and signed /token endpoint. Next: smoke checks; production member credentials not yet available.
- [2026-12-30] VERIFIED: combined production migration rehearsal succeeded inside transaction then explicit ROLLBACK; index uniqueness and backfill passed. API bundled with installed Neon CLI bundler, index.mjs, no warnings. Next: atomic apply and MCP deploy preserving env.
- [2026-12-30] IN PROGRESS: drizzle/0003_learning_quiz_release.sql; combine reviewed test migrations without changing schema design. Production counts: lessons/attempts/answers all zero.
- Plan: preserve SQL as production migration; rehearse transaction rollback; apply atomically; bundle/deploy via MCP preserving env; verify hosted bundle/CORS/Auth and member endpoints.
- ?? [2026-12-30] Release review: production br-soft-butterfly-b482q79w/neondb still lacks all 3 new tables; API active deployment 12 is from October 19. No production writes or deploy ran.
- Anchor: test/migrations/0001_handy_omega_sentinel.sql (quiz snapshot), 0002_bouncy_ozymandias.sql (lessons/backfill), 0003_complete_the_professor.sql (revision metadata). Production drizzle journal omits these; reconcile before migration.
- CLI login expired; owner directed continuing with existing connected access. MCP works; terminal authentication is unnecessary for MCP deployment.
- ✅ [2026-12-30] Git push checkpoint: both origin/main branches updated and remote heads verified; working trees clean. Connection-string matches were placeholder test fixtures. Production `neondb` lacks lesson_revisions, lesson_reading_progress, quiz_attempt_snapshots (0/3); migration, Neon deploy and hosted env checks remain next tasks.
- ✅ [2026-12-29] Dev account created through normal signup; random password stored only in ignored backend `.env.local`. Only this new dev-branch user was manually marked verified after owner's report of local reset-code trouble; backend verification rule unchanged.
- ✅ [2026-12-29] Frontend `auth-client.ts:getApiToken` now calls Neon Auth's `/token` JWT endpoint instead of forwarding an opaque session token. Focused regression and API client tests 5/5, TypeScript, focused lint pass.
- ✅ [2026-12-29] Live dev account sign-in succeeded; served Vite auth module has JWT call; signed JWT returned `/api/me` 200 and `/api/lessons` 200/0. Full browser UI interaction remains unverified; no lesson content seeded.
- ✅ [2026-12-29] Local lesson diagnosis: API was offline when frontend showed "Can’t reach FaithLink"; guarded API and Vite restarted. `faithlink_test` has 0 lessons and published revisions; authenticated lesson list now returns 200/0 and should display the empty state.
- ✅ [2026-12-29] Verified dev branch br-still-poetry-b471dgdx against distinct production metadata; enabled Auth on development only. Ignored local backend/frontend Auth URLs now use that branch; backend uses `faithlink_test`. No production operation.
- ✅ [2026-12-29] `package.json:dev` now starts `scripts/dev-local.mjs`; it checks connected test DB and branch before importing Hono. This avoids Neon CLI's expired login and missing env injection. Native HTTP adapter binds 127.0.0.1:8787; no new dependency.
- ⚠️ [2026-12-29] Legacy `test/lesson.test.ts` run directly failed with `ECONNREFUSED` because it targets an unavailable unguarded DB; no development/production DB write occurred. Use guarded route integration suite for verification; do not mark legacy test passing.
- ? [2026-12-29] Schema: nullable global owner, immutable published revisions with ordered sections and frozen metadata, per-revision progress, legacy completion retention. Guarded test migrations 0002/0003 applied to faithlink_test; no production migration.
- ? [2026-12-29] API: GET /api/lessons, GET /api/lessons/:id, PUT progress, POST complete, GET history; publication/member checks at service boundary. Church authoring persists drafts/revisions; global authoring denied pending platform role.
- ? [2026-12-29] Frontend replaces mock list with real paginated discovery, reader, section resume/completion, and accessible linked quiz player. Church lesson legacy member reads now use published revision to prevent draft exposure.
- ? [2026-12-29] Verification: guarded combined integration church 1/1, quiz 7/7, learning 1/1; strengthened learning rerun 1/1; backend/frontend TypeScript, frontend focused tests 4/4, lint/build, diff checks pass. Test fixture rows 0. Legacy standalone lesson test blocked by unguarded ECONNREFUSED; visual browser review unverified.
- ? Milestone 1 quiz security committed as ee544dd; detailed verification and migration notes archived.
- ? 2026-12-28 church security integration and commit complete; detailed handoff entries archived.
- Do not re-read: managed-auth.md, email-verification docs (done).
- Do not re-read: Phases 0–6 areas (live, tested, deployed).
# Working Log — Faith-Link-Backend

## Current State
[2026-12-30] Owner authorized frontend push: 637d9a8 reached origin/main; hosted api-client-BAOSo6oG.js verified with AUTH_TOKEN and SESSION_REQUIRED guards. Next: signed-in production refresh acceptance.
## Handoff
- [2026-12-30] 🔄 Church publishing implementation: update `src/services/lesson-authoring.ts`, `src/routes/{lesson,learning}.ts`, validation/schema/migration, private storage/import service, then frontend portal/editor and focused tests. Preserve published revisions and church isolation; run guarded `faithlink_test` only. Bucket already private on development.
- [2026-12-30] ✅ Approved private bucket `church-lesson-documents` created on development branch only. Small PDF upload 200, signed retrieval 200, anonymous retrieval 403. Next: implement authenticated app routes and church-specific discovery. Production bucket absent.
- [2026-12-30] Church publishing milestone planning complete at tasks/plan.md and tasks/todo.md. Storage enabled but zero buckets on development/production. Owner specification requires approval before provisioning; propose private development church-lesson-documents bucket. No feature implementation started.
- [2026-12-30] RELEASED: production br-soft-butterfly-b482q79w/neondb migrated atomically using drizzle/0003_learning_quiz_release.sql; all 3 new tables and 4 key indexes verified. Rehearsal passed with explicit rollback before apply.
- Neon API deployment 13 active/completed; bundled current src/index.ts using installed Neon bundler. Existing CORS_ALLOWED_ORIGINS and RESEND_API_KEY inherited unchanged. CLI OAuth expired; authenticated MCP used under owner direction.
- Hosted website production Auth URL, API base URL, signed /token code and learner chunks verified. Live health 200, protected me/lessons 401 without token, hosted-origin preflight 204 with Authorization allowed.
- Anchor: drizzle/0003_learning_quiz_release.sql; SQL already applied manually through MCP. Historical Drizzle journal is incomplete: do not replay old migrations or apply this one again.
- Production has zero lessons/attempts/answers; no content seeded or Auth verification bypassed. Signed-in production journey awaits owner browser check; no production member credentials available.
- Integration rerun and one retry both stopped at guarded DB connection timeout before tests; regression rerun blocked. Earlier passes remain historical.
- Diagnosis 2026-12-30: hosted api-client-BxZ_sJUb.js still catches token failure to null; 637d9a8 ahead of origin/main. Live logs: lesson 200 in 60/332/407ms then 401 in 0-1ms; DB 3/901 connections, no blocking/long queries/deadlocks. Browser Auth failure unobserved; no CPU history available.
- Do not re-read: managed-auth.md, email-verification docs, Phases 0?6 completed implementation areas.

## Open risks
- `localhost:5173` will ship in the deployed CORS allowlist (neon.ts env is static per branch). Low risk (Bearer auth, no cookies); replace with hosted origin before launch, same time as turning off Neon Auth allow_localhost. | needs decision at launch
- NEXT_TASKS cites plan "§13" for Phase 7; plan numbering unverified. Plan wins. | needs decision
- PROJECT_CONTEXT Doc Map says NEXT_TASKS has "Phase 6–7 upcoming"; Phase 6 is done. | needs doc fix
- DECISIONS.md uses ADR format, not AGENTS §3 one-line format. | needs decision
- Earlier "Not a git repo" note was stale; Git status and diff work. | handled

## Tasks
### [2026-12-30] Production learning release | GPT-6
- Files: production migration, working/archive/decisions/next tasks, learning/quiz feature notes; frontend docs/progress.md.
- Goal/change: release reviewed schema atomically and deploy matching API through MCP with inherited secrets.
- Status: released; verification: rehearsal rollback, schema/index checks, deployment 13, hosted bundle/health/auth guard/CORS passed.
- Notes: signed-in browser/content acceptance pending; guarded regression test setup timed out twice. Self-review: no runtime source or dependency changes, no secrets written, manual migration must not replay.

### [2026-12-29] Learning & Quiz architecture audit and planning skills
- **Files:** `.agents/skills/{spec-driven-development,planning-and-task-breakdown,api-and-interface-design}/`, license, `.agents/working.md`, `docs/AI/DECISIONS.md`; canvas artifact outside repository.
- **Goal:** audit current Learning and Quiz architecture and map a safe implementation sequence from the MVP roadmap.
- **Change:** installed three pinned Addy Osmani skills; documented capability inventory, contracts, risks, checkpoints, and phased roadmap.
- **Status:** ✅ planning complete; no feature or database changes.
- **Verification:** GitHub blob hashes match; `git diff --check` clean; runtime learning/quiz behavior not tested.

### [2026-10-13 00:12–00:26] Phase 6 — Results, Progress & Achievements
- **Files:** `src/db/schema.ts`, `src/services/progress.ts`, `src/routes/profile.ts`, `src/services/quiz.ts`, `src/routes/lesson.ts`, `test/progress-achievements.test.ts`, `docs/AI/*`
- **Goal:** Progress tracking, server-authoritative achievements, streak calculator, aggregated stats
- **Change:** `user_achievements` schema + migration, `progress.ts` with 5 milestones, `GET /api/me/progress|achievements|stats`
- **Status:** ✅ 6 tests passing, deployed to Neon Cloud

### Older
- ✅ Phase 5: Bible Quiz Engine (authoring + attempts/scoring, 25 tests)
- ✅ Phase 4: Learning Content (lessons + completions)
- ✅ Phases 1–3: Auth, tenancy, profiles, RBAC

## Edge cases
- Production has no published lessons | full reading/quiz journey cannot be exercised yet | unhandled; needs real published content.
- Intermittent development DB timeout | earlier API guard refused startup; pooled/direct authentication now passes in 1?3 seconds | recovered; monitoring local API.
- Missing Authorization locally/live | frontend now blocks missing/failed tokens, includes auth cookies, accepts signed session/header JWT then /token fallback | code fixed; original browser trigger/live deployment unverified.
| Case | Impact | Status |
| :--- | :--- | :--- |
| Duplicate achievement unlock | Duplicate DB rows | Handled (unique index user_id, achievement_key) |
| Streak date gaps | Wrong streak count | Handled (diff over distinct activity dates) |
| User with zero activity | Null / divide-by-zero | Handled (safe defaults) |
| Duplicate working.md at project root | Stale-log risk | Handled (merged here, root copy removed) |
| Church with no active admin at backfill | No primary admin for that church | Unhandled (impossible today: creation always adds an admin; prod had 0 churches) |
| Primary admin loses account access | Church unmanageable for transfers | Manual support action (LIMITATION, ADR 013) |
| Removed user wants back in | Cannot self-rejoin; no invite flow yet | Needs future invite/approval flow |
| Leaders lose lesson authoring | Behavior change for existing leader accounts | Handled (ADR 011, user role split) |

## 2026-12-31 - Decision retention cleanup
D-036 | 2026-12-30 | gpt-6-sol | Create exactly one private `church-lesson-documents` bucket on development branch only; keep app downloads behind church membership checks | Owner explicitly approved this resource and constrained branch, access and Free plan | active
D-031 | 2026-12-30 | GPT-6 | Continue authorized production migration and API deployment through authenticated Neon MCP, preserving existing deployment secrets | Owner explicitly directed proceeding with existing access; terminal OAuth is independent of working connector | active
D-029 | 2026-12-29 | gpt-6.3-astra | Push both committed main branches to origin/main as the requested release checkpoint; defer production DB migration and Neon deploy to a guarded release task | Production neondb lacks lesson revision/progress and quiz snapshot tables, so Git push alone cannot safely activate the new API | active
D-020 | 2026-12-29 | gpt-6.3-astra | Install the three requested Addy Osmani planning skills in the backend repository and use them with the targeted MVP roadmap for a cross-repository Learning and Quiz plan | Owner explicitly requested skill installation if absent and an audit plus implementation plan before feature work | active

## 2026-12-31 - Publishing release handoff cleanup (superseded state)
# Working Log — Faith-Link-Backend

## Current State
[2026-12-31] 🔄 Owner approved church publishing production release; prepare package, apply migration 0004 and private storage, deploy API, then push frontend and verify.

## Handoff
- [2026-12-31] 🔄 Owner explicitly approved production publishing after bucket explanation. Plan: verify package; apply migration 0004 and one private production bucket; deploy API with storage credentials; push frontend; verify live schema, storage privacy, API and hosted bundle.
- Release anchors: `drizzle/0004_church_lesson_documents.sql`; `src/services/lesson-documents.ts:storage`; frontend `../Faith-Link-Web-App` commit `094b608` is locally ahead of recorded origin/main by one. Backend `d9775d4` matches recorded origin/main.
- [2026-12-31] ✅ Source and standalone packaged publishing journeys passed (PDF/DOCX, access boundaries, revisions/history); frontend 21 tests/build passed. 🔄 Next: apply migration 0004 atomically, create private production bucket, deploy verified package with inherited settings and Neon-injected storage credentials. Packaged PDF worker is included; local build URLs are development-only, hosted wiring will be checked separately.
- [2026-12-31] ✅ Production migration 0004 committed atomically; private production bucket created; API deployment 14 active with inherited settings. Health 200, lesson/import auth guards 401, hosted-origin preflight 204. Package transfer output cap handled with bounded chunks; storage probe quoting fixed using a literal stdin script. 🔄 Verify storage privacy, then push frontend publishing commit.
- [2026-12-30] ✅ Final verification: `src/routes/lesson.ts` and `src/services/lesson-documents.ts` own import/download; `src/services/lesson-authoring.ts` owns revisions; `drizzle/0004_church_lesson_documents.sql` was applied to development `faithlink_test` only. Frontend portal/editor and shared reader are complete.
- Private bucket `church-lesson-documents` exists only on development branch `br-still-poetry-b471dgdx`; small PDF signed upload/download 200, unsigned GET 403. Backend-only storage credentials are in ignored `.env.local`; production has no bucket or schema migration.
- Guarded publishing integration passed: admin/pastor draft, PDF/DOCX import, section edit/order, publication, member reader/completion/history, and authorized/unauthorized document URLs. PDF.js printed a standard font warning but extracted text.
- Guarded publishing, learning and church integration suites passed; backend TypeScript and production dependency audit passed. Frontend church/reader suite passed 21 tests; targeted lint, TypeScript and build passed. No browser visual inspection tool available.
- Existing production release: migration 0003 applied to production and API deployment 13 active; prior frontend auth fix `637d9a8` pushed. No content seeded. Signed-in production browser acceptance remains pending.
- Do not re-read: managed-auth.md, email-verification docs, completed Phase 0–6 implementation areas.

## Open risks
- [2026-12-30] ✅ Review found DOCX central-directory size fields can lie; actual streamed decompression now has byte and time bounds, and a forged-header test passes. | handled
- No production release of church publishing: production requires separately reviewed migration, private bucket and backend-only storage credentials before API deployment.
- Uploaded ZIP/PDF parsing has byte/page/archive-size bounds; a hard CPU timeout is not yet implemented. | unhandled
- Storage's 60-second signed URL expired immediately despite a current signing timestamp; five-minute expiry passed on development. | handled provisionally; monitor
- A newly issued development credential was lost during tooling setup and a second active credential was stored. The unused credential ID is recorded only in ignored backend `.env.local` for authorized revocation. | unhandled
- Concurrent editors can overwrite the same draft without a version precondition. | unhandled
- `localhost:5173` remains in deployed CORS allowlist; remove before public launch. | needs decision

## Tasks
### [2026-12-31] Publishing release preflight | GPT-6
- Files: `.agents/working.md`, `docs/AI/DECISIONS.md`; goal: prepare requested production release without bypassing prior storage restriction.
- Status: owner approved production release; read-only Neon checks verified release gap and aws-us-east-2 region; migration reviewed as additive. Initial documentation patch matched the wrong frontend heading and made no changes; corrected to existing `# Progress`.
- Verification: branch/function/bucket reads and production catalog query; no deployment or schema/storage writes. Frontend is `Faith-Link-Web-App`, not `Faith-Link-Frontend`.

### [2026-12-30] Church lesson publishing | gpt-6-sol
- Files: `src/{routes,services,db,validation}`, migration 0004, guarded tests, `tasks/*`; frontend church portal/editor and progress/registry.
- Goal/change: church-only draft authoring, private PDF/DOCX import, revision publication and member reading; keep global catalogue separate.
- Status: implementation, guarded journey, review and docs complete; production release is separate.
- Verification: publishing, learning and church suites; frontend 21 tests, lint/typecheck/build; backend typecheck and production dependency audit.
- Notes: production untouched; hard parser CPU timeout and stale-editor conflict protection remain limitations.

### [2026-12-30] Production learning release | GPT-6
- Files: production migration, working/archive/decisions/next tasks, learning/quiz feature notes; frontend docs/progress.md.
- Goal/change: release reviewed schema atomically and deploy matching API through MCP with inherited secrets.
- Status: released; verification: rehearsal rollback, schema/index checks, deployment 13, hosted bundle/health/auth guard/CORS passed.
- Notes: signed-in browser/content acceptance pending; guarded regression setup previously timed out. No production content seeded.

### Older
- ✅ [2026-12-29] Learning & Quiz architecture audit and planning skills; detailed entry archived.
- ✅ [2026-10-13] Phase 6 results, progress and achievements; detailed entry archived.
- ✅ Phases 1–5: Auth, tenancy, profiles, RBAC, learning foundation, quiz engine.

## Edge cases
- Production has no published lessons | full hosted reader/quiz journey cannot be exercised | unhandled.
- Scanned PDF has no readable text | import rejected with manual-entry guidance | handled.
- Invalid/oversized/legacy DOC/expanded DOCX | import rejected before durable write | handled.
- Cross-church/private draft document reads | no signed URL issued | handled.
