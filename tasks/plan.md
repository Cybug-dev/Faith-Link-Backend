# Church lesson publishing and document import

## Source and scope
Owner specification supplied 2026-12-30 in Pasted text.txt. Deliver church draft authoring, PDF/DOCX import, human review, publication and member reading. Global catalogue must exclude church lessons. Existing Hono, Drizzle, PostgreSQL and React remain the implementation stack. The request's Express reference conflicts with the installed Hono application.

## Skills review
Read installed spec-driven-development, planning-and-task-breakdown and api-and-interface-design skills. Their specification, vertical task slicing and contract checks apply. Owner explicitly permits implementation after review except approval-dependent resource decisions. No Superpowers skills found in repository, user skill directories or plugin cache by targeted filename search. Apply equivalent brainstorming, test-first regression checks, systematic debugging, verification and review practices without claiming a missing skill was used.

## Existing architecture and reuse
- `src/services/lesson-authoring.ts` creates lesson/revision rows transactionally and locks lessons during edits. Published revisions remain immutable. Current creation permits immediate publication and must become draft-first for this workflow.
- `src/routes/lesson.ts` uses active membership and `lessons.manage` for admins/pastors. Retain ownership checks for every edit, import, preview, publication and attachment request.
- `src/routes/learning.ts` currently mixes global and member-church content. Make the global list global-only and provide explicitly church-scoped discovery, retaining shared reader/progress operations with membership enforcement.
- Frontend ChurchPortalPage delegates to ChurchWorkspace. Add a functional Bible Lessons area and authoring entry there. Reuse existing inputs, buttons, alerts, API client and lesson reader.

## Implementation order and contracts
1. Discovery and permission tests. Separate catalogue lists on the backend. Verify church membership for church reads and keep global authoring closed.
2. Direct authoring vertical slice. Create drafts, load editable sections, save/reorder sections, preview, publish and archive. Preserve published visibility while a replacement draft is edited. Record revision author/publisher and timestamps. Use revision/version conflict checking to prevent concurrent stale saves overwriting another editor.
3. Private attachment storage and metadata. Add revision-linked document records containing generated object key, sanitized original name, media type, size and import state. Originals belong to the revision and published originals remain immutable. Provide authorized download routes with attachment disposition.
4. Document import. Authenticated manager submits PDF or DOCX to the church lesson import route. Stream with an initial proposed 10 MiB cap, validate extension/MIME/signature and DOCX archive structure, bound decompressed content and extraction work. Run parsing with a time/resource limit. Save extracted plain text as editable ordered draft sections after successful extraction. Explicitly reject legacy DOC. Review maintained parser versions, licenses and advisories before dependencies are selected.
5. Frontend upload/review. Show progress and actionable errors, preserve existing drafts on import failure, allow manual entry for scanned/empty PDFs. Sections support heading, body, references and reordering. Preview uses shared safe text rendering. Existing accessible published quizzes may be associated using current tenant-scoped quiz ownership rules.
6. Guarded integration and UI verification. Exercise admin/pastor and member roles, other-church denial, real PDF/DOCX fixtures, invalid/oversized/archive-bomb inputs, empty scans, ordering, edits, publication, history preservation and private downloads. Finish with create/import/review/publish/member-read against faithlink_test, TypeScript checks, frontend build and review. Commit each repository using the owner's requested subjects and explanatory bullets.

## Critical review
- PDF heading inference is unreliable. Preserve reading order and paragraphs with conservative section grouping. Human editing remains required. OCR is deferred.
- Original storage and SQL transactions cannot commit together. Stage the object with an import identifier, attach metadata and draft changes atomically, and clean up failed/unreferenced objects with explicit retry handling. Never remove files referenced by published revisions.
- Never serve document HTML or trust extracted markup. DOCX decompression limits and parsing timeout are required beyond compressed file-size checks.
- Existing validation requires content on creation. Allow a metadata-only draft while requiring meaningful sections at publication. Keep older content-backed lessons readable.
- Current feature documentation contains stale leader publishing permission text. Code permissions govern and feature notes need correction with implementation.
- Requested architecture-plan filename is absent. `docs/AI/FAITHLINK_MVP_ROADMAP.md` exists and needs targeted scope routing before implementation. Do not invent a replacement architecture document.

## Storage decision
Owner approved exactly one private bucket on existing development branch `br-still-poetry-b471dgdx` of project `crimson-forest-33142254`. `church-lesson-documents` was created there and verified with a small PDF: signed upload/download succeeded and unsigned GET returned 403. Production bucket remains absent. Branch-scoped backend credentials and app-level authorization tests remain to be completed.

## Verification status
Development implementation and guarded application journey passed. Remaining: final regression after reader identity fields, code review findings, repository handoffs and commits. Production release is separate and has not run.
