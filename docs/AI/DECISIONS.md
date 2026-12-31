# Architecture Decisions Record (ADR) — FaithLink Backend

## Active
D-039 | 2026-12-31 | GPT-6 | Owner approved production publishing release after private storage explanation: migration 0004, exactly one private church-lesson-documents bucket on existing production branch, backend-only scoped storage access, matching API/frontend deploy | Overrides D-036's development-only restriction for this release; no new project, branch or compute | active
D-040 | 2026-12-31 | GPT-6 | Use Neon-injected production Function storage credentials and MCP deployment field inheritance; include PDF worker alongside the verified bundle | Official storage docs confirm runtime injection; avoids extra credentials and preserves existing secrets without evaluating empty neon.ts env fallbacks | active
D-038 | 2026-12-30 | gpt-6-sol | Preflight DOCX by counting actual streamed decompression with a 25 MB aggregate and ten-second deadline before Mammoth text extraction | Code review found forged ZIP size headers could bypass metadata-only limits and exhaust memory | active
D-037 | 2026-12-30 | gpt-6-sol | Keep global catalogue global-only; create church lessons as drafts and preserve published revisions while editing; store private originals by revision with five-minute signed reads | Owner required separate discovery, review before publication, history safety and church-only access; 60-second storage links expired immediately in guarded test | active
D-034 | 2026-12-30 | GPT-6 | Diagnose production instability read-only before resizing or changing infrastructure; prioritize undeployed token fix and browser Auth evidence | Owner requested deep server diagnosis; sampled 401 occurs before DB with no connection pressure or blocking | active
D-032 | 2026-12-30 | GPT-6 | Fix browser auth boundary: include cookies explicitly, prefer signed session/header JWT with opaque-session endpoint fallback, and reject API calls when token acquisition fails | Owner requested fixing missing Authorization; preserve backend verification and retain underlying error as cause | active
D-028 | 2026-12-29 | gpt-6.3-astra | Use Neon Auth's signed /token JWT for local API calls and mark only the newly created development test account verified | Session token is opaque and backend correctly rejects it; owner reported local reset-code trouble, so preserve backend verification and production Auth unchanged | active
D-026 | 2026-12-29 | gpt-6.3-astra | Enable Neon Auth only on the verified development branch and connect ignored local frontend/backend settings to it | Owner explicitly approved branch-local Auth provisioning; production must remain untouched | active
D-027 | 2026-12-29 | gpt-6.3-astra | Run the local Hono API through a guarded localhost adapter using ignored development settings | Neon CLI login expired and silently skipped branch environment injection; preserve deployed Neon runtime and existing dependencies | active
D-025 | 2026-12-29 | gpt-6.3-astra | Keep local frontend and backend on the verified development branch and faithlink_test, and refuse production Auth or database targets during local startup | Current ignored local env files target production while development branch Auth is not enabled | active
D-024 | 2026-12-29 | gpt-6.3-astra | Keep church lesson authoring under existing permissions; deny global authoring until independent platform-admin authority exists, and track learner progress per published revision | Milestone 2 requires global visibility without granting church administrators platform powers or rewriting history | active
D-023 | 2026-12-29 | gpt-6.3-astra | Explain important technical concepts in plain FaithLink terms first, then name the engineering term in both repository agent guides | Owner explicitly requested this communication style across backend and frontend | active
D-022 | 2026-12-29 | gpt-6.3-astra | Store immutable quiz state in a separate server-only attempt snapshot table and retain the selected option UUID when option rows are replaced | Keeps existing attempt API free of correct answers while preserving in-progress scoring and historical interpretation without fabricating legacy state | active
D-021 | 2026-12-29 | gpt-6.3-astra | Harden quiz ownership and attempt integrity before Learning expansion, enforce one correct option, run migrations only on guarded faithlink_test, and leave frontend and production DB untouched | Owner's Milestone 1 request and existing snapshot/concurrency risks | active
D-016 | 2026-12-28 | gpt-6-sol | Use one Free schema-only development branch and a separate faithlink_test database for integration work | User approved one required Free compute and no production data copy | active
D-017 | 2026-12-28 | gpt-6-astra | Use a test-only current-schema Drizzle baseline and ephemeral local JWKS for church route tests | Original journal omits later schema and tests must not use real Auth users or alter production migrations | active
D-018 | 2026-12-28 | gpt-6-astra | Leave ProtonVPN disconnected after connectivity diagnosis | User explicitly requested full disconnection without reconnection; live database guard passes over WiFi | active
D-019 | 2026-12-28 | gpt-6-astra | Use a conventional commit subject followed by short bullet points describing the core changes | User requested informative multi-line commit messages instead of subject-only commits | active
D-014 | 2026-12-28 | gpt-6-sol | Commit the current security task before starting another task | User instruction | active
D-015 | 2026-12-28 | gpt-6-sol | Run church integration writes only on a dedicated test database and auth setup | Current environment points to a non-test branch | active

