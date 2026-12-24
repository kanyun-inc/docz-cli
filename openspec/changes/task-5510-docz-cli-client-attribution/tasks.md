## 1. docz-cli Client Identity Headers

- [x] 1.1 Update `DocSyncClient` (`src/client.ts`) to accept client identity options and send `X-Docz-Client` + `User-Agent` across all `fetch` calls (keeping anonymous `inspectShareLink` without `Authorization`)
- [x] 1.2 Update `src/collab/session.ts`, `src/commands.ts`, and `src/mcp.ts` so CLI sends `docz-cli/<ver>` and MCP sends `docz-mcp/<ver>`
- [x] 1.3 Add unit tests in `src/client.test.ts` and `src/collab/session.test.ts`, and add `.changeset/docz-cli-client-headers.md`

## 2. conan-docz Server Parsing, Logging & Attribution

- [x] 2.1 Add `server/internal/logutil/client_identity.go` with strict allowlist parser (`ParseDoczClientHeader`, `DoczClientForLog`, `ResolveRequestClient`) and unit tests covering credential redaction
- [x] 2.2 Add `docz_client` field to `http_access` in `server/internal/logutil/http_access.go`
- [x] 2.3 Update `server/internal/handler/files.go`, `file_grant_create.go`, `file_grant_save.go`, and `server/internal/store/postgresql.go` (`InsertFileCommitEntry` backfill when racing with Seafile callback `unknown`) to persist resolved `Client`, `ClientVersion`, and commit message prefix
- [x] 2.4 Add Go unit tests verifying `http_access` logging, credential non-leakage, and `file_commits` attribution for `docz-cli`, `docz-mcp`, and `web` fallback

## 3. Verification, test-uts & Review

- [x] 3.1 Run `docz-cli` (`pnpm typecheck && pnpm lint && pnpm test && pnpm build`) and `conan-docz` (`go test ./...`)
- [x] 3.2 Deploy `conan-docz` to `test-uts` (`--test` / email mode), execute real `docz-cli` read/write/create-sheet commands against `test-uts`, and verify `file_commits` + `http_access` logs (`docz_client`, `[REDACTED]`, 0 secret leaks)
- [x] 3.3 Sync OpenSpec artifacts to Docz, link Claro Task `#5510` & Cycle `190` board, push branches, open GitLab MR (`conan-docz`) & GitHub PR (`docz-cli`), and trigger code review
