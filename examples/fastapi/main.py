import hashlib
import hmac
import os
import time
from fastapi import FastAPI, HTTPException, Request

app = FastAPI(title="MessageBridge Kit FastAPI Webhook Example")
WEBHOOK_SECRET = os.environ.get("MBK_WEBHOOK_SECRET", "")


def verify_mbk_signature(raw_body: bytes, header: str, secret: str, tolerance: int = 300) -> bool:
    parts = dict(item.split("=", 1) for item in header.split(",") if "=" in item)
    ts_str = parts.get("t")
    v1 = parts.get("v1")
    if not ts_str or not v1:
        return False
    ts = int(ts_str)
    if abs(int(time.time()) - ts) > tolerance:
        return False
    signed = f"{ts}.".encode("utf-8") + raw_body
    expected = hmac.new(secret.encode("utf-8"), signed, hashlib.sha256).hexdigest()
    return hmac.compare_digest(v1, expected)


@app.post("/webhooks/messagebridge")
async def receive_webhook(request: Request):
    raw_body = await request.body()
    sig = request.headers.get("X-MBK-Signature", "")
    if not verify_mbk_signature(raw_body, sig, WEBHOOK_SECRET):
        raise HTTPException(status_code=401, detail="Invalid signature")
    payload = await request.json()
    return {"received": True, "event_id": payload.get("id"), "type": payload.get("type")}
