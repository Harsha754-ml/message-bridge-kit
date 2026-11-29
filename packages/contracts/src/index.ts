import { z } from 'zod';

export const CONNECTION_STATES = [
  'DISCONNECTED',
  'INITIALIZING',
  'QR_REQUIRED',
  'CONNECTING',
  'CONNECTED',
  'RECONNECTING',
  'LOGGED_OUT',
  'ERROR',
] as const;

export type ConnectionStatus = (typeof CONNECTION_STATES)[number];

export const PROVIDER_IDS = ['baileys', 'meta-cloud'] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

export const MESSAGE_DIRECTIONS = ['inbound', 'outbound'] as const;
export type MessageDirection = (typeof MESSAGE_DIRECTIONS)[number];

export const MESSAGE_TYPES = [
  'text',
  'image',
  'video',
  'audio',
  'document',
  'sticker',
  'unknown',
] as const;
export type MessageType = (typeof MESSAGE_TYPES)[number];

export const DELIVERY_STATUSES = [
  'unknown',
  'pending',
  'sent',
  'delivered',
  'read',
  'failed',
] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

export const LEAD_STATUSES = [
  'new',
  'contacted',
  'qualified',
  'proposal',
  'won',
  'lost',
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const API_KEY_SCOPES = [
  'connections:read',
  'connections:write',
  'messages:read',
  'messages:write',
  'contacts:read',
  'contacts:write',
  'webhooks:manage',
  'keys:manage',
  'admin',
] as const;
export type ApiKeyScope = (typeof API_KEY_SCOPES)[number];

export const WEBHOOK_EVENT_TYPES = [
  'connection.updated',
  'connection.qr',
  'message.received',
  'message.sent',
  'message.status',
  'contact.updated',
] as const;
export type WebhookEventType = (typeof WEBHOOK_EVENT_TYPES)[number];

export const PROVIDER_ERROR_CODES = [
  'FEATURE_NOT_SUPPORTED',
  'NOT_CONNECTED',
  'INVALID_RECIPIENT',
  'UNSUPPORTED_MEDIA',
  'RATE_LIMITED',
  'UNAUTHORIZED',
  'SESSION_EXPIRED',
  'PROVIDER_ERROR',
] as const;
export type ProviderErrorCode = (typeof PROVIDER_ERROR_CODES)[number];

export class ProviderError extends Error {
  constructor(
    public readonly code: ProviderErrorCode,
    message: string,
    public readonly httpStatus: number = 400,
    public readonly retryable: boolean = false,
  ) {
    super(message);
    this.name = 'ProviderError';
  }
}

export interface ProviderCapabilities {
  qrPairing: boolean;
  sessionPersistence: boolean;
  textSend: boolean;
  mediaSend: boolean;
  supportedMediaTypes: MessageType[];
  deliveryReceipts: boolean;
  readReceipts: boolean;
  recipientLookup: boolean;
  multiDevice: boolean;
}

export interface ProviderMetadata {
  id: ProviderId;
  displayName: string;
  version: string;
  stability: 'experimental' | 'planned' | 'stable';
  description: string;
}

export interface ProviderAccountInfo {
  providerUserId: string;
  phoneNumber: string | null;
  displayName: string | null;
}

export interface ProviderStateSnapshot {
  status: ConnectionStatus;
  qr: string | null;
  qrGeneratedAt: number | null;
  account: ProviderAccountInfo | null;
  lastError: string | null;
  lastConnectedAt: number | null;
  reconnectAttempts: number;
  connectedSince: number | null;
}

export interface NormalizedIncomingMessage {
  providerMessageId: string;
  conversationExternalId: string;
  alternateExternalId: string | null;
  phoneNumber: string | null;
  senderExternalId: string;
  direction: MessageDirection;
  messageType: MessageType;
  content: string | null;
  mediaBuffer?: Buffer | null;
  mediaMimeType: string | null;
  mediaFileName: string | null;
  mediaSize: number | null;
  timestamp: number;
  displayName: string | null;
  isRealtimeNotify: boolean;
}

export interface NormalizedStatusUpdate {
  providerMessageId: string;
  deliveryStatus: DeliveryStatus;
  timestamp: number;
}

export interface NormalizedContactUpdate {
  externalId: string;
  alternateExternalId: string | null;
  phoneNumber: string | null;
  displayName: string | null;
}

export type ProviderEvent =
  | { kind: 'state'; snapshot: ProviderStateSnapshot }
  | { kind: 'qr'; qr: string; generatedAt: number }
  | { kind: 'message'; message: NormalizedIncomingMessage }
  | { kind: 'status'; update: NormalizedStatusUpdate }
  | { kind: 'contact'; contact: NormalizedContactUpdate }
  | { kind: 'identity_linked'; primaryExternalId: string; alternateExternalId: string; phoneNumber: string | null }
  | { kind: 'log'; level: 'info' | 'warn' | 'error'; category: 'gateway' | 'auth' | 'message'; message: string };

export interface MessagingProvider {
  readonly metadata: ProviderMetadata;
  readonly capabilities: ProviderCapabilities;
  setEventHandler(handler: (event: ProviderEvent) => void | Promise<void>): void;
  getSnapshot(): ProviderStateSnapshot;
  connect(): Promise<ProviderStateSnapshot>;
  disconnect(): Promise<ProviderStateSnapshot>;
  logout(): Promise<ProviderStateSnapshot>;
  restart(): Promise<ProviderStateSnapshot>;
  restoreIfSessionExists(): Promise<boolean>;
  sendText(targetExternalId: string, text: string): Promise<{ providerMessageId: string; timestamp: number }>;
  sendMedia(params: {
    targetExternalId: string;
    buffer: Buffer;
    mimeType: string;
    fileName: string;
    caption?: string;
  }): Promise<{ providerMessageId: string; timestamp: number; messageType: MessageType }>;
  resolveRecipient(phoneNumber: string): Promise<{ externalId: string; phoneNumber: string }>;
}

export interface EventEnvelope<T = Record<string, unknown>> {
  id: string;
  type: WebhookEventType;
  schemaVersion: '1';
  createdAt: string;
  tenantId: string;
  connectionId: string;
  data: T;
}

export interface ConnectionDTO {
  id: string;
  tenantId: string;
  providerId: ProviderId;
  label: string;
  status: ConnectionStatus;
  qr: string | null;
  qrGeneratedAt: number | null;
  account: ProviderAccountInfo | null;
  lastError: string | null;
  lastConnectedAt: number | null;
  reconnectAttempts: number;
  connectedSince: number | null;
  capabilities: ProviderCapabilities;
  providerVersion: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContactDTO {
  id: string;
  tenantId: string;
  connectionId: string;
  externalId: string;
  alternateExternalId: string | null;
  phoneNumber: string | null;
  displayName: string | null;
  customName: string | null;
  email: string | null;
  notes: string | null;
  labels: string[];
  leadStatus: LeadStatus;
  assignedTo: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationDTO {
  id: string;
  tenantId: string;
  connectionId: string;
  externalId: string;
  contactId: string;
  lastMessage: string | null;
  lastMessageType: MessageType;
  lastMessageAt: string | null;
  unreadCount: number;
  createdAt: string;
  updatedAt: string;
  contact: ContactDTO;
}

export interface MessageDTO {
  id: string;
  tenantId: string;
  connectionId: string;
  conversationId: string;
  providerMessageId: string;
  senderExternalId: string;
  messageType: MessageType;
  content: string | null;
  mediaId: string | null;
  mediaMimeType: string | null;
  mediaFileName: string | null;
  mediaSize: number | null;
  direction: MessageDirection;
  timestamp: string;
  deliveryStatus: DeliveryStatus;
  createdAt: string;
}

export interface WebhookDTO {
  id: string;
  tenantId: string;
  url: string;
  events: WebhookEventType[];
  active: boolean;
  secretPreview: string;
  createdAt: string;
  updatedAt: string;
}

export interface WebhookDeliveryDTO {
  id: string;
  webhookId: string;
  tenantId: string;
  eventId: string;
  eventType: WebhookEventType;
  status: 'pending' | 'delivered' | 'failed' | 'dead_letter';
  attempts: number;
  lastHttpStatus: number | null;
  lastError: string | null;
  nextAttemptAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApiKeyDTO {
  id: string;
  tenantId: string;
  name: string;
  prefix: string;
  scopes: ApiKeyScope[];
  revokedAt: string | null;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface AuditLogDTO {
  id: string;
  tenantId: string;
  actor: string;
  action: string;
  resourceType: string;
  resourceId: string;
  metadata: Record<string, string | number | boolean | null>;
  createdAt: string;
}

export interface DiagnosticsDTO {
  gatewayHealthy: boolean;
  databaseHealthy: boolean;
  dbProfile: 'sqlite' | 'postgres';
  uptimeSeconds: number;
  connections: ConnectionDTO[];
  stats: {
    totalConversations: number;
    unreadConversations: number;
    totalContacts: number;
    incomingMessages: number;
    outgoingMessages: number;
    pendingWebhooks: number;
    deadLetterWebhooks: number;
    lastReceivedAt: string | null;
    lastSentAt: string | null;
  };
  auditLogs: AuditLogDTO[];
}

export const SOCKET_EVENTS = {
  CONNECTION_UPDATED: 'connection:updated',
  CONNECTION_QR: 'connection:qr',
  MESSAGE_RECEIVED: 'message:received',
  MESSAGE_SENT: 'message:sent',
  MESSAGE_STATUS: 'message:status',
  CONVERSATION_UPDATED: 'conversation:updated',
  CONTACT_UPDATED: 'contact:updated',
} as const;

export const CreateConnectionSchema = z.object({
  providerId: z.enum(PROVIDER_IDS).default('baileys'),
  label: z.string().trim().min(1).max(80).default('Primary WhatsApp'),
});

export const SendTextSchema = z.object({
  connectionId: z.string().min(1).optional(),
  conversationId: z.string().min(1),
  text: z.string().trim().min(1, 'Message text cannot be empty').max(4096),
});

export const StartConversationSchema = z.object({
  connectionId: z.string().min(1),
  phoneNumber: z.string().trim().min(6).max(25),
  text: z.string().trim().min(1).max(4096),
});

export const UpdateContactSchema = z.object({
  customName: z.string().trim().max(120).nullable().optional(),
  email: z.string().trim().email('Invalid email').max(200).nullable().or(z.literal('')).optional(),
  notes: z.string().max(4000).nullable().optional(),
  labels: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  leadStatus: z.enum(LEAD_STATUSES).optional(),
  assignedTo: z.string().trim().max(120).nullable().optional(),
});

export const CreateWebhookSchema = z.object({
  url: z.string().url('Webhook URL must be a valid HTTP/HTTPS URL'),
  events: z.array(z.enum(WEBHOOK_EVENT_TYPES)).min(1, 'Select at least one event'),
});

export const CreateApiKeySchema = z.object({
  name: z.string().trim().min(1).max(80),
  scopes: z.array(z.enum(API_KEY_SCOPES)).min(1, 'Select at least one scope'),
});

export const CreateScopedTokenSchema = z.object({
  scopes: z.array(z.enum(API_KEY_SCOPES)).min(1).default(['connections:read', 'messages:read', 'messages:write', 'contacts:read', 'contacts:write']),
  ttlSeconds: z.number().int().min(60).max(3600).default(900),
});

export const RetentionPolicySchema = z.object({
  olderThanDays: z.number().int().min(1).max(3650),
});
