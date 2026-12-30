# Working Log — Faith-Link-Backend

## Current State
[2026-12-30] Church lesson publishing implemented and guarded tests passed on development; next is a separately reviewed production release. Production remains unchanged.

## Handoff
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
