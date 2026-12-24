# docz-cli-client-attribution Specification

## ADDED Requirements

### Requirement: Send client identity headers on all docz-cli and docz-mcp HTTP requests
`docz-cli` SHALL attach `X-Docz-Client` and `User-Agent` headers formatted as `<client>/<version>` (or `<client>` when version is absent) on every outbound HTTP request in `DocSyncClient` and `resolveCollabSession`, using `docz-cli` in CLI mode and `docz-mcp` in MCP mode. Anonymous endpoints such as unauthenticated `inspectShareLink` SHALL still include client identity headers without adding an `Authorization` header.

#### Scenario: CLI read and write requests carry docz-cli headers
- **WHEN** `DocSyncClient` executes `listSpaces`, `cat`, `catWithRef`, `save`, `mv`, `createSheet`, `inspectShareLink`, or link diagnostics in CLI mode
- **THEN** every HTTP request includes `X-Docz-Client: docz-cli/<version>` and `User-Agent: docz-cli/<version>`

#### Scenario: MCP tool requests carry docz-mcp headers
- **WHEN** `docz mcp` constructs its `DocSyncClient` or opens a collaborative session
- **THEN** outbound HTTP requests include `X-Docz-Client: docz-mcp/<version>` and `User-Agent: docz-mcp/<version>`

### Requirement: Log sanitized docz_client in server http_access logs
`conan-docz` `HTTPRequestLogger` SHALL emit a structured `docz_client` field on every `http_access` log event parsed from `X-Docz-Client` via a strict allowlist (`docz-cli`, `docz-mcp`, `docz.nvim` with optional safe version). Absent headers SHALL log empty string; malformed or non-allowlisted non-empty headers SHALL fail closed as `[REDACTED]` and MUST NEVER leak raw header values or credentials.

#### Scenario: Valid CLI header is logged in http_access
- **WHEN** a request arrives with `X-Docz-Client: docz-cli/0.13.0`
- **THEN** the `http_access` event contains `docz_client=docz-cli/0.13.0`

#### Scenario: Poisoned header fails closed without leaking credentials
- **WHEN** a request arrives with `X-Docz-Client: Bearer FAKE_SECRET_TOKEN`
- **THEN** the `http_access` event contains `docz_client=[REDACTED]` and zero occurrences of `FAKE_SECRET_TOKEN`

### Requirement: Attribute file commits and default commit messages to resolved client
File write handlers (`files.go`, `file_grant_create.go`, `file_grant_save.go`) SHALL resolve `(client, clientVersion)` from `X-Docz-Client` using the shared allowlist parser, falling back to `("web", "")` when absent or invalid, and persist `Client` and `ClientVersion` into `file_commits` as well as using `<client>: ...` for default commit messages.

#### Scenario: docz write records docz-cli in file_commits
- **WHEN** a client calls `POST /api/spaces/{id}/files/save` with `X-Docz-Client: docz-cli/0.13.0`
- **THEN** `file_commits` stores `client = "docz-cli"`, `client_version = "0.13.0"`, and default commit message starts with `docz-cli: edit `

#### Scenario: Web request without header preserves web attribution
- **WHEN** a browser calls `POST /api/spaces/{id}/files/save` without `X-Docz-Client`
- **THEN** `file_commits` stores `client = "web"`, `client_version = ""`, and default commit message starts with `web: edit `
