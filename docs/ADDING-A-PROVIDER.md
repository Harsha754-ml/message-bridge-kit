# Adding a Provider

1. Create `packages/provider-<name>` implementing `MessagingProvider` from `@messagebridge/contracts`.
2. Declare accurate `metadata` and `capabilities`.
3. Throw `ProviderError('FEATURE_NOT_SUPPORTED', ..., 501)` for any unsupported capability — never fake parity.
4. Map provider-native IDs (`externalId`, `alternateExternalId`) without assuming phone numbers are universal IDs.
5. Add unit tests for message normalization, error mapping, and auth state handling.
