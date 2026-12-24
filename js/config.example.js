/**
 * AnatomAR — Static-site runtime configuration template.
 *
 * Browsers cannot read `.env` files directly when hosted statically.
 * To enable Supabase Cloud mode locally without committing keys:
 *   1. Copy this file to `js/config.local.js` (already listed in `.gitignore`).
 *   2. Fill in your project's public URL and anon/publishable key.
 *   3. Load `<script type="module" src="./js/config.local.js"></script>` before app modules.
 *
 * SECURITY: NEVER place `service_role` keys or secret tokens here.
 */

export const DEFAULT_CONFIG = Object.freeze({
  supabaseUrl: "",
  supabasePublishableKey: "",
  // "auto" | "cloud" | "local-demo"
  mode: "auto",
  timeoutMs: 10000,
  cacheTtlMs: 300000,
  maxGetRetries: 2,
});

// Example local override (uncomment only in git-ignored `js/config.local.js`):
// window.__ANATOMAR_CONFIG__ = {
//   ...DEFAULT_CONFIG,
//   supabaseUrl: "https://your-project-ref.supabase.co",
//   supabasePublishableKey: "sb_publishable_your_public_key_here",
//   mode: "auto",
// };
