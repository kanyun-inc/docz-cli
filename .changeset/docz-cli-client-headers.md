---
"docz-cli": patch
---

Attach `X-Docz-Client` and `User-Agent` headers (`docz-cli/<version>` in CLI mode, `docz-mcp/<version>` in MCP mode) across all outbound HTTP requests in `DocSyncClient` and `resolveCollabSession`.
