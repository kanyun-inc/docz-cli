# local-sync-root-discovery Spec

## ADDED Requirements

### Requirement: CLI discovers only the configured synchronization root
docz-cli SHALL provide `local root [--json]` to read the DocSync client's configured `sync_dir` without connecting to daemon IPC, requiring authentication, or enumerating synchronized content.

#### Scenario: Existing synchronization root is reported
- **WHEN** client `config.json` contains an absolute `sync_dir` that exists as a directory
- **THEN** the command outputs that root, reports `exists=true` and `freshness=unknown`, and exits 0

#### Scenario: Configured synchronization root is missing
- **WHEN** client configuration is valid but the configured root does not exist
- **THEN** the command still outputs the configured root, reports `exists=false`, warns the caller, and exits 2

#### Scenario: Client configuration is unavailable or invalid
- **WHEN** `config.json` is missing, malformed, lacks `sync_dir`, or contains a relative path
- **THEN** the command reports a configuration error and exits 1 without printing secrets

#### Scenario: Custom client data directory is used
- **WHEN** `--client-data-dir` or `DOCSYNC_CLIENT_DATA_DIR` is set
- **THEN** the explicit option takes precedence over the environment, which takes precedence over the default `~/.docsync`

### Requirement: Read source follows task scope and freshness needs
The Docz skill SHALL honor the user's source choice. Otherwise, bulk retrieval prefers available local copies, while ordinary single-document reads and current online facts use remote commands.

#### Scenario: Bulk retrieval uses a local copy
- **WHEN** a bulk task has an available local copy and no conflicting source restriction
- **THEN** the Agent uses the supplied path or `local root --json`, resolves the target, and retrieves within task scope without separate confirmation or API authentication
- **AND** it labels results as local and verifies remote state when current online facts are required

#### Scenario: Local source is unavailable
- **WHEN** the requested local source cannot be used
- **THEN** the Agent continues remotely unless the user requested local-only access, in which case it reports the limitation

### Requirement: Agents never write synchronized local files
The Docz skill MUST route every mutation through Docz CLI or API commands.

#### Scenario: Existing supported text document is edited
- **WHEN** local search identifies an existing supported text document
- **THEN** the Agent re-reads realtime content with `collab cat` and writes with `collab write --base-collab-hash`

#### Scenario: New text document is created
- **WHEN** the requested target does not exist
- **THEN** the Agent uses plain `write` because collaborative editing cannot create files

#### Scenario: Collaboration is unavailable
- **WHEN** realtime collaboration cannot be used for an existing file
- **THEN** the Agent falls back to remote `cat/write` and MUST NOT modify the local synchronized copy

#### Scenario: Other mutations are requested
- **WHEN** the task uploads, creates a directory, moves, renames, or deletes content
- **THEN** the Agent uses `upload`, `mkdir`, `mv`, or `rm` respectively and performs no local filesystem mutation
