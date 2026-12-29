# Working Log — Faith-Link-Backend

## Current State
? [2026-12-29] Both repository agent guides now explain FaithLink concepts plainly before naming technical terms; next: gated production quiz migration planning. ProtonVPN remains disconnected.

## Handoff
- ? [2026-12-29] Communication guidance added to backend/frontend `AGENTS.md`; owner direction recorded in DECISIONS and frontend progress. Both documentation diffs checked; no application files, database operations, tests, or commits in this task.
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
