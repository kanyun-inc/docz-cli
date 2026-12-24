## Why

当前 `docz-cli`（含 `docz mcp`）除了协同文档发布和协同表格 `sheet set` 之外，其余全部 HTTP 请求均未携带客户端身份请求头；同时 `conan-docz` 服务端：
1. `http_access` 访问日志未采集 `X-Docz-Client`，导致 Octopus 无法区分 CLI/MCP 与 Web 流量（尤其是 `v0.12.3` 支持回退复用桌面端 JWT 后，也无法再靠 token 类型间接区分）；
2. `files.go` 及目录授权文件写入接口在 `file_commits` 和 Git/Seafile commit message 中硬编码了 `"web"` / `"web: ..."`，导致 `docz write` / `upload` / `rm` / `mv` / `mkdir` / `rollback` 等写操作被直接误记为 Web 来源。

## What Changes

- **`docz-cli` 仓库**：
  - `DocSyncClient` 与 `collab/session.ts` 统一给全部出站 HTTP 请求附带 `X-Docz-Client: <client>/<version>` 与 `User-Agent: <client>/<version>`（CLI 为 `docz-cli/<ver>`，MCP 模式为 `docz-mcp/<ver>`，与现有 `sheet/univer.ts` 格式保持一致）。
  - 覆盖 `src/client.ts` 中所有直调 `fetch` 的方法（含 `catWithRef`、`save`、`mv`、`inspectShareLink`、`diagnoseFileRef`、`diagnosePath` 等，且匿名分享检查保持不发送 `Authorization`）。
- **`conan-docz` 服务端**：
  - 在 `server/internal/logutil` 新增统一 `X-Docz-Client` 白名单解析与脱敏辅助函数（仅认可 `docz-cli`、`docz-mcp`、`docz.nvim` 与安全版本号格式，非法值 fail-closed 不回显原文）。
  - `logutil/http_access.go` 在 `http_access` 结构化日志中新增 `docz_client` 字段，一次性覆盖所有只读、写文件、评论、分享、图床、`sheet create`、`trash restore` 等接口在 Octopus 中的来源统计。
  - `handler/files.go`、`handler/file_grant_create.go`、`handler/file_grant_save.go` 改为使用解析结果写入 `file_commits.client` / `client_version` 与默认 commit message 前缀，缺省或非法请求头仍回退 `"web"`。
- **明确不做**：不改动 `sheets.go` 的 `sheet create` 业务表落库（不补 `file_commits` / `sheet_cli_operations`），不修改 `audit_logs` 表结构。

## Capabilities

### New Capabilities

- `docz-cli-client-attribution`: 全链路统一传递、脱敏采集并归因 `docz-cli` / `docz-mcp` 客户端来源（HTTP 请求头、Octopus `http_access` 日志与 `file_commits` / commit message）。

### Modified Capabilities

- 无。

## Impact

- `docz-cli`：`src/client.ts`、`src/collab/session.ts`、`src/commands.ts`、`src/mcp.ts` 及单测、changeset。
- `conan-docz`：`server/internal/logutil/client_identity.go`、`server/internal/logutil/http_access.go`、`server/internal/handler/files.go`、`server/internal/handler/file_grant_create.go`、`server/internal/handler/file_grant_save.go` 及对应单元测试。
- 无数据库 schema 迁移，向后兼容旧版 `docz-cli` 与所有 Web 客户端。
- 关联 Claroflow：Epic `#4903293` / Story `#4080` / Task `#5510`。
