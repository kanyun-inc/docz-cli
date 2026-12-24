## Why

`docz-cli` 目前只提供了 `sheet get` 和 `sheet set` 用于读写已有的 Univer 协同表格（`.sheet.json`），尚未提供创建新协同表格的命令；同时 Docz Skill（`skills/SKILL.md`）也没有在用户提出表格诉求时引导优先使用协同表格，导致 Agent 在 Docz 中容易退化为创建 Markdown 表格或 `.csv` 文本文件，或尝试用 `write` 直接写 `.sheet.json`。

服务端已经具备 `POST /api/spaces/{spaceId}/sheets/create` 接口（支持 API Token 与目录授权写权限），因此本次仅改动 `docz-cli`（CLI + `skills/SKILL.md` + 文档与单测），补齐 `docz sheet create` 能力并升级 Skill 版本。

## What Changes

- 在 `DocSyncClient` 新增 `createSheet` 方法，调用现有 `POST /api/spaces/{spaceId}/sheets/create`，支持超时中止与三态结果映射。
- 在 CLI `sheet` 命令组新增 `docz sheet create [target] [--json] [--timeout <ms>]`，复用统一目标解析（支持 `<space>:<path>`、Path URL、Legacy URL 与目录稳定短链子路径），自动兼容是否带 `.sheet.json` 后缀。
- 严格遵循三态契约与退出码：创建确认成功返回 `SYNCED`（退出码 `0`）、参数/鉴权/冲突等明确失败返回 `FAILED`（退出码 `1`）、网络中断/超时/`5xx`/响应损坏等不确定状态返回 `UNKNOWN`（退出码 `2`）并提示先核实目标状态再决定，不得盲目重试。
- 扩展 `src/sheet/cli.ts` 参数护栏，覆盖 `sheet create ... --json` 的异常参数结构化输出，确保不回显敏感信息。
- 更新 `skills/SKILL.md` 并升级版本（`0.17.2` → `0.18.0`）：补充 `sheet create` 命令与三态处理说明，增加「表格诉求默认引导使用 Docz 协同表格（`.sheet.json`）」规则与完整新建-写入-短链工作流。
- 同步更新 `README.md`、补齐单元测试与 `.changeset` 发布说明。

## Capabilities

### New Capabilities

- `docz-cli-sheet-create`: `docz-cli` 通过现有 Docz 服务端接口创建 Univer 协同表格（含三态输出与 JSON 护栏），以及 Docz Skill 对表格类诉求优先引导使用协同表格的规范。

### Modified Capabilities

- 无（不修改服务端接口与数据库，不修改 MCP 工具集）。

## Impact

- 改动范围仅限 `docz-cli` 仓库：`src/client.ts`、`src/commands.ts`、`src/sheet/{cli,errors,types}.ts`、`skills/SKILL.md`、`README.md`、对应单测文件及 `.changeset/`。
- 复用现有服务端端点 `POST /api/spaces/{spaceId}/sheets/create`（`{"name": "<path>"}`），无服务端变更。
- 关联 Claroflow：Epic `#4903289` / Story `#4076` / Task `#5504`。
