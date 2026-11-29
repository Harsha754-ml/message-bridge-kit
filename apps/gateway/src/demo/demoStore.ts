import crypto from 'node:crypto';
import type {
  AuditLogDTO,
  ConnectionDTO,
  ContactDTO,
  ConversationDTO,
  MessageDTO,
  WebhookDeliveryDTO,
  WebhookDTO,
} from '@messagebridge/contracts';

export const DEMO_TENANT_ID = 'ten_demo';
export const DEMO_CONNECTION_ID = 'con_demo_sandbox';

interface DemoState {
  connections: ConnectionDTO[];
  contacts: ContactDTO[];
  conversations: ConversationDTO[];
  messages: Map<string, MessageDTO[]>;
  webhooks: WebhookDTO[];
  deliveries: WebhookDeliveryDTO[];
  auditLogs: AuditLogDTO[];
}

function buildInitialDemoState(): DemoState {
  const now = Date.now();
  const iso = (offsetMs: number) => new Date(now + offsetMs).toISOString();

  const connections: ConnectionDTO[] = [
    {
      id: DEMO_CONNECTION_ID,
      tenantId: DEMO_TENANT_ID,
      providerId: 'baileys',
      label: 'Demo Sandbox Adapter (No Real Provider)',
      status: 'DISCONNECTED',
      qr: null,
      qrGeneratedAt: null,
      account: null,
      lastError: null,
      lastConnectedAt: null,
      reconnectAttempts: 0,
      connectedSince: null,
      capabilities: {
        qrPairing: true,
        sessionPersistence: false,
        textSend: true,
        mediaSend: false,
        supportedMediaTypes: ['text'],
        deliveryReceipts: true,
        readReceipts: true,
        recipientLookup: false,
        multiDevice: false,
      },
      providerVersion: 'demo-sandbox',
      createdAt: iso(-86400_000),
      updatedAt: iso(-60_000),
    },
  ];

  const contacts: ContactDTO[] = [
    {
      id: 'cnt_demo_1',
      tenantId: DEMO_TENANT_ID,
      connectionId: DEMO_CONNECTION_ID,
      externalId: 'demo_contact_aria@demo.local',
      alternateExternalId: null,
      phoneNumber: '+1-555-0101 (Demo)',
      displayName: 'Aria Vance (Demo)',
      customName: 'Aria Vance',
      email: 'aria.demo@example.invalid',
      notes: 'Synthetic demo contact evaluating webhook delivery.',
      labels: ['demo', 'webhook-eval'],
      leadStatus: 'qualified',
      assignedTo: 'demo-agent@example.invalid',
      createdAt: iso(-7200_000),
      updatedAt: iso(-300_000),
    },
    {
      id: 'cnt_demo_2',
      tenantId: DEMO_TENANT_ID,
      connectionId: DEMO_CONNECTION_ID,
      externalId: 'demo_contact_devon@demo.local',
      alternateExternalId: null,
      phoneNumber: '+1-555-0102 (Demo)',
      displayName: 'Devon Brooks (Demo)',
      customName: 'Devon Brooks',
      email: 'devon.demo@example.invalid',
      notes: 'Synthetic demo contact testing CRM inbox.',
      labels: ['demo', 'onboarding'],
      leadStatus: 'contacted',
      assignedTo: null,
      createdAt: iso(-5400_000),
      updatedAt: iso(-900_000),
    },
  ];

  const conversations: ConversationDTO[] = [
    {
      id: 'cnv_demo_1',
      tenantId: DEMO_TENANT_ID,
      connectionId: DEMO_CONNECTION_ID,
      externalId: contacts[0].externalId,
      contactId: contacts[0].id,
      lastMessage: 'Can we verify HMAC-SHA256 webhook signatures in FastAPI?',
      lastMessageType: 'text',
      lastMessageAt: iso(-300_000),
      unreadCount: 1,
      createdAt: iso(-7200_000),
      updatedAt: iso(-300_000),
      contact: contacts[0],
    },
    {
      id: 'cnv_demo_2',
      tenantId: DEMO_TENANT_ID,
      connectionId: DEMO_CONNECTION_ID,
      externalId: contacts[1].externalId,
      contactId: contacts[1].id,
      lastMessage: 'Thanks! Looking at the OpenAPI /v1/messages/send spec now.',
      lastMessageType: 'text',
      lastMessageAt: iso(-900_000),
      unreadCount: 0,
      createdAt: iso(-5400_000),
      updatedAt: iso(-900_000),
      contact: contacts[1],
    },
  ];

  const messages = new Map<string, MessageDTO[]>([
    [
      'cnv_demo_1',
      [
        {
          id: 'msg_demo_1',
          tenantId: DEMO_TENANT_ID,
          connectionId: DEMO_CONNECTION_ID,
          conversationId: 'cnv_demo_1',
          providerMessageId: 'demo_prov_1',
          senderExternalId: contacts[0].externalId,
          messageType: 'text',
          content: 'Hi! We are testing MessageBridge Kit in demo mode.',
          mediaId: null,
          mediaMimeType: null,
          mediaFileName: null,
          mediaSize: null,
          direction: 'inbound',
          timestamp: iso(-600_000),
          deliveryStatus: 'delivered',
          createdAt: iso(-600_000),
        },
        {
          id: 'msg_demo_2',
          tenantId: DEMO_TENANT_ID,
          connectionId: DEMO_CONNECTION_ID,
          conversationId: 'cnv_demo_1',
          providerMessageId: 'demo_prov_2',
          senderExternalId: 'demo_gateway',
          messageType: 'text',
          content: 'Welcome! All demo messages stay in memory and never hit a real provider.',
          mediaId: null,
          mediaMimeType: null,
          mediaFileName: null,
          mediaSize: null,
          direction: 'outbound',
          timestamp: iso(-420_000),
          deliveryStatus: 'read',
          createdAt: iso(-420_000),
        },
        {
          id: 'msg_demo_3',
          tenantId: DEMO_TENANT_ID,
          connectionId: DEMO_CONNECTION_ID,
          conversationId: 'cnv_demo_1',
          providerMessageId: 'demo_prov_3',
          senderExternalId: contacts[0].externalId,
          messageType: 'text',
          content: 'Can we verify HMAC-SHA256 webhook signatures in FastAPI?',
          mediaId: null,
          mediaMimeType: null,
          mediaFileName: null,
          mediaSize: null,
          direction: 'inbound',
          timestamp: iso(-300_000),
          deliveryStatus: 'delivered',
          createdAt: iso(-300_000),
        },
      ],
    ],
    [
      'cnv_demo_2',
      [
        {
          id: 'msg_demo_4',
          tenantId: DEMO_TENANT_ID,
          connectionId: DEMO_CONNECTION_ID,
          conversationId: 'cnv_demo_2',
          providerMessageId: 'demo_prov_4',
          senderExternalId: contacts[1].externalId,
          messageType: 'text',
          content: 'Thanks! Looking at the OpenAPI /v1/messages/send spec now.',
          mediaId: null,
          mediaMimeType: null,
          mediaFileName: null,
          mediaSize: null,
          direction: 'inbound',
          timestamp: iso(-900_000),
          deliveryStatus: 'delivered',
          createdAt: iso(-900_000),
        },
      ],
    ],
  ]);

  const webhooks: WebhookDTO[] = [
    {
      id: 'wh_demo_1',
      tenantId: DEMO_TENANT_ID,
      url: 'https://demo.example.invalid/webhooks/messagebridge',
      events: ['message.received', 'message.sent'],
      active: true,
      secretPreview: 'whsec_demo_••••',
      createdAt: iso(-3600_000),
      updatedAt: iso(-3600_000),
    },
  ];

  const deliveries: WebhookDeliveryDTO[] = [
    {
      id: 'del_demo_1',
      webhookId: 'wh_demo_1',
      tenantId: DEMO_TENANT_ID,
      eventId: 'evt_demo_1',
      eventType: 'message.received',
      status: 'delivered',
      attempts: 1,
      lastHttpStatus: 200,
      lastError: null,
      nextAttemptAt: null,
      createdAt: iso(-300_000),
      updatedAt: iso(-299_000),
    },
  ];

  const auditLogs: AuditLogDTO[] = [
    {
      id: 'aud_demo_1',
      tenantId: DEMO_TENANT_ID,
      actor: 'demo_sandbox',
      action: 'demo.initialized',
      resourceType: 'tenant',
      resourceId: DEMO_TENANT_ID,
      metadata: { isolated: true },
      createdAt: iso(-3600_000),
    },
  ];

  return { connections, contacts, conversations, messages, webhooks, deliveries, auditLogs };
}

