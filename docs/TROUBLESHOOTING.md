# Troubleshooting

- **`401 Unauthorized`:** Check `BOOTSTRAP_ADMIN_KEY` or ensure your API key has not been revoked.
- **`409 NOT_CONNECTED` when sending:** The connection is not in `CONNECTED` state. Open `/connections` and pair via QR.
- **`501 FEATURE_NOT_SUPPORTED`:** You attempted an operation on `meta-cloud` (planned) or an unsupported capability.
- **QR Code Expired:** Click **Connect** again on `/connections` to generate a fresh QR code.
