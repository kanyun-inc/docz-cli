# docz-cli-sheet-create Specification

## ADDED Requirements

### Requirement: Create a Univer Sheet via CLI with three-state reporting
`docz sheet create <target> [--json] [--timeout <ms>]` SHALL resolve `<target>` through the unified DocSync target resolver (supporting `<space>:<path>`, path URLs, legacy URLs, and directory short-link child paths), call `POST /api/spaces/{spaceId}/sheets/create`, and report `SYNCED` (exit 0), `FAILED` (exit 1), or `UNKNOWN` (exit 2) without exposing credentials or raw sensitive URLs.

#### Scenario: Create a new Sheet with omitted suffix
- **WHEN** an authorized user runs `docz sheet create G160-研发:docs/budget --json`
- **THEN** the CLI sends `POST /api/spaces/{spaceId}/sheets/create` with `{"name":"docs/budget"}`, returns `outcome: "SYNCED"`, `phase: "create"`, `identity_resolved: true`, canonical `path: "docs/budget.sheet.json"`, `unit_id`, and `file_ref_id`, and exits 0

#### Scenario: Target already exists
- **WHEN** the server returns `409 Conflict` for an existing sheet path
- **THEN** the CLI returns `outcome: "FAILED"`, `phase: "create"`, `identity_resolved: false`, `unit_id: null`, `failure_code: "sheet_already_exists"`, and exits 1

#### Scenario: Viewer or unauthorized user attempts creation
- **WHEN** the server returns `403 Forbidden`
- **THEN** the CLI returns `outcome: "FAILED"`, `failure_code: "sheet_write_forbidden"`, and exits 1

#### Scenario: Creation request times out, disconnects, or receives 5xx
- **WHEN** the `POST /sheets/create` request times out, fails at the transport layer, receives a `5xx` response, or returns a malformed `2xx` payload
- **THEN** the CLI returns `outcome: "UNKNOWN"`, `phase: "create"`, `identity_resolved: false`, `unit_id: null`, a bounded `failure_code`, and a warning instructing the caller to inspect the target path before retrying, and exits 2

#### Scenario: Invalid CLI arguments in JSON mode
- **WHEN** a caller invokes `docz sheet create` with `--json` and invalid or missing option values (such as `--timeout --json` or an unknown option)
- **THEN** the CLI emits bounded JSON with `outcome: "FAILED"`, `phase: "validate"`, `failure_code: "sheet_arguments_invalid"` without echoing raw argv, and exits 1

### Requirement: Guide users to Docz collaborative Sheets for spreadsheet requests in Docz Skill
`skills/SKILL.md` SHALL bump its skill version and instruct agents to prefer and guide users toward Docz collaborative Sheets (`.sheet.json`) via `sheet create` + `sheet set` + `shortlink` whenever the user has a tabular or spreadsheet requirement in Docz, unless the user explicitly asks for Markdown tables, `.csv`, or another format.

#### Scenario: Agent handles a table creation request in Docz
- **WHEN** a user asks to create or organize a table/tracker/spreadsheet in Docz without requesting a specific text format
- **THEN** `skills/SKILL.md` instructs the agent to recommend and create a `.sheet.json` collaborative Sheet using `docz sheet create`, populate values with `docz sheet set`, and share the `shortlink` instead of creating a `.md` table or `.csv` file
