---
name: docz
description: Read, write, collaboratively edit, create collaborative spreadsheets (Univer Sheets), and safely search local synchronized copies of company DocSync documents. Triggers on "docs", "documents", "upload file", "read space", "docz", "DocSync", "save file", "rollback", "restore", "trash", "version history", "comment", "share link", "diff", "collab", "collaborative editing", "sheet", "spreadsheet", "table", "表格", "协同表格", "local sync", "sync root", "bulk document search", "Neovim"
version: 0.18.0
author: kris
tags:
  - docsync
  - document
  - file-sync
  - knowledge
user-invocable: true
argument-hint: "spaces | whoami | ls/cat/write/upload/mkdir/mv/rm/log/rollback/trash/restore/shortlink/diff | link info | local root | sheet create/get/set | collab cat/write/publish/bridge | comment <subcmd> | share <subcmd>"
allowed-tools: Bash(*)
---

# DocSync — Read & Write Company Documents

CLI tool `docz-cli` for reading, writing, and collaboratively editing files in DocSync (docz.zhenguanyu.com). Outputs to stdout, reads from stdin, and includes realtime collab support for AI agents and terminal editors.

## Choose the Read Source

Honor the user's source choice. Otherwise, prefer available local copies for
bulk inventories and multi-document searches; use remote commands for ordinary
single-document reads and current online facts. See [Local Sync Search](#local-sync-search).

## Auth Check

Before first authenticated remote access, verify auth with:

```bash
npx docz-cli@latest whoami
```

- **Success**: proceed
- **Failure**: tell the user to create a token at https://docz.zhenguanyu.com/settings → Account → API Tokens → New Token, then configure it:

```bash
npx docz-cli@latest login --token <your-token>
# or
export DOCSYNC_API_TOKEN=<your-token>
```

`local root` and local read-only retrieval do not require API authentication;
do not block them on `whoami` or token setup.

## Addressing

All commands use `<space>:<path>`. The `<space>` segment accepts a space name, slug, or UUID.

**Space name resolution priority**: exact name > slug > suffix match (e.g. "研发" matches "G160-研发"). If suffix matches multiple spaces, CLI rejects with an ambiguity error.

**Agent rule**: Prefer a full DocSync URL if the user provides one. If a remote command needs a space argument and you are not certain of the exact name/slug/UUID, run `npx docz-cli@latest spaces` first. Do not invent, translate, or simplify space names. Suffix matching is only a CLI fallback, not the preferred form.

```
G160-研发                    → root of space "G160-研发"
G160-研发:docs               → subdirectory
G160-研发:docs/guide.md      → specific file
```

### URL Support

Commands that take a `<space>` or `<space>:<path>` target accept DocSync URLs directly. `share cat` and `share info` accept share URLs separately. `login`, `whoami`, and `spaces` do not take document URLs.

Use `link info <url> [--json]` to inspect an ordinary DocSync URL, and use
`share info <token-or-url> [--json]` for a share link. Do not interchange these
entry points: ordinary results contain Space permission and owner metadata,
while share results contain share access, visibility, role, creator, and expiry.
In both results, `link_status` is independent from `document_status`; an
`unknown` value means the server or transport could not confirm the fact.

Supported DocSync URL formats:

- **Short URL (fileId)**: `/s/{slug}/f/{fileId}` — resolves fileId to path via API
- **Directory short URL child**: `/s/{slug}/f/{fileId}/path/to/child` — resolves the directory fileId first, then addresses a safe child below its canonical path
- **Path URL**: `/s/{slug}/path/to/file.md` — file path in URL
- **Space URL**: `/s/{slug}` — space root
- **Legacy URL**: `/spaces/{spaceId}/path/to/file` — old format, still works

```bash
npx docz-cli@latest cat https://docz.zhenguanyu.com/s/yanhongkang/f/NNjrcj8c
npx docz-cli@latest cat https://docz.zhenguanyu.com/s/yanhongkang/f/DirectoryId/nested/guide.md
npx docz-cli@latest cat https://docz.zhenguanyu.com/s/yanfa/docs/guide.md
npx docz-cli@latest ls https://docz.zhenguanyu.com/s/yanfa
npx docz-cli@latest write https://docz.zhenguanyu.com/s/yanfa/docs/guide.md 'new content'
npx docz-cli@latest collab cat https://docz.zhenguanyu.com/s/yanfa/docs/guide.md
npx docz-cli@latest rm https://docz.zhenguanyu.com/s/yanhongkang/f/NNjrcj8c
npx docz-cli@latest diff https://docz.zhenguanyu.com/s/yanfa/docs/guide.md abc1234
npx docz-cli@latest trash https://docz.zhenguanyu.com/s/yanfa
```

Treat `/s/{slug}/f/...` as a reserved stable-reference route. Never reinterpret
an invalid fileId route as a Space-root `f/...` path. A child suffix is valid
only when the fileId is an accessible directory in the same Space and every
decoded child segment is a safe relative name. Use `<space>:f/...` when the
intended literal root path begins with `f/`. `link info` supports directory
short-link children and reports the canonical child path after validating the
parent reference.

For `upload <local-file> <stable-directory-child>`, the whole resolved child is
the upload directory and the local basename is preserved. For `mv`, resolve only
the source URL; the destination argument is still a complete Space-root-relative
path and is never relative to the stable directory.

## Commands

### Basic Operations

```bash
npx docz-cli@latest spaces                                # list all spaces
npx docz-cli@latest whoami                                 # current user info
npx docz-cli@latest ls <space>[:<path>]                   # list directory
npx docz-cli@latest ls -R <space>                         # list all files recursively
npx docz-cli@latest cat <space>:<path>                    # read file to stdout
npx docz-cli@latest cat --ref <space>:<path>              # read file + print ref to stderr
npx docz-cli@latest upload <local-file> <space>[:<dir>]   # upload file
npx docz-cli@latest image upload <local-image>            # upload image to OSS, get public URL
npx docz-cli@latest mkdir <space>:<path>                  # create folder
npx docz-cli@latest mv <source> <destination-path>        # destination is Space-root-relative
npx docz-cli@latest rm <space>:<path>                     # delete (30-day trash)
npx docz-cli@latest log <space>[:<path>]                  # change history
npx docz-cli@latest diff <space>[:<path>] <commit> [<from>]  # view changes
npx docz-cli@latest shortlink <space>:<path>              # get short URL
npx docz-cli@latest link info <url> [--json]              # inspect ordinary link metadata
npx docz-cli@latest local root [--json]                   # print configured local sync root only
```

### Images in Documents

Do not store or embed images as base64 in document content (including `data:image/...;base64,...` URLs in Markdown or HTML). Base64 bloats the document and consumes AI context without making the image understandable to the model.

First upload each local image through Docz, then use the returned URL in the document:

```bash
npx docz-cli@latest image upload ./screenshot.png
```

Use `![descriptive alt text](<returned-url>)` in Markdown or `<img src="<returned-url>" alt="descriptive alt text">` in HTML. Keep useful captions or explanations as text for AI readers. If the image is currently base64-encoded, decode it to a local image file before uploading. If upload fails, preserve the draft and report the failure; do not fall back to base64 embedding.

Images go to OSS (not the Space): the returned URL is public and permanent, uses no Space quota, and works in share links / blogs without login. Supports png/jpg/webp, max 5MB.

### Safe Write (with conflict detection)

```bash
npx docz-cli@latest write <space>:<path> '<text>'         # write content (auto conflict detection)
npx docz-cli@latest write <space>:<path> -                # write from stdin
npx docz-cli@latest write --force <space>:<path> '<text>' # skip conflict detection
```

**Safe edit workflow** — always follow this sequence to avoid overwriting concurrent edits:

1. `cat <space>:<path>` — read current content
2. Apply your changes locally
3. `write <space>:<path> '<new content>'` — `write` re-fetches the file ref under the hood and rejects with **409 Conflict** if someone else has modified it in between
4. On 409: go back to step 1 (re-read latest, re-apply changes, write again)

Use `cat --ref` only if you need to display or log the Git ref; the safe-edit workflow above does not require it. Use `--force` only when you intentionally want to overwrite (e.g. fully regenerated content). Content limit: **2MB** — use `upload` for larger files.

### Realtime Collaborative Editing

For AI edits to existing text documents, prefer the `collab` path by default. It connects to the Docz realtime room over WebSocket, so it sees browser/editor content that may not have been flushed to Git yet and avoids the plain-save path that can create `.conflict.web` copies.

Use plain `cat/write` only when the edit is a simple one-shot update where no browser/editor room is expected and only persisted Git content matters.

```bash
npx docz-cli@latest collab cat <space>:<path>                         # read realtime room content, prints collab_hash to stderr
npx docz-cli@latest collab write <space>:<path> '<text>' --base-collab-hash <hash>
npx docz-cli@latest collab write <space>:<path> - --base-collab-hash <hash>
npx docz-cli@latest collab write --no-publish <space>:<path> '<text>' --base-collab-hash <hash>
npx docz-cli@latest collab publish <space>:<path>                     # flush realtime room to repo
npx docz-cli@latest collab bridge                                     # local JSONL bridge for terminal editors
```

**Collaborative edit workflow**:

1. `collab cat <space>:<path>` — read realtime content and capture `collab_hash` from stderr
2. Apply your changes locally
3. `collab write <space>:<path> - --base-collab-hash <hash>` — writes into the realtime room and publishes by default
4. On conflict: re-run `collab cat`, re-apply the change to the latest realtime content, then retry
5. On "Unknown state" / exit code 75: re-read before retrying because the server may already have processed the publish

**Agent-friendly read/write pattern**:

```bash
npx docz-cli@latest collab cat <target> > /tmp/docz-content.md 2> /tmp/docz-meta.txt
```

Edit `/tmp/docz-content.md`. Read `/tmp/docz-meta.txt` to get metadata:

```text
collab_hash: sha256:...
read_only: false
---
```

Extract `collab_hash`, then write back from stdin:

```bash
cat /tmp/docz-content.md | npx docz-cli@latest collab write <target> - --base-collab-hash <hash>
```

For collaborative edits that need to write back, always use normal `collab cat` first so the agent can capture `collab_hash`, then use `collab write --base-collab-hash`. Use `--force` only when intentionally replacing current realtime content. Use `--no-publish` when updating the room without flushing to Git yet. After a successful publish, commit history should show the client source in the commit message, for example `web: collab edit ...` or CLI/client-specific metadata if supported by the server.

**Write strategy**:

- Prefer `collab cat/write` for editing existing DocSync text documents, especially `.md`, `.txt`, `.csv`, `.html`, and docs the user may have open in Web.
- Use plain `write` to create a new text file; collaborative editing only supports existing documents.
- When the user wants to create or manage a standalone table / spreadsheet in Docz, guide them toward and default to a collaborative Sheet (`.sheet.json`) via `sheet create` + `sheet set` rather than writing a Markdown table or `.csv` file (see [Univer Sheet Collaboration](#univer-sheet-collaboration)).
- Always use `collab cat/write` when the user mentions collaboration, browser editing, CLI + browser testing, conflicts, shared editing, or reducing conflict files.
- Use plain `cat/write` only for simple one-shot updates where no active editor is expected.
- Do not mix `cat` + `collab write`; use `collab cat` to get `collab_hash`.
- Do not mix `collab cat` + plain `write` unless the user explicitly wants to bypass the realtime room.

**Connection lifecycle**:

- `collab cat`, `collab write`, and `collab publish` are short-lived commands: they open a WebSocket, finish the operation, then close it automatically.
- `collab bridge` is long-lived. It opens a realtime room and keeps the WebSocket alive until `close`, stdin EOF, or process exit.
- There is no CLI-side idle auto-close for bridge. If a test or editor integration needs "edit, wait 10 seconds, then close", the bridge caller must send `close` after waiting.

### Univer Sheet Collaboration

**When to use Sheet (default guidance for tabular requests)**:

- Whenever the user asks to create, organize, track, or maintain a table or
  spreadsheet in Docz (for example trackers, schedules, budgets, inventories,
  checklists, KPI/metrics sheets, multi-column records, or any collaborative
  table), **guide the user toward and default to creating a Docz collaborative
  Sheet (`.sheet.json`)** using `sheet create` + `sheet set`, rather than
  creating a Markdown table or `.csv` file.
- Honor explicit user overrides: if the user explicitly asks for an inline
  Markdown table inside a prose document, a plain `.csv` file, or a local
  `.xlsx` export, follow their stated format.

Univer Sheets use a separate OT collaboration path from text-document
`collab`. Never create, read, or overwrite the `.sheet.json` descriptor with
`write`, `upload`, or `cat`.

```bash
npx docz-cli@latest sheet create <space>:<path> \
  --timeout 30000 --json
npx docz-cli@latest sheet get <space>:<path.sheet.json> \
  --range 'Sheet1!A1:B2' --json
npx docz-cli@latest sheet set <space>:<path.sheet.json> \
  --range 'Sheet1!A1:B2' --values-json '[[1,2],[3,4]]' \
  --request-id '<uuid>' --timeout 30000 --json
```

**Recommended create-and-populate workflow**:

1. `npx docz-cli@latest sheet create <space>:<path> --json` — creates a new
   Univer Sheet (`.sheet.json` suffix is optional; the server appends it and
   initializes default worksheet `Sheet1`, returning canonical `path`,
   `unit_id`, and `file_ref_id`).
2. If initial rows/columns are needed, write them immediately with
   `npx docz-cli@latest sheet set <space>:<canonical-path> --range 'Sheet1!A1:...' --values-json '...' --json`.
3. Run `npx docz-cli@latest shortlink <space>:<canonical-path>` and return the
   clickable Docz link to the user.

- `sheet create` is available to owner/member (or users with directory edit
  permission). It accepts `<space>:<path>`, path URLs, legacy URLs, and
  directory short-link child URLs (`/s/{slug}/f/{dirId}/name`).
- `sheet get` is available to owner/member/viewer with read access.
- `sheet set` is available to owner/member only. Its values must be a
  rectangular two-dimensional JSON matrix matching the range.
- The session API maps Docz roles to Univer roles as owner -> owner,
  member -> editor, and viewer -> reader; authorization still comes from
  `can_read` / `can_write`, not a client-declared role.
- Treat `SYNCED`/exit 0 as confirmed, `FAILED`/exit 1 as definitely not
  applied, and `UNKNOWN`/exit 2 as possibly applied.
- Every JSON result includes `identity_resolved`: `false` plus `unit_id: null`
  means the canonical Sheet identity/session was not confirmed; `true` means
  `space_id`/`path`/`unit_id` identify the canonical Sheet or an existing
  operation even if a later phase failed.
- Handle bounded `failure_code` values by category: input/session/create
  (`authentication_required`, `sheet_arguments_invalid`,
  `sheet_target_invalid`, `sheet_path_required`, `sheet_timeout_invalid`,
  `sheet_already_exists`, `sheet_create_failed`, `sheet_create_unconfirmed`,
  `sheet_range_invalid`, `sheet_write_invalid_values`); authorization/transport
  (`collaboration_permission_denied`, `sheet_write_forbidden`,
  `collaboration_timeout`, `collaboration_unavailable`,
  `collaboration_conflict`, `initial_load_failed`); read/write SDK
  (`sheet_read_failed`, `sheet_worksheet_not_found`,
  `sheet_write_command_rejected`, `sheet_write_sdk_incompatible`,
  `sheet_write_command_failed`); and operation/confirmation
  (`operation_begin_unconfirmed`, `operation_range_unbound`,
  `sheet_identity_changed`, `operation_execution_not_claimed`,
  `pending_timeout`, `sync_confirmation_lost`, `sdk_rejected`,
  `interrupted_before_mutation`, `interrupted_after_mutation`).
- Target-resolution authentication/network errors keep their permission or
  transport code. Only an invalid or missing target is
  `sheet_target_invalid`. Never branch on raw error text.
- On `UNKNOWN` (exit 2): for `sheet create`, inspect the target path (e.g.
  `ls` or `sheet get`) before deciding whether to retry; for `sheet set`,
  preserve the request ID and reread the range before any retry. Never blindly
  replay a Sheet create or mutation.
- For `sheet set`, the CLI confirms a write only after collaboration leaves
  `SYNCED`, the Univer revision advances, and state returns to `SYNCED`; Git
  metadata is not the confirmation source.

### Version Management

```bash
npx docz-cli@latest log <space>:<path>                    # show commit history
npx docz-cli@latest rollback <space>:<path> <commit>      # rollback file to a specific commit
npx docz-cli@latest trash <space>                         # list deleted files (30-day retention)
npx docz-cli@latest restore <space>:<path> <commit>       # restore deleted file
```

### Comments

```bash
npx docz-cli@latest comment list <space>:<path>           # list comments on a file
npx docz-cli@latest comment add <space>:<path> '<msg>'    # add comment
npx docz-cli@latest comment add <space>:<path> '<msg>' --quote '<text>'   # selection comment (highlighted in Web UI)
# IMPORTANT: --quote must be plain text with all Markdown formatting removed.
# The Web UI highlights by searching rendered text, so Markdown syntax (**, #, [](), etc.) won't match.
# Example: if source is "**重要**的[设计文档](url)", quote should be "重要的设计文档".
npx docz-cli@latest comment reply <space> <id> '<msg>'    # reply to comment
npx docz-cli@latest comment close <space> <id>            # close comment
npx docz-cli@latest comment rm <space> <id>               # delete comment
```

### Share Links

```bash
npx docz-cli@latest share create <space>:<path> [--expires 7d] [--users user@co.com]
npx docz-cli@latest share create <url> [--expires 7d]      # create share link from normal DocSync URL
npx docz-cli@latest share list <space> [--file <path>]
npx docz-cli@latest share update <space> <link-id> [--expires 30d]
npx docz-cli@latest share cat <token-or-url> [--raw]
npx docz-cli@latest share info <token-or-url> [--json]     # inspect share-specific metadata
npx docz-cli@latest share rm <space> <link-id>
```

### Diff

View what changed in a commit or compare two commits:

```bash
npx docz-cli@latest diff G160-研发:docs/guide.md af0fb9b          # file-level diff
npx docz-cli@latest diff G160-研发:docs/guide.md af0fb9b b2c3d4e  # compare two commits
npx docz-cli@latest diff G160-研发 af0fb9b                         # space-level: which files changed
```

### Local Sync Search

- Use the user's local path or discover the sync root with `local root --json`;
  do not guess a root. Resolve unclear targets before searching, and keep reads
  within the task's scope. No separate local-search confirmation is needed.
- If the local copy is unavailable, continue remotely unless the user requested
  local-only access; in that case, report the limitation.
- Identify results as local. The copy may be stale or incomplete; verify remote
  state when the conclusion requires current online facts.
- Save large inventories outside the sync root and summarize them, avoiding
  repeated queries caused by truncated output.
- Never write synchronized local files. Before editing, reread current remote
  content and follow the write workflows above: `collab cat/write` for existing
  text, `write` for new text, and the corresponding CLI commands for other
  mutations. If collaboration is unavailable, fall back to remote `cat/write`.

### Neovim / Terminal Editor Bridge

The repo includes a minimal `docz.nvim` plugin under `plugins/nvim`. It shells out to `docz collab bridge`, which speaks local JSONL over stdio and keeps the Neovim buffer connected to the Docz realtime room. Use bridge only for real terminal editor integrations; for ordinary AI/scripted edits, use `collab cat/write`.

```vim
:DoczCollabOpen <space>:<path>
:DoczCollabPublish
:DoczCollabStatus
:DoczCollabClose
```

Bridge protocol summary for editor integrations:

- `open` opens the realtime room and returns content/hash.
- `local_change` sends local buffer content with `base_hash`.
- `publish` flushes the room to the Docz repository.
- `status` reports connection/read state.
- `close` closes the realtime room.

## Unix Pipes

`cat` writes to stdout. `write ... -` reads from stdin. Combine freely with standard Unix tools.

**Search content:**
```bash
npx docz-cli@latest cat G160-研发:docs/guide.md | grep -i "deploy"
npx docz-cli@latest cat G160-研发:docs/guide.md | grep -n "TODO"
```

**Extract and transform:**
```bash
npx docz-cli@latest cat G160-研发:data.csv | cut -d',' -f1,3 | head -20
npx docz-cli@latest cat G160-研发:data.csv | awk -F',' '$3 > 1000 {print $1, $3}'
npx docz-cli@latest cat G160-研发:report.md | wc -l
```

**Read → process → write back:**
```bash
npx docz-cli@latest cat 吴鹏飞:config.md | sed 's/old-value/new-value/g' | npx docz-cli@latest write 吴鹏飞:config.md -
```

**Generate and upload:**
```bash
echo "# Auto-generated at $(date)" | npx docz-cli@latest write 吴鹏飞:notes/auto.md -
cat local-file.md | npx docz-cli@latest write 吴鹏飞:docs/remote.md -
```

**Combine multiple files:**
```bash
for f in intro.md body.md conclusion.md; do
  npx docz-cli@latest cat G160-研发:chapters/$f
done | npx docz-cli@latest write G160-研发:full-report.md -
```

## Tips

- Use `npx docz-cli@latest` to always run the latest version.
- Prefer pipes over multiple round-trips. `cat | grep` is one operation, not two.
- `cat` returns raw text — pipe to `head`, `tail`, `grep`, `awk`, `sed`, `wc`, `sort`, `uniq` as needed.
- For CSV data, use `cut`, `awk`, and `sort`.
- `write` overwrites the entire file (not append). To append, `cat` first, combine, then `write` back.
- For active collaborative editing, use `collab cat` + `collab write --base-collab-hash`; this reads and writes the realtime room over WebSocket.
- `write` has a 2MB limit. For larger files, use `upload`.
- `write` detects concurrent edits automatically. If conflict occurs, re-read and retry.
- `collab write` requires `--base-collab-hash` unless `--force` is set. If conflict occurs, re-run `collab cat` and retry against the latest realtime content.
- `rm` moves to trash (recoverable for 30 days), not permanent delete. Use `trash` + `restore` to recover.
- Text files (.md, .csv, .html) work with `cat`. Binary files (images, PDF) use `upload` only.
- For document images, follow **Images in Documents**: upload through `image upload` first and reference the returned URL; never embed base64 image data.
- After writing a file, use `shortlink` to get a clickable URL for the user.
- Backend is Git: every write creates a commit. Use `log` to see history, `diff` to see changes.
- Any DocSync URL can be pasted directly into any command. Supports short URLs (`/s/slug/f/fileId`), directory short-link children (`/s/slug/f/fileId/child`), path URLs (`/s/slug/path/to/file`), and legacy URLs (`/spaces/id/path`).
- `--quote` creates a selection comment: the quoted text is highlighted in Web UI. The quote must be **plain text** (strip all Markdown formatting like `**`, `#`, `[]()`, `` ` `` before passing). Use 10+ characters to avoid ambiguous matches.
