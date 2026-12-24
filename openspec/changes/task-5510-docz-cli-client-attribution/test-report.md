# Task #5510 验证报告（单元测试 + test-uts 实测）

## 1. 单元测试与静态检查

### `docz-cli`（分支 `feature/task-5510-docz-cli-client-attribution`）
- `pnpm typecheck`（`tsc --noEmit`）：通过
- `pnpm lint`（`biome check`，37 files）：通过
- `pnpm test`（`vitest run`）：12 passed / 1 skipped（13 files），**336 passed** / 1 skipped（`src/sheet/univer.integration.test.ts` 需真实环境变量跳过）
  - 新增 `src/client.test.ts` 用例覆盖 `listSpaces`、`cat`、`catWithRef`、`save`、`mv`、`diagnosePath`、匿名 `inspectShareLink`（确认不发 `Authorization` 但仍带 `X-Docz-Client` & `User-Agent`）以及 `docz-mcp` 模式
  - 更新 `src/collab/session.test.ts` 验证 `/api/collab/session` 携带 `X-Docz-Client` 与 `User-Agent`
- `pnpm build`（`tsup` ESM + DTS）：通过

### `conan-docz`（分支 `feature/task-5510-docz-cli-client-attribution`）
- `cd server && go test ./...`：全量 28 个有测 package 全部通过
  - `internal/logutil/client_identity_test.go`：验证合法头解析、非法头回退 `web`、日志 `docz_client=[REDACTED]` 及假凭证 `FAKE_ACCESS_LOG_HEADER_SECRET_7744` 命中数为 0
  - `internal/handler/files_client_attribution_test.go`：验证 `save` / `upload` / `rename` / `delete` / `mkdir` / `rollback` 的 `file_commits.client` / `client_version` 与 commit message 前缀，以及非法头回退 `web`
  - `internal/store`：通过

## 2. `test-uts` 真机端到端验证

- 部署命令：`bash scripts/deploy/test-uts/docsync.sh --test`（email 模式，`https://docz-test-uts.zhenguanyu.com`），部署与 `docsync` / `docsync-message` / `docsync-collector` 健康检查及 USIP 探测全通过。
- 测试用户：`uts-cli-attr-1798104135@test.local`（Space `99338ee2-acb0-44e2-a419-b373081f58e3`）。
- 使用新构建 `docz-cli` 执行：`spaces`、`mkdir`、`write`、`cat`、`upload`、`mv`、`shortlink`、`link info`、`sheet create`、`sheet set`、`sheet get`、`rm`，并对照发送无头 `curl`（web）与携带 `X-Docz-Client: Bearer FAKE_UTS_CLIENT_HDR_SECRET_1798104135` 的非法头 `curl`。

### PostgreSQL `file_commits` 实测结果
| `commit_path` | `change_type` | `client` | `client_version` | `message` |
|---|---|---|---|---|
| `verify-1798104135/note.md` | `A` | `docz-cli` | `0.13.0` | `docz-cli: edit verify-1798104135/note.md` |
| `verify-1798104135/uts-upload.XXXXXX.md` | `A` | `docz-cli` | `0.13.0` | `docz-cli: upload uts-upload.XXXXXX.md` |
| `verify-1798104135/note-renamed.md` | `R` | `docz-cli` | `0.13.0` | `docz-cli: rename verify-1798104135/note.md → verify-1798104135/note-renamed.md` |
| `verify-1798104135/note-renamed.md` | `D` | `docz-cli` | `0.13.0` | `docz-cli: delete verify-1798104135/note-renamed.md` |
| `verify-1798104135/from-web.md` | `A` | `web` | `""` | `web: edit verify-1798104135/from-web.md` |
| `verify-1798104135/from-poison.md` | `A` | `web` | `""` | `web: edit verify-1798104135/from-poison.md` |

### 服务端 `http_access` 日志实测结果（`/home/docsyncbox/docsync/logs/server-2026-12-24-5.log`）
- 命中 `docz_client=docz-cli/0.13.0` 共 **25 条**，完整覆盖 `GET /api/spaces`、`POST /files/mkdir`、`GET /blob/...`、`POST /files/save`、`POST /files/upload`、`POST /files/rename`、`GET /file-ref`、`GET /api/file-refs/.../diagnostic`、`POST /sheets/create`、`GET /sheets/session`、`POST/PATCH /sheets/operations`、`POST /files/delete`。
- 非法头请求命中 `docz_client=[REDACTED]`（1 条），假凭证 `FAKE_UTS_CLIENT_HDR_SECRET_1798104135` 在全日志中出现次数为 **0**。

## 3. Web E2E 说明
- 本次变更不涉及 Web 前端 UI 交互逻辑，故未新增或执行 Web E2E case；已由 Go 单测、`docz-cli` 单测和 `test-uts` 真实 HTTP + DB + 日志端到端验证覆盖核心路径。
