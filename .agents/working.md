# Working Log — Faith-Link-Backend

## Current State
[2026-12-30] Local API running in background process 19344; health, dev sign-in/JWT/me/lessons verified 200; owner confirmed local Lessons works. Next: publish frontend auth fix and verify hosted acceptance.
## Handoff
- [2026-12-30] RELEASED: production br-soft-butterfly-b482q79w/neondb migrated atomically using drizzle/0003_learning_quiz_release.sql; all 3 new tables and 4 key indexes verified. Rehearsal passed with explicit rollback before apply.
- Neon API deployment 13 active/completed; bundled current src/index.ts using installed Neon bundler. Existing CORS_ALLOWED_ORIGINS and RESEND_API_KEY inherited unchanged. CLI OAuth expired; authenticated MCP used under owner direction.
- Hosted website production Auth URL, API base URL, signed /token code and learner chunks verified. Live health 200, protected me/lessons 401 without token, hosted-origin preflight 204 with Authorization allowed.
- Anchor: drizzle/0003_learning_quiz_release.sql; SQL already applied manually through MCP. Historical Drizzle journal is incomplete: do not replay old migrations or apply this one again.
- Production has zero lessons/attempts/answers; no content seeded or Auth verification bypassed. Signed-in production journey awaits owner browser check; no production member credentials available.
- Integration rerun and one retry both stopped at guarded DB connection timeout before tests; regression rerun blocked. Earlier passes remain historical.
- Next: push/redeploy frontend token fix, verify hosted empty state, then reading/completion/quiz with published content. Owner confirmed local Lessons works; backend JWT revocation follows release acceptance.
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
