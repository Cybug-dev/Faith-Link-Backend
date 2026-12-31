# Working Log - Faith-Link-Backend

## Current State
[2026-12-31] ✅ Church publishing live: production migration 0004, private bucket, API deployment 14; frontend 094b608 pushed and hosted. Next: signed-in pastor/member acceptance with real content.

## Handoff
- Production: br-soft-butterfly-b482q79w / neondb; migration drizzle/0004_church_lesson_documents.sql applied atomically; four document indexes and both attribution columns verified.
- Exactly one private production church-lesson-documents bucket; Neon injects backend-only storage credentials. Signed request to absent key returned 404; unsigned returned 403. No new credential, branch, project, compute or sample content.
- API deployment 14 active with inherited settings/secrets. Health 200; lesson/import auth guards 401; hosted-origin CORS 204. Verified package includes pdf.worker.mjs alongside index.mjs.
- Frontend ../Faith-Link-Web-App: 094b608 pushed; hosted publishing controls, PDF/DOCX inputs and production API/Auth URLs verified. Local build uses ignored development URLs; do not deploy that local dist.
- Anchors: src/routes/lesson.ts import/download; src/services/lesson-documents.ts:storage; src/services/lesson-authoring.ts:updateChurchLesson revisions. Release verified; no partial application code.
- Do not re-read: managed-auth.md, email-verification docs, completed Phase 0-6 implementation areas; source and packaged publishing journeys passed this release.

## Open risks
- Uploaded ZIP/PDF parsing has byte/page/archive-size bounds; hard CPU timeout is not implemented. | unhandled
- Concurrent editors can overwrite a draft without a version precondition. | unhandled
- Unused development credential awaits explicitly authorized revocation; identifier only in ignored .env.local. | unhandled
- Five-minute signed links passed development; 60-second links expired immediately there. | handled provisionally; monitor
- localhost:5173 remains in deployed CORS allowlist; remove before public launch after decision. | needs decision

## Tasks
### [2026-12-31] Production publishing release | GPT-6
- Files: working/archive, decisions, next tasks, changelog, learning feature notes; frontend progress. Goal/change: release owner-approved existing publishing implementation.
- Status: migration/bucket/API live; frontend pushed and hosted. No source edits or new credentials; production content unchanged.
- Verification: source and standalone packaged guarded publishing journeys; frontend 21 tests/build; live schema/indexes, private storage, API auth/health/CORS and hosted bundle wiring.
- Notes: signed-in real-content acceptance remains; source/security self-check found no source changes, secrets in files or unrelated edits. Existing parser/concurrent-editor limits remain.

### [2026-12-30] Church lesson publishing | gpt-6-sol
- Files: src/{routes,services,db,validation}, migration 0004, guarded tests, tasks/*; frontend portal/editor and reader.
- Goal/change: church-only draft authoring, private PDF/DOCX import, immutable revisions and member reading; global catalogue stays separate.
- Status: implementation/review complete; released 2026-12-31.
- Verification: publishing, learning/church suites; frontend 21 tests, lint/typecheck/build; backend typecheck and production dependency audit.
- Notes: DOCX actual decompression capped at 25 MB/ten seconds after forged-header review; hard parser CPU timeout and stale-editor protection remain limitations.

### Older
- ✅ [2026-12-30] Production learning migration 0003 and API deployment 13; full entry archived.
- ✅ [2026-12-29] Learning/Quiz architecture audit and planning skills; detailed entry archived.
- ✅ Phases 0-6: Auth, tenancy, profiles, roles, learning, quizzes, results/progress/achievements.

## Edge cases
- Production has zero lessons | full signed-in hosted reader/quiz journey needs real published content | unhandled.
- Scanned PDF has no readable text | rejected with manual-entry guidance | handled.
- Invalid/oversized/legacy DOC/expanded DOCX | rejected before durable write | handled.
- Cross-church/private draft document reads | no signed URL issued | handled.