## ADR 001: TypeScript & Neon Serverless Functions
* **Decision**: Build with TypeScript deployed as Neon Serverless Functions in `neon.ts`.
* **Reason**: Co-located with PostgreSQL, auto-scaling, fast cold starts, and automated branch deployment.

## ADR 002: Neon Auth for Identity Management
* **Decision**: Use Neon Auth (Managed Better Auth) for core auth and session handling.
* **Reason**: Production-ready security, isolated branch data, and built-in email handling in `neon_auth`.

## ADR 003: Strict Schema Separation (`neon_auth` vs `public`)
* **Decision**: Keep application tables in `public` referencing `neon_auth.user(id)`.
* **Reason**: Protects managed auth schema integrity while allowing flexible domain modeling.

## ADR 004: Neon Object Storage for Media
* **Decision**: Use Neon Object Storage instead of external providers (Cloudinary).
* **Reason**: Zero third-party dependency, branches with the database.

## ADR 005: Drizzle ORM + `node-postgres` (`pg`)
* **Decision**: Choose Drizzle ORM over Prisma 7.x for database access and migrations.
* **Reason**: Zero engine overhead, sub-millisecond query compilation, minimal memory (<5MB vs 30-60MB per isolate), native Neon connection pooling via `@neon/functions`, and first-class atomic SQL support for concurrency.

## ADR 006: Mandatory Email Verification (OTP) + Backend Enforcement
* **Decision**: Email/password sign-in requires OTP email verification (Neon config). `requireAuth` additionally rejects JWTs whose `emailVerified` claim is not `true` (403).
* **Reason**: OTP works on shared and custom SMTP; backend check is defense in depth if Neon config is loosened. Google sign-ins arrive verified.

## ADR 007: Auth Email & Google OAuth Providers
* **Decision**: Shared Neon SMTP (`auth@mail.myneon.app`) for now; switch to custom SMTP before production launch. Google OAuth uses our own Google Cloud client ID/secret (configured 2026-10-14; secret held only in Neon).
* **Reason**: Neon requires custom SMTP and own OAuth apps for production; verification links also need custom SMTP.

## ADR 008: One Identity per Email (Implicit Google Linking)
* **Decision**: Rely on Neon Auth defaults: unique `user.email`, multiple `account` rows per user, Google sign-in links to the existing same-email user. No custom linking code.
* **Reason**: Verified live (duplicate sign-up creates nothing). Safe only because email/password requires verified email (ADR 006). Live-tested 2026-10-14: verified email + Google links to the same user (credential + google accounts); unverified email + Google is refused with `account_not_linked` (no takeover).

## ADR 008: Env-Driven CORS Allowlist in `neon.ts`
* **Decision**: Replace `origin: "*"` with an exact-origin allowlist (`CORS_ALLOWED_ORIGINS`, declared in `neon.ts` function `env`, parsed in `src/config/cors.ts`, fails closed). No credentials mode: the API uses Bearer tokens, not cookies. Local API on fixed port 8787 (`dev.port`), frontend pinned to 5173 (`strictPort`).
* **Reason**: `neon dev` injects only Neon-managed vars plus `neon.ts` env (not `.env.local`), and function env is static across branches, so `neon.ts` is the one place that drives both local and deployed CORS. Add the hosted frontend origin there and drop localhost before launch.

## ADR 008: Password reset completes through the backend
* **Decision**: The final reset call (email + code + new password) goes through `POST /api/auth/password-reset`, which calls Neon Auth and then sends a "password changed" email via Resend. Resend is called over REST (no SDK). Neon's own sender still delivers sign-up and reset codes until a domain is verified.
* **Reason**: Neon Auth has no webhook/event for a finished reset; the Resend sandbox sender only reaches the account owner, so it can't replace Neon's sender yet.

