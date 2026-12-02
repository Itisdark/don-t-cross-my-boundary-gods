# don-t-cross-my-boundary-gods
Comic

## Full comic access

The Razorpay checkout charges ₹99 once for Chapters 6 onward. Set these server-side environment variables in Vercel:

- `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` for the same Razorpay account and mode.
- `PREMIUM_ACCESS_SECRET` as an independent random secret. Keep it stable so recovery codes continue to work.
Use different access secrets for Preview and Production. The static build omits Chapters 6 onward. The premium function includes chapter files in its server-only bundle and serves them after checking access. New chapters follow the same chapter folder layout. The public source repository and previous public deployments may still expose original panels. Move the source to private storage before treating the live paywall as exclusive distribution.

Start in Razorpay Test Mode. Confirm that automatic capture is enabled, then verify a test purchase, direct image denial without a purchase, and restoring access in a second browser using the recovery code. Switch to live credentials only when those checks pass. Readers keep their recovery code to restore access after clearing cookies or switching devices.
