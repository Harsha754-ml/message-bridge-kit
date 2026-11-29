# Next.js Server-Side Token Example
Mints short-lived scoped tokens (`mbk_tok_...`) on the server so `MBK_API_KEY` never reaches the browser.
- Required env: `MBK_GATEWAY_URL`, `MBK_API_KEY`.
- Drop `token-route.ts` into `app/api/mbk/token/route.ts` in your Next.js app.