export class DemoStore {
  private state: DemoState = buildInitialDemoState();

  reset(): void {
    this.state = buildInitialDemoState();
  }

  getConnections(): ConnectionDTO[] {
    return this.state.connections;
  }

  getConnection(id: string): ConnectionDTO | null {
    return this.state.connections.find((c) => c.id === id) ?? null;
  }

  listConversations(params?: { search?: string; unreadOnly?: boolean }): ConversationDTO[] {
    return this.state.conversations.filter((c) => {
      if (params?.unreadOnly && c.unreadCount <= 0) return false;
      if (params?.search?.trim()) {
        const q = params.search.trim().toLowerCase();
        const hay = `${c.contact.customName || ''} ${c.contact.displayName || ''} ${c.lastMessage || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  getConversation(id: string): { conversation: ConversationDTO; messages: MessageDTO[] } | null {
    const conv = this.state.conversations.find((c) => c.id === id);
    if (!conv) return null;
    return { conversation: conv, messages: this.state.messages.get(id) ?? [] };
  }

  markRead(id: string): ConversationDTO | null {
    const conv = this.state.conversations.find((c) => c.id === id);
    if (!conv) return null;
    conv.unreadCount = 0;
    return conv;
  }

  sendDemoText(conversationId: string, text: string): {
    message: MessageDTO;
    conversation: ConversationDTO;
  } | null {
    const conv = this.state.conversations.find((c) => c.id === conversationId);
    if (!conv) return null;

    const nowIso = new Date().toISOString();
    const msg: MessageDTO = {
      id: `msg_demo_${crypto.randomUUID().slice(0, 8)}`,
      tenantId: DEMO_TENANT_ID,
      connectionId: DEMO_CONNECTION_ID,
      conversationId,
      providerMessageId: `demo_prov_${Date.now()}`,
      senderExternalId: 'demo_gateway',
      messageType: 'text',
      content: text,
      mediaId: null,
      mediaMimeType: null,
      mediaFileName: null,
      mediaSize: null,
      direction: 'outbound',
      timestamp: nowIso,
      deliveryStatus: 'sent',
      createdAt: nowIso,
    };

    const list = this.state.messages.get(conversationId) ?? [];
    list.push(msg);
    this.state.messages.set(conversationId, list);
    conv.lastMessage = text.slice(0, 140);
    conv.lastMessageAt = nowIso;
    conv.updatedAt = nowIso;

    this.state.auditLogs.unshift({
      id: `aud_demo_${Date.now()}`,
      tenantId: DEMO_TENANT_ID,
      actor: 'demo_user',
      action: 'demo.message_sent_local_only',
      resourceType: 'message',
      resourceId: msg.id,
      metadata: { outboundNetworkBlocked: true },
      createdAt: nowIso,
    });

    return { message: msg, conversation: conv };
  }

  listContacts(search?: string): ContactDTO[] {
    if (!search?.trim()) return this.state.contacts;
    const q = search.trim().toLowerCase();
    return this.state.contacts.filter((c) =>
      `${c.customName || ''} ${c.displayName || ''} ${c.externalId}`.toLowerCase().includes(q),
    );
  }

  updateContact(id: string, patch: Partial<ContactDTO>): ContactDTO | null {
    const c = this.state.contacts.find((x) => x.id === id);
    if (!c) return null;
    Object.assign(c, patch, { updatedAt: new Date().toISOString() });
    return c;
  }

  getDiagnostics(uptimeSeconds: number) {
    const allMsgs = Array.from(this.state.messages.values()).flat();
    return {
      gatewayHealthy: true,
      databaseHealthy: true,
      dbProfile: 'sqlite' as const,
      uptimeSeconds,
      connections: this.state.connections,
      stats: {
        totalConversations: this.state.conversations.length,
        unreadConversations: this.state.conversations.filter((c) => c.unreadCount > 0).length,
        totalContacts: this.state.contacts.length,
        incomingMessages: allMsgs.filter((m) => m.direction === 'inbound').length,
        outgoingMessages: allMsgs.filter((m) => m.direction === 'outbound').length,
        pendingWebhooks: 0,
        deadLetterWebhooks: 0,
        lastReceivedAt: allMsgs.find((m) => m.direction === 'inbound')?.timestamp ?? null,
        lastSentAt: allMsgs.find((m) => m.direction === 'outbound')?.timestamp ?? null,
      },
      auditLogs: this.state.auditLogs,
    };
  }

  listWebhooks() {
    return this.state.webhooks;
  }

  listDeliveries() {
    return this.state.deliveries;
  }
}
