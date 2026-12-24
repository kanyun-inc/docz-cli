## 1. CLI Implementation

- [x] 1.1 Add `CreateSheetResult` and `DocSyncClient.createSheet` in `src/client.ts` with abort signal support and `2xx` payload shape validation
- [x] 1.2 Extend `src/sheet/errors.ts`, `src/sheet/types.ts`, and `src/sheet/cli.ts` to support `sheet create` failure codes, result types, and `--json` argv guard
- [x] 1.3 Add `executeSheetCreate` and register `docz sheet create [target] [--json] [--timeout <ms>]` in `src/commands.ts` with three-state (`SYNCED`/`FAILED`/`UNKNOWN`) handling and exit codes `0`/`1`/`2`

## 2. Skill & Documentation

- [x] 2.1 Update `skills/SKILL.md` (bump version `0.17.2` → `0.18.0`): add `sheet create` docs, three-state workflow, and default guidance to use Docz collaborative Sheets (`.sheet.json`) for tabular/spreadsheet requests
- [x] 2.2 Update `README.md` command table and examples for `sheet create`
- [x] 2.3 Add `.changeset/sheet-create-and-skill-guidance.md` for `docz-cli` minor release

## 3. Verification & Delivery

- [x] 3.1 Add unit tests covering `client.createSheet`, `sheet create` CLI JSON guard, success/409/403/400/5xx/timeout/network-error/malformed-2xx/interrupt three-state behavior, and credential non-leakage
- [x] 3.2 Run `pnpm typecheck`, `pnpm lint`, `pnpm test` (335 passed, 1 live integration test skipped), and `pnpm build`
- [x] 3.3 Sync OpenSpec artifacts to Docz, link Claro Task `#5504` and add to active cycle board, commit, push, and open GitHub PR
