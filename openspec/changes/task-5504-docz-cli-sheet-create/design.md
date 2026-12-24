## Context

Docz 服务端已提供 `POST /api/spaces/{spaceId}/sheets/create` 接口：
- 鉴权：复用 `middleware.JWTAuth`（支持 JWT 与 API Token）。
- 权限：Space `owner`/`member` 以及开启目录授权后的可编辑授权用户可创建；`viewer` 或无权限返回 `403`。
- 入参：`{"name": "<relative-path>"}`（自动补全 `.sheet.json` 后缀并经 `validatePortablePath` 校验；目标已存在返回 `409`；目标检查失败返回 `503`）。
- 成功返回（`200 OK`）：`{"unit_id": "...", "file_path": "...sheet.json", "file_id": "...", "id": "..."}`，默认初始化工作表 `Sheet1`。

当前 `docz-cli` 的 `sheet` 子命令仅有 `get` 和 `set`，且 `src/sheet/cli.ts`、`prepareSheetCommand` 与 `SheetCLIResult` 均面向需要 `--range` 的读写命令设计。

## Goals / Non-Goals

**Goals**
1. 新增 `docz sheet create [target] [--json] [--timeout <ms>]`，与现有 `sheet get/set` 的输出结构、错误码收敛策略、退出码（`0`/`1`/`2`）和凭证脱敏规范保持一致。
2. 正确处理网络请求三态：成功（`SYNCED` / exit 0）、明确失败（`FAILED` / exit 1）、未知态（`UNKNOWN` / exit 2，包括超时、断连、请求发出后收到中断信号、`5xx`、或 `2xx` 响应体结构异常）。
3. 更新 `skills/SKILL.md`（升级至 `0.18.0`），明确当用户在 Docz 中有新建/整理/维护表格诉求时，优先引导使用协同表格（`.sheet.json`）并给出 `sheet create` → `sheet set` → `shortlink` 标准工作流。

**Non-Goals**
- 不修改 `conan-docz` 服务端代码或数据库。
- 本次不在 `src/mcp.ts` 新增 MCP sheet 工具（当前 `sheet get/set` 亦仅提供 CLI）。
- 本次 `sheet create` 创建标准空白协同表格（默认 `Sheet1`），数据填充复用 `docz sheet set`，不引入自定义 snapshot 组装逻辑。

## Decisions

### 1. API 客户端调用与响应校验（`src/client.ts`）

新增 `CreateSheetResult` 接口与 `DocSyncClient.createSheet(spaceId, name, signal?)`：
- 直接向 `/api/spaces/${spaceId}/sheets/create` 发送 `POST` JSON `{ name }`，通过 `Authorization: Bearer` 传 token。
- 复用 `DocSyncHTTPError` 保留 HTTP 状态码与服务端 `error` 字段（不向上透传敏感 URL 或 token）。
- 校验 `2xx` 响应体中 `unit_id` 与 `file_path` 均为非空字符串；若响应不可解析或缺少关键字段，抛出受控异常并在上层归类为 `UNKNOWN`（`sheet_create_unconfirmed`），避免服务端已创建却误报失败。

### 2. 三态与失败码映射（`src/sheet/errors.ts`, `src/sheet/types.ts`, `src/commands.ts`）

扩展 `SheetFailureCode` 新增：
- `sheet_already_exists`：服务端返回 `409 Conflict`。
- `sheet_create_failed`：其他明确拒绝的 `4xx` 错误。
- `sheet_create_unconfirmed`：请求发出后结果无法确认（网络异常、`2xx` 响应不完整等）。

三态分类规则：
- **请求发出前校验失败** → `FAILED`（exit 1）：
  - 缺少 `target` → `sheet_target_invalid`
  - `path` 为空或以 `/` 结尾 → `sheet_path_required`
  - `timeout` 非法（非有限正数或 `> 30000`）→ `sheet_timeout_invalid`
  - 未登录 / 无 token → `authentication_required`
  - `resolveTarget` 失败 → `collaboration_permission_denied` / `collaboration_timeout` / `collaboration_unavailable` / `sheet_target_invalid`
  - 发送前收到 `SIGINT`/`SIGTERM` → `interrupted_before_mutation`
- **服务端明确 4xx 拒绝** → `FAILED`（exit 1）：
  - `400` / `404` → `sheet_target_invalid`
  - `401` → `collaboration_permission_denied`
  - `403` → `sheet_write_forbidden`
  - `409` → `sheet_already_exists`
  - `429` → `collaboration_unavailable`
  - 其他 `4xx` → `sheet_create_failed`
- **结果未知** → `UNKNOWN`（exit 2）：
  - 发送后收到 `SIGINT`/`SIGTERM` → `interrupted_after_mutation`
  - 超时（`AbortError`/`TimeoutError`）→ `collaboration_timeout`
  - 服务端 `5xx` → `collaboration_unavailable`
  - 传输层异常或 `2xx` 响应体损坏 → `sheet_create_unconfirmed`
  - 统一附加 `warning` 提示调用方先用 `docz ls` / `docz sheet get` 核实目标路径状态，不可盲目重试。

### 3. JSON 输出契约与 CLI 参数护栏（`src/sheet/cli.ts`, `src/sheet/types.ts`）

- `isSheetJSONInvocation` 放行 `argv[1] === 'create'`，保证 `docz sheet create --timeout --json` 等非法参数仍输出结构化 JSON（`sheet_arguments_invalid`，exit 1）而不泄露原始 argv。
- `SheetCommandResult` 允许 `phase: 'create'` 并增加可选 `file_ref_id?: string`；新增 `SheetUnknownCreateResult`（`outcome: 'UNKNOWN'`, `phase: 'create'`, `unit_id: null`, `identity_resolved: false`, `collaboration_status: 'UNAVAILABLE'`, `range: null`），保持 `identity_resolved` 语义严格一致（只有拿到服务端规范 `unit_id` 时才为 `true`）。
- 人类可读模式（非 `--json`）：成功输出 `Created: <path> (unit_id: <unit_id>, file_id: <file_ref_id>)` 到 stdout；失败或未知态按 `printSheetResult` 输出到 stderr 并设置退出码 `1` 或 `2`。

### 4. Docz Skill 引导策略与版本升级（`skills/SKILL.md`）

- 版本号由 `0.17.2` 升级为 `0.18.0`。
- `description` 与 `argument-hint` 增加表格相关触发词和 `sheet create`。
- 在 `Univer Sheet Collaboration` 小节顶部新增 **When to Use Collaborative Sheets** 规则：
  - 当用户在 Docz 中有创建/整理/维护表格、台账、排期、统计清单、多列数据表或在线多人编辑表格的诉求时，默认引导并优先创建 Docz 协同表格（`.sheet.json`），通过 `sheet create` + `sheet set` 完成创建与写入，再通过 `shortlink` 返回访问链接；
  - 明确例外：用户明确要求 Markdown 内嵌小表、`.csv` 纯文本或本地 `.xlsx` 时尊重用户指定；
  - 强调禁止使用 `write` / `upload` 创建或覆写 `.sheet.json`，并完整列出 `sheet create` 的三态退出码、错误码及未知态核实流程。

## Risks / Trade-offs

- 服务端 `handleSheetCreateWithGuard` 在写文件后若注册 Univer 失败会返回 `500` 且可能残留无 meta 的 `.sheet.json`；CLI 将 `5xx` 归类为 `UNKNOWN`（exit 2）并提示先核实目标状态，可防止自动重试掩盖问题。
- 本次未在服务端新增幂等 `request_id`，因此 `UNKNOWN` 场景依赖调用方先查后处理（符合当前三态规范）。
