import { useCallback, useEffect, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  SOCKET_EVENTS,
  type ConversationDTO,
  type MessageDTO,
} from '@messagebridge/contracts';

export interface UseMessageBridgeOptions {
  gatewayUrl: string;
  /** Short-lived scoped token (mbk_tok_...) minted by your backend. Never pass a long-lived API key to the browser. */
  scopedToken: string;
}

export function useMessageBridge({ gatewayUrl, scopedToken }: UseMessageBridgeOptions) {
  const [conversations, setConversations] = useState<ConversationDTO[]>([]);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const baseUrl = gatewayUrl.replace(/\/+$/, '');

  const fetchConversations = useCallback(async () => {
    if (!scopedToken) return;
    try {
      const res = await fetch(`${baseUrl}/v1/conversations`, {
        headers: { Authorization: `Bearer ${scopedToken}` },
      });
      if (!res.ok) throw new Error(`Failed to load conversations (${res.status})`);
      const json = (await res.json()) as { data: ConversationDTO[] };
      setConversations(json.data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch');
    }
  }, [baseUrl, scopedToken]);

  useEffect(() => {
    void fetchConversations();
  }, [fetchConversations]);

  useEffect(() => {
    if (!scopedToken) return;
    const socket: Socket = io(baseUrl, {
      auth: { token: scopedToken },
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on(SOCKET_EVENTS.CONVERSATION_UPDATED, () => {
      void fetchConversations();
    });
    socket.on(SOCKET_EVENTS.MESSAGE_RECEIVED, () => {
      void fetchConversations();
    });

    return () => {
      socket.disconnect();
    };
  }, [baseUrl, scopedToken, fetchConversations]);

  const sendText = useCallback(
    async (conversationId: string, text: string): Promise<MessageDTO> => {
      const res = await fetch(`${baseUrl}/v1/messages/send`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${scopedToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ conversationId, text }),
      });
      if (!res.ok) {
        const msg = await res.text();
        throw new Error(msg);
      }
      const data = (await res.json()) as { message: MessageDTO };
      return data.message;
    },
    [baseUrl, scopedToken],
  );

  return { conversations, connected, error, refresh: fetchConversations, sendText };
}

export function MessageBridgeStatusPill({ connected }: { connected: boolean }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '2px 10px',
        borderRadius: '9999px',
        fontSize: '12px',
        fontWeight: 500,
        backgroundColor: connected ? '#ecfdf5' : '#f1f5f9',
        color: connected ? '#047857' : '#475569',
      }}
    >
      <span
        style={{
          width: '6px',
          height: '6px',
          borderRadius: '9999px',
          backgroundColor: connected ? '#10b981' : '#94a3b8',
        }}
      />
      {connected ? 'Live' : 'Disconnected'}
    </span>
  );
}
