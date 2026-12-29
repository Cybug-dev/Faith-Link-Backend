# Working Log — Faith-Link-Backend

## Current State
✅ [2026-12-29] Learning and Quiz source audit and implementation plan prepared; three pinned Addy Osmani planning skills installed. Next: owner reviews the unresolved content and assessment contracts before feature implementation. ProtonVPN remains disconnected.

## Handoff
- ✅ [2026-12-29] Read-only architecture audit and implementation sequence completed in the Learning & Quiz canvas; targeted MVP roadmap §§3–5, 7–8, security/UX sections checked. Exa cross-checked external skill and assessment guidance. Runtime learning tests remain UNVERIFIED; no feature or database changes.
- ✅ [2026-12-29] All four installed skill files and upstream MIT license match GitHub blob hashes at pinned revision; `git diff --check` clean. Previous open-risk note that this was not a Git repository is stale: `git status` and `git diff` both work. Commit this seven-file documentation/skill change with a conventional subject and bullet body.
- 🔄 [2026-12-29] Add upstream MIT license notice at `.agents/skills/ADDYOSMANI_LICENSE.txt` for the four pinned skill files; file accounting is now seven backend files including working.md and DECISIONS.md.
- ⚠️ [2026-12-29] Scope authority discrepancy: AGENTS §9 names missing `FAITHLINK_MVP_ARCHITECTURE_PLAN.md`; latest owner instruction identifies existing `FAITHLINK_MVP_ROADMAP.md`. Use targeted roadmap sections for this audit and plan; no phase implementation starts.
- ⚠️ [2026-12-29] Skill-installer helper failed because Python is unavailable (`python` alias and `py -3` both fail). Use pinned GitHub raw files for the same four skill files; verify hashes against downloaded source before planning.
- 🔄 [2026-12-29] Plan (read-only feature audit): install pinned Addy Osmani `spec-driven-development`, `planning-and-task-breakdown`, and `api-and-interface-design` in `.agents/skills/`; inspect only Learning/Quiz roadmap sections and existing audit anchors; produce audit and ordered implementation plan without feature changes.
- 🔄 Validate the four installed skill files and final diff; no database, frontend source, or feature implementation operations. Skill source revision: `addyosmani/agent-skills@702dac3bb2282d8c88c003acb15070e21331cd08`.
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
