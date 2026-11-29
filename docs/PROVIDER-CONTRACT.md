# Provider Adapter Contract

All adapters implement `MessagingProvider` in `packages/contracts/src/index.ts`:

- `metadata`: `{ id, displayName, version, stability, description }`
- `capabilities`: explicit boolean flags (`qrPairing`, `sessionPersistence`, `textSend`, `mediaSend`, `deliveryReceipts`, `readReceipts`, `recipientLookup`, `multiDevice`)
- Lifecycle: `connect()`, `disconnect()`, `logout()`, `restart()`, `restoreIfSessionExists()`
- Messaging: `sendText()`, `sendMedia()`, `resolveRecipient()`
- Unsupported capabilities MUST throw `ProviderError('FEATURE_NOT_SUPPORTED', ..., 501)` rather than faking behavior.
