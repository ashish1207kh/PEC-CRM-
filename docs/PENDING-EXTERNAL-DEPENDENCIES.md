# Pending External Dependencies & Institutional Decisions

1. **External Ad / Messaging Credentials**: Google Ads (`GOOGLE_ADS_WEBHOOK_KEY`), Meta Lead Forms (`META_LEAD_APP_SECRET`), WhatsApp Business (`WHATSAPP_API_TOKEN`), Institutional SMTP (`SMTP_HOST`), and DLT SMS (`SMS_PROVIDER_KEY`) remain `PENDING_CREDENTIALS` until college IT supplies API keys and approves campus firewall egress.
2. **Mobile Native Signing**: Google Play keystore and Apple Developer provisioning profile for signed Android `.aab` / iOS `.ipa` binaries require college Apple/Google accounts; local JS bundles compile cleanly via `expo export --platform all`.
3. **Physical Biometric/RFID Hardware**: Campus turnstile/biometric device vendor SDKs connect through `SimulatorDeviceAdapter` in staging until campus hardware IPs and shared HMAC secrets are commissioned (raw biometrics are never stored).
4. **Local Ollama LLM (Optional)**: CampChamp works deterministically offline with its bundled classifier (`model.json`); optional natural-language rephrasing requires running Ollama on `127.0.0.1:11434` with `CAMPCHAMP_LOCAL_MODEL` set.
5. **Institutional Policy Sign-Off**: Sample placeholder rules (e.g., library fine ₹2/day, default hostel/bus fee amounts) await final Bursar/Principal confirmation.
