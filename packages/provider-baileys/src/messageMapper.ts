import {
  extractMessageContent,
  isJidBroadcast,
  isJidGroup,
  isJidNewsletter,
  isJidStatusBroadcast,
  jidDecode,
  jidNormalizedUser,
  proto,
  type WAMessage,
} from '@whiskeysockets/baileys';
import type {
  DeliveryStatus,
  MessageType,
  NormalizedIncomingMessage,
} from '@messagebridge/contracts';

export function isDirectOneToOneJid(jid: string | undefined | null): jid is string {
  if (!jid) return false;
  if (isJidGroup(jid)) return false;
  if (isJidBroadcast(jid)) return false;
  if (isJidStatusBroadcast(jid)) return false;
  if (isJidNewsletter(jid)) return false;
  return jid.endsWith('@s.whatsapp.net') || jid.endsWith('@lid');
}

export function extractPhoneFromJid(jid: string | undefined | null): string | null {
  if (!jid || !jid.endsWith('@s.whatsapp.net')) return null;
  const decoded = jidDecode(jid);
  return decoded?.user ? `+${decoded.user}` : null;
}

export function mapBaileysStatusToDelivery(status: number | null | undefined): DeliveryStatus {
  switch (status) {
    case proto.WebMessageInfo.Status.ERROR:
      return 'failed';
    case proto.WebMessageInfo.Status.PENDING:
      return 'pending';
    case proto.WebMessageInfo.Status.SERVER_ACK:
      return 'sent';
    case proto.WebMessageInfo.Status.DELIVERY_ACK:
      return 'delivered';
    case proto.WebMessageInfo.Status.READ:
    case proto.WebMessageInfo.Status.PLAYED:
      return 'read';
    default:
      return 'unknown';
  }
}

export function mapWAMessageToNormalized(
  msg: WAMessage,
  opts?: { ownJid?: string | null; isRealtimeNotify?: boolean },
): (Omit<NormalizedIncomingMessage, 'mediaBuffer' | 'mediaSize'> & { hasDownloadableMedia: boolean }) | null {
  const rawRemoteJid = msg.key?.remoteJid;
  const messageId = msg.key?.id;

  if (!rawRemoteJid || !messageId) return null;
  if (!isDirectOneToOneJid(rawRemoteJid)) return null;

  const unwrapped = extractMessageContent(msg.message);
  if (!unwrapped) return null;

  if (
    unwrapped.protocolMessage ||
    unwrapped.senderKeyDistributionMessage ||
    unwrapped.reactionMessage
  ) {
    return null;
  }

  const normalizedRemote = jidNormalizedUser(rawRemoteJid);
  const altLidJid = msg.key.senderLid ? jidNormalizedUser(msg.key.senderLid) : null;
  const altPhoneJid = msg.key.senderPn ? jidNormalizedUser(msg.key.senderPn) : null;

  const primaryJid =
    normalizedRemote.endsWith('@lid') && altPhoneJid ? altPhoneJid : normalizedRemote;
  const alternateExternalId = normalizedRemote.endsWith('@lid') ? normalizedRemote : altLidJid;

  const phoneNumber = extractPhoneFromJid(primaryJid);
  const fromMe = Boolean(msg.key.fromMe);
  const direction = fromMe ? 'outbound' : 'inbound';
  const senderExternalId = fromMe && opts?.ownJid ? jidNormalizedUser(opts.ownJid) : primaryJid;

  const rawTs = msg.messageTimestamp;
  const tsSeconds =
    typeof rawTs === 'number'
      ? rawTs
      : rawTs && typeof rawTs === 'object' && 'toNumber' in rawTs
        ? (rawTs as { toNumber(): number }).toNumber()
        : Math.floor(Date.now() / 1000);
  const timestamp = tsSeconds > 1e12 ? tsSeconds : tsSeconds * 1000;

  let messageType: MessageType = 'unknown';
  let content: string | null = null;
  let mediaMimeType: string | null = null;
  let mediaFileName: string | null = null;
  let hasDownloadableMedia = false;

  if (typeof unwrapped.conversation === 'string') {
    messageType = 'text';
    content = unwrapped.conversation;
  } else if (unwrapped.extendedTextMessage?.text) {
    messageType = 'text';
    content = unwrapped.extendedTextMessage.text;
  } else if (unwrapped.imageMessage) {
    messageType = 'image';
    content = unwrapped.imageMessage.caption ?? null;
    mediaMimeType = unwrapped.imageMessage.mimetype ?? 'image/jpeg';
    hasDownloadableMedia = true;
  } else if (unwrapped.videoMessage) {
    messageType = 'video';
    content = unwrapped.videoMessage.caption ?? null;
    mediaMimeType = unwrapped.videoMessage.mimetype ?? 'video/mp4';
    hasDownloadableMedia = true;
  } else if (unwrapped.audioMessage) {
    messageType = 'audio';
    mediaMimeType = unwrapped.audioMessage.mimetype ?? 'audio/ogg';
    hasDownloadableMedia = true;
  } else if (unwrapped.documentMessage) {
    messageType = 'document';
    content = unwrapped.documentMessage.caption ?? null;
    mediaMimeType = unwrapped.documentMessage.mimetype ?? 'application/octet-stream';
    mediaFileName = unwrapped.documentMessage.fileName ?? 'document';
    hasDownloadableMedia = true;
  } else if (unwrapped.stickerMessage) {
    messageType = 'sticker';
    mediaMimeType = unwrapped.stickerMessage.mimetype ?? 'image/webp';
    hasDownloadableMedia = true;
  }

  return {
    providerMessageId: messageId,
    conversationExternalId: primaryJid,
    alternateExternalId,
    phoneNumber,
    senderExternalId,
    direction,
    messageType,
    content,
    mediaMimeType,
    mediaFileName,
    timestamp,
    displayName: !fromMe && msg.pushName ? msg.pushName : null,
    isRealtimeNotify: Boolean(opts?.isRealtimeNotify),
    hasDownloadableMedia,
  };
}