## ADR 009: Four fixed church roles + one protected primary admin (2026-10-19, user-approved)
* **Decision**: Roles stay `admin | pastor | leader | member`, enforced by DB CHECK. The church creator is an `admin` with `church_members.is_primary_admin = true`: exactly one per church (partial unique index), and it must be an active admin (CHECK). Nobody, including other admins, can demote, remove, or take this flag except through a two-step transfer (offer → recipient accepts). The primary admin cannot leave without transferring first.
* **Reason**: User chose 4 roles over a separate "owner" role. A flag gives founder protection without a 5th role and guarantees every church keeps an admin. The name is "primary", not "founder", because after a transfer the holder is not the founder.

## ADR 010: Church role labels are display-only
* **Decision**: `churches.role_labels` (jsonb, e.g. `{"leader":"Deacon"}`), edited by admins via `PATCH /api/churches/:id`. Authorization always uses the system role.
* **Reason**: User instruction: churches may rename roles, but each role's functions stay the same.

## ADR 011: Named permission map as the single authorization source
* **Decision**: `src/services/church-permissions.ts` maps actions to roles; routes use `requireChurchPermission(action)`. Lessons are managed by admin + pastor only (leaders lose lesson authoring); quizzes by admin + pastor + leader. Pastors may assign only member↔leader. `GET /api/churches/:id` returns `viewer.permissions` so the frontend renders from backend rules.
* **Reason**: User's role split: pastors handle Bible lessons, leaders handle quizzes. One map avoids role lists drifting apart across routes.

## ADR 012: Anti-spam on church creation is a per-user cap, not verification
* **Decision**: A user may be primary admin of at most 3 churches (`MAX_PRIMARY_ADMIN_CHURCHES`). No manual review or extra verification (email is already verified, ADR 006). Slug stays unique and non-editable.
* **Reason**: Least burdensome safeguard that stops mass creation. Review/verification can be added later if abuse appears.

## ADR 013: Membership hardening ahead of Phase 7
* **Decision**: Extend Phases 2–3 (membership/authorization) before starting Phase 7 (leaderboard). Status values `active | left | removed`: `left` users can rejoin as `member`, `removed` users cannot self-rejoin. Lost-account recovery for a primary admin is a manual support action for now.
* **Reason**: User instruction (2026-10-19). Leaderboards and church content depend on a sound membership model.

## Superseded release decisions
D-030 | 2026-12-30 | GPT-6 | Owner authorized completing production learning release; stop deployment at expired Neon CLI authentication and request sign-in | neon me returned invalid_grant; Neon skill requires reauthentication; no production writes performed | superseded by D-031

D-033 | 2026-12-30 | GPT-6 | Commit pending backend release records/migration and frontend token fix; local Lessons confirmed working by owner; no push requested | Owner requested commit and next-task summary | completed; superseded by D-034

## Pending product direction
D-035 | 2026-12-30 | GPT-6 | Owner proposes reserving main Lessons for FaithLink global content and church lessons for church portals; compare with explicitly separated source tabs before implementation | Current learner API mixes accessible global/church lessons; church publishing UI absent; discussion only, no scope change implemented | proposed

### Superseded release and completed setup decisions (2026-12-31)
D-036 | 2026-12-30 | gpt-6-sol | Create exactly one private `church-lesson-documents` bucket on development branch only; keep app downloads behind church membership checks | Owner explicitly approved this resource and constrained branch, access and Free plan | superseded: D-039 permits production release and retains private access
D-031 | 2026-12-30 | GPT-6 | Continue authorized production migration and API deployment through authenticated Neon MCP, preserving existing deployment secrets | Owner explicitly directed proceeding with existing access; terminal OAuth is independent of working connector | superseded: D-040 preserves MCP deployment and inherited secrets
D-029 | 2026-12-29 | gpt-6.3-astra | Push both committed main branches to origin/main as the requested release checkpoint; defer production DB migration and Neon deploy to a guarded release task | Production neondb lacks lesson revision/progress and quiz snapshot tables, so Git push alone cannot safely activate the new API | superseded: Guarded production releases completed
D-020 | 2026-12-29 | gpt-6.3-astra | Install the three requested Addy Osmani planning skills in the backend repository and use them with the targeted MVP roadmap for a cross-repository Learning and Quiz plan | Owner explicitly requested skill installation if absent and an audit plus implementation plan before feature work | superseded: Requested skill installation and planning completed
