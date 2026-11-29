import express from 'express';
import { MessageBridgeClient, verifyWebhookSignature } from '@messagebridge/sdk-js';

const app = express();
const client = new MessageBridgeClient({
  baseUrl: process.env.MBK_GATEWAY_URL || 'http://127.0.0.1:4000',
  apiKey: process.env.MBK_API_KEY || 'mbk_live_replace_me',
});

// IMPORTANT: Use express.raw() on webhook routes so HMAC-SHA256 verifies the exact raw body bytes.
app.post('/webhooks/messagebridge', express.raw({ type: 'application/json' }), (req, res) => {
  const sig = req.header('X-MBK-Signature') || '';
  const secret = process.env.MBK_WEBHOOK_SECRET || '';

  const valid = verifyWebhookSignature({
    rawBody: req.body as Buffer,
    signatureHeader: sig,
    secret,
  });

  if (!valid) {
    return res.status(401).json({ error: 'Invalid webhook signature' });
  }

  const event = JSON.parse((req.body as Buffer).toString('utf8'));
  console.log('Verified event:', event.type, event.id);
  return res.status(200).json({ received: true });
});

app.post('/api/send', express.json(), async (req, res) => {
  const { conversationId, text } = req.body as { conversationId: string; text: string };
  const result = await client.sendText(conversationId, text);
  res.json(result);
});

app.listen(5001, () => console.log('Express example listening on http://127.0.0.1:5001'));
