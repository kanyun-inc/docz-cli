---
"docz-cli": patch
---

Fall back to DocSync desktop client credentials (`~/.docsync/config.json` or `$DOCSYNC_CLIENT_DATA_DIR/config.json`) in read-only mode when `DOCSYNC_API_TOKEN` and `~/.docz/config.json` are not configured, and fall back to the desktop client's `server_url` for base URL resolution.
