'use client';

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { io, type Socket } from 'socket.io-client';
import {
  SOCKET_EVENTS,
  type ConnectionDTO,
  type ConversationDTO,
  type MessageDTO,
} from '@messagebridge/contracts';
import { api, getScopedToken, isDemoModeEnabled, setDemoModeEnabled, WS_URL } from '@/lib/api';
import { ToastProvider } from '@/components/providers/ToastProvider';

interface ConsoleContextValue {
  connections: ConnectionDTO[];
  gatewayReachable: boolean;
  socketConnected: boolean;
  demoMode: boolean;
  modeReady: boolean;
  toggleDemoMode: (enabled: boolean) => void;
  refreshConnections: () => void;
}

const ConsoleContext = createContext<ConsoleContextValue>({
  connections: [],
  gatewayReachable: true,
  socketConnected: false,
  demoMode: false,
  modeReady: false,
  toggleDemoMode: () => undefined,
  refreshConnections: () => undefined,
});

export function useConsole() {
  return useContext(ConsoleContext);
}

function RealtimeBridge({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [connections, setConnections] = useState<ConnectionDTO[]>([]);
  const [gatewayReachable, setGatewayReachable] = useState(true);
  const [socketConnected, setSocketConnected] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [modeReady, setModeReady] = useState(false);

  const toggleDemoMode = (enabled: boolean) => {
    setDemoModeEnabled(enabled);
  };

  useEffect(() => {
    setDemoMode(isDemoModeEnabled());
    setModeReady(true);
  }, []);

  const refreshConnections = () => {
    api
      .listConnections()
      .then((list) => {
        setConnections(list);
        setGatewayReachable(true);
      })
      .catch(() => setGatewayReachable(false));
  };

  useEffect(() => {
    let mounted = true;
    let socket: Socket | null = null;

    async function init() {
      try {
        const list = await api.listConnections();
        if (!mounted) return;
        setConnections(list);
        setGatewayReachable(true);

        const token = await getScopedToken();
        if (!mounted) return;

        socket = io(WS_URL, {
          auth: { token },
          transports: ['websocket', 'polling'],
          reconnection: true,
        });

        socket.on('connect', () => mounted && setSocketConnected(true));
        socket.on('disconnect', () => mounted && setSocketConnected(false));

        socket.on(SOCKET_EVENTS.CONNECTION_UPDATED, (updated: ConnectionDTO) => {
          if (!mounted) return;
          setConnections((prev) => {
            const exists = prev.some((c) => c.id === updated.id);
            return exists
              ? prev.map((c) => (c.id === updated.id ? updated : c))
              : [...prev, updated];
          });
          queryClient.invalidateQueries({ queryKey: ['diagnostics'] });
          queryClient.invalidateQueries({ queryKey: ['connection', updated.id] });
        });

        socket.on(
          SOCKET_EVENTS.CONNECTION_QR,
          (payload: { connectionId: string; qr: string; generatedAt: number }) => {
            if (!mounted) return;
            setConnections((prev) =>
              prev.map((c) =>
                c.id === payload.connectionId
                  ? { ...c, status: 'QR_REQUIRED', qr: payload.qr, qrGeneratedAt: payload.generatedAt }
                  : c,
              ),
            );
          },
        );

        const handleMessage = (payload: {
          message: MessageDTO;
          conversation: ConversationDTO;
        }) => {
          queryClient.invalidateQueries({ queryKey: ['conversations'] });
          queryClient.invalidateQueries({ queryKey: ['diagnostics'] });
          queryClient.setQueryData<{ conversation: ConversationDTO; messages: MessageDTO[] }>(
            ['conversation', payload.conversation.id],
            (old) => {
              if (!old) return old;
              const exists = old.messages.some((m) => m.id === payload.message.id);
              if (exists) return { ...old, conversation: payload.conversation };
              return {
                conversation: payload.conversation,
                messages: [...old.messages, payload.message],
              };
            },
          );
        };

        socket.on(SOCKET_EVENTS.MESSAGE_RECEIVED, handleMessage);
        socket.on(SOCKET_EVENTS.MESSAGE_SENT, handleMessage);
        socket.on(SOCKET_EVENTS.MESSAGE_STATUS, (updated: MessageDTO) => {
          queryClient.setQueryData<{ conversation: ConversationDTO; messages: MessageDTO[] }>(
            ['conversation', updated.conversationId],
            (old) => {
              if (!old) return old;
              return {
                ...old,
                messages: old.messages.map((m) => (m.id === updated.id ? updated : m)),
              };
            },
          );
        });
        socket.on(SOCKET_EVENTS.CONVERSATION_UPDATED, () => {
          queryClient.invalidateQueries({ queryKey: ['conversations'] });
        });
        socket.on(SOCKET_EVENTS.CONTACT_UPDATED, () => {
          queryClient.invalidateQueries({ queryKey: ['contacts'] });
          queryClient.invalidateQueries({ queryKey: ['conversations'] });
        });
      } catch {
        if (mounted) setGatewayReachable(false);
      }
    }

    void init();

    return () => {
      mounted = false;
      socket?.disconnect();
    };
  }, [queryClient]);

  const value = useMemo(
    () => ({ connections, gatewayReachable, socketConnected, demoMode, modeReady, toggleDemoMode, refreshConnections }),
    [connections, gatewayReachable, socketConnected, demoMode, modeReady],
  );

  return <ConsoleContext.Provider value={value}>{children}</ConsoleContext.Provider>;
}

export function ConsoleProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: 10_000, refetchOnWindowFocus: false } },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <RealtimeBridge>{children}</RealtimeBridge>
      </ToastProvider>
    </QueryClientProvider>
  );
}
