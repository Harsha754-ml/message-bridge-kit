# Static Site + Backend Proxy Integration

Static HTML/JS sites must never hold API keys. Route requests through a lightweight backend proxy that attaches `Authorization: Bearer <MBK_API_KEY>`. See [examples/static-proxy/proxy.mjs](../examples/static-proxy/proxy.mjs).
