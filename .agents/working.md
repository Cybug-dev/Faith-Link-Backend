# Working Log — Faith-Link-Backend

## Current State
✅ [2026-12-30] Backend and frontend origin/main are synchronized with the completed local Auth, lessons and logout work; next: production schema/API release, hosted env verification and JWT revocation design.

## Handoff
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

## Open risks
- `localhost:5173` will ship in the deployed CORS allowlist (neon.ts env is static per branch). Low risk (Bearer auth, no cookies); replace with hosted origin before launch, same time as turning off Neon Auth allow_localhost. | needs decision at launch
- NEXT_TASKS cites plan "§13" for Phase 7; plan numbering unverified. Plan wins. | needs decision
- PROJECT_CONTEXT Doc Map says NEXT_TASKS has "Phase 6–7 upcoming"; Phase 6 is done. | needs doc fix
- DECISIONS.md uses ADR format, not AGENTS §3 one-line format. | needs decision
- Earlier "Not a git repo" note was stale; Git status and diff work. | handled

## Tasks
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
