# React SDK (`@messagebridge/react`)

Never embed a long-lived API key (`mbk_live_...`) in React browser code. Mint a short-lived scoped token (`mbk_tok_...`) on your backend and pass it to `useMessageBridge`:

```tsx
import { useMessageBridge, MessageBridgeStatusPill } from '@messagebridge/react';

export function InboxWidget({ scopedToken }: { scopedToken: string }) {
  const { conversations, connected, sendText } = useMessageBridge({
    gatewayUrl: 'http://127.0.0.1:4000',
    scopedToken,
  });

  return (
    <div>
      <MessageBridgeStatusPill connected={connected} />
      <p>Conversations: {conversations.length}</p>
    </div>
  );
}
```
