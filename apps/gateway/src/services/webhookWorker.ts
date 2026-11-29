import type { EventEnvelope, WebhookEventType } from '@messagebridge/contracts';
import type { GatewayRepository } from '../database/repositories';
import { decryptSecret, signWebhookPayload } from '../security/crypto';

export class WebhookOutboxWorker {
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly repo: GatewayRepository,
    private readonly opts: {
      masterSecret: string;
      timeoutMs: number;
      maxAttempts: number;
      pollIntervalMs?: number;
    },
  ) {}

  start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.processDueDeliveries();
    }, this.opts.pollIntervalMs ?? 2000);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  enqueueEvent(envelope: EventEnvelope): number {
    const targets = this.repo.findActiveWebhooksForEvent(envelope.tenantId, envelope.type);
    const payloadJson = JSON.stringify(envelope);
    for (const wh of targets) {
      this.repo.enqueueWebhookDelivery({
        webhookId: wh.id,
        tenantId: envelope.tenantId,
        eventId: envelope.id,
        eventType: envelope.type as WebhookEventType,
        payloadJson,
      });
    }
    if (targets.length > 0) {
      void this.processDueDeliveries();
    }
    return targets.length;
  }

  async processDueDeliveries(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const due = this.repo.listDueWebhookDeliveries(20);
      for (const item of due) {
        await this.deliverOne(item);
      }
    } finally {
      this.running = false;
    }
  }

  private async deliverOne(item: {
    id: string;
    eventId: string;
    eventType: WebhookEventType;
    payloadJson: string;
    attempts: number;
    url: string;
    secretEncrypted: string;
  }): Promise<void> {
    const attemptNumber = item.attempts + 1;
    const ts = Math.floor(Date.now() / 1000);
    let httpStatus: number | null = null;

    try {
      const secret = decryptSecret(item.secretEncrypted, this.opts.masterSecret);
      const signature = signWebhookPayload(item.payloadJson, secret, ts);

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.opts.timeoutMs);

      try {
        const res = await fetch(item.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-MBK-Signature': signature,
            'X-MBK-Timestamp': String(ts),
            'X-MBK-Delivery-Id': item.id,
            'X-MBK-Event-Id': item.eventId,
            'X-MBK-Event-Type': item.eventType,
          },
          body: item.payloadJson,
          signal: controller.signal,
        });
        httpStatus = res.status;
        if (res.ok) {
          this.repo.markWebhookDeliveryResult({
            deliveryId: item.id,
            status: 'delivered',
            attempts: attemptNumber,
            httpStatus,
            error: null,
            nextAttemptAt: null,
          });
          return;
        }
        throw new Error(`Webhook endpoint returned HTTP ${res.status}`);
      } finally {
        clearTimeout(timeout);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Delivery failed';
      if (attemptNumber >= this.opts.maxAttempts) {
        this.repo.markWebhookDeliveryResult({
          deliveryId: item.id,
          status: 'dead_letter',
          attempts: attemptNumber,
          httpStatus,
          error: errorMessage,
          nextAttemptAt: null,
        });
      } else {
        const baseDelayMs = Math.min(2000 * Math.pow(2, attemptNumber - 1), 300_000);
        const jitterMs = Math.floor(Math.random() * 1000);
        const nextAttemptAt = new Date(Date.now() + baseDelayMs + jitterMs).toISOString();
        this.repo.markWebhookDeliveryResult({
          deliveryId: item.id,
          status: 'failed',
          attempts: attemptNumber,
          httpStatus,
          error: errorMessage,
          nextAttemptAt,
        });
      }
    }
  }
}
