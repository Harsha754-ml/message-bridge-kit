# FastAPI (Python) Webhook Example
Verifies `X-MBK-Signature` (`t=<ts>,v1=<hex>`) against raw request bytes using `hmac.compare_digest`.
- Required env: `MBK_WEBHOOK_SECRET`.
- Run: `pip install fastapi uvicorn && uvicorn main:app --port 5001`
