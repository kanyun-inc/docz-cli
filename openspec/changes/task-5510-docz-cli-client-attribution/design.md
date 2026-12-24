## Context

`docz-cli` 已有 `X-Docz-Client: docz-cli/<ver>` 约定（位于 `src/sheet/univer.ts`），但仅用于 Univer 协同代理。其余 HTTP 接口请求未发送任何客户端标识头；服务端 `logutil/http_access.go` 仅记录 `user_agent` 和 `docsync_client`（`X-DocSync-Client`），且 `files.go` 等写接口将 `file_commits.client` 硬编码为 `"web"`。

## Goals / Non-Goals

**Goals**
1. `docz-cli` 所有出站 HTTP 请求（CLI 与 MCP 模式、全部直调 `fetch` 方法及 `/api/collab/session`）统一发送 `X-Docz-Client` 与 `User-Agent`。
2. `conan-docz` 服务端 `http_access` 日志新增结构化字段 `docz_client`，严格防凭证/脏数据注入（fail closed）。
3. `conan-docz` 文件写操作（`save`/`upload`/`upload-folder`/`mkdir`/`rename`/`delete`/`rollback`/`move` 及共享目录新建/保存）统一解析 `X-Docz-Client` 并写入 `file_commits.client`、`file_commits.client_version` 与默认 commit message 前缀。
4. 在 `test-uts` 环境完成真实部署与端到端验证。

**Non-Goals**
- 不修改 `sheets.go` 新建表格的业务表落库逻辑（仍通过 `http_access.docz_client` 统计）。
- 不修改 `audit_logs` 表结构或新增数据库迁移。
- 不修改现有 `X-DocSync-Client`（桌面/daemon 同步客户端）语义。

## Decisions

### 1. 请求头协议与 `docz-cli` 注入策略
- 统一格式：`<client>/<version>`（无版本时为 `<client>`），其中 CLI 模式为 `docz-cli/<__VERSION__>`，MCP 模式为 `docz-mcp/<__VERSION__>`。
- `DocSyncClient` 构造函数保持第 3 参数向后兼容：接受 `AbortSignal | DocSyncClientOptions`（`{ signal?, clientName?, clientVersion? }`），通过统一 `buildHeaders(extra, includeAuth)` 注入 `X-Docz-Client` 与 `User-Agent`，覆盖 `request`、`requestText`、`catWithRef`、`save`、`mv`、`inspectShareLink`（保持匿名不发 `Authorization`）和 `requestDiagnostic`。
- `src/collab/session.ts` 在 `POST /api/collab/session` 中使用 `options.client` 与 `options.clientVersion` 构造相同的 `X-Docz-Client` 与 `User-Agent`。

### 2. 服务端统一白名单解析与脱敏（`server/internal/logutil/client_identity.go`）
- 允许客户端白名单：`docz-cli`、`docz-mcp`、`docz.nvim`。
- 版本号校验：可选，若提供须匹配 `^[A-Za-z0-9._+-]{1,64}$`，整值长度不超过 `128`，禁止空白、控制字符或斜杠后多余段。
- 两个导出入口：
  - `DoczClientForLog(r *http.Request) string`：头为空返回 `""`；合法返回 `<client>` 或 `<client>/<version>`；非空但非法时 fail closed 返回 `"[REDACTED]"`，绝不回显原始值（防止调用方误将 token 填入该头导致日志泄漏）。
  - `ResolveRequestClient(r *http.Request) (client, version string)`：合法返回 `(client, version)`，否则回退 `("web", "")`。

### 3. 访问日志与写操作归因
- `logutil/http_access.go` 在 `LogEvent("http_access", ...)` 中新增 `"docz_client", DoczClientForLog(r)`，与 `docsync_client` 并列。
- `handler/files.go`、`handler/file_grant_create.go`、`handler/file_grant_save.go` 调用 `logutil.ResolveRequestClient(r)`：
  - 写入 `model.FileCommit{ Client: reqClient, ClientVersion: reqClientVersion, ... }`；
  - 默认 commit message 前缀由硬编码 `"web: ..."` 改为 `fmt.Sprintf("%s: ...", reqClient, ...)`；用户显式传入自定义 `body.Message`（如 `docz write -m`）时继续保留自定义消息；
  - `recordRenamedFileCommits`、`recordDeletedFileCommits`、`recordAddedFileCommits` 增加 `(client, clientVersion)` 参数，无请求上下文（如后台补偿）统一传 `"web", ""`。
- `store/postgresql.go` 的 `InsertFileCommitEntry` 冲突策略从 `ON CONFLICT (file_ref_id, commit_hash) DO NOTHING` 升级为仅当既有行 `client IN ('', 'unknown')` 且新值非 `unknown` 时回填 `client` 与 `client_version`，避免 Seafile 异步 `repo-updated` 回调（`ReconcileFileCommitEntry` 写入 `unknown`）早于同步写 handler 导致真实的 `docz-cli` / `docz-mcp` / `web` 归因丢失。

## Risks / Trade-offs

- 若外部脚本伪造合法格式的 `X-Docz-Client: docz-cli/1.0`，该头仅用于来源统计与提交归因，不参与任何鉴权或权限判定，无权限提升风险。
- 旧版未升级的 `docz-cli` 不发该头，服务端回退 `"web"`，与现状完全兼容。
