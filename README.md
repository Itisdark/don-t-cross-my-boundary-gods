# don-t-cross-my-boundary-gods
Comic

## Full comic access

The Razorpay checkout charges ₹99 once for Chapters 6 onward. Set these server-side environment variables in Vercel:

- `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` for the same Razorpay account and mode.
- `PREMIUM_ACCESS_SECRET` as an independent random secret. Keep it stable so recovery codes continue to work.
- `PREMIUM_CONTENT_KEY` as 64 hex characters from a 32-byte random key.

Run `node scripts/seal-premium.mjs` with the content key in the environment before deploying. Commit the resulting encrypted chapter files and remove cleartext premium chapter directories from the deployment branch. Keep the cleartext source and the content key in private storage. Repeat sealing for new chapters. Previous public Git commits and copies already downloaded may still contain original panels.

Start in Razorpay Test Mode. Confirm that automatic capture is enabled, then verify a test purchase, direct image denial without a purchase, and restoring access in a second browser using the recovery code. Switch to live credentials only when those checks pass. Readers keep their recovery code to restore access after clearing cookies or switching devices.
