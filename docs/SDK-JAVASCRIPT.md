# JavaScript / TypeScript SDK (`@messagebridge/sdk-js`)

```ts
import { MessageBridgeClient, verifyWebhookSignature } from '@messagebridge/sdk-js';

const client = new MessageBridgeClient({
  baseUrl: 'http://127.0.0.1:4000',
  apiKey: process.env.MBK_API_KEY!,
});

const connections = await client.listConnections();
const conversations = await client.listConversations({ unreadOnly: true });
if (conversations[0]) {
  await client.sendText(conversations[0].id, 'Hello from SDK!', 'idem-key-001');
}
```
