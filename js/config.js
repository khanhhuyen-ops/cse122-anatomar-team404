/**
 * AnatomAR — Public Static-Site Supabase Configuration.
 * Contains ONLY the public Supabase project URL and publishable client key.
 * NEVER place `service_role`, `sbp_`, `sk_`, or secret credentials in this file.
 *
 * Local overrides:
 * - Load `js/config.local.js` before this file to set `window.__ANATOMAR_CONFIG__`.
 * - Or set `localStorage["anatomar.dataConfig.v1"]` in DevTools.
 */

export const CLOUD_PUBLIC_CONFIG = Object.freeze({
  supabaseUrl: "https://zqxwkgvnrnyigdegsqsn.supabase.co",
  supabasePublishableKey: "sb_publishable_7dw4EwNLXYQPkd7XIHwwtQ_Q3H4ou_v",
  mode: "local-demo",
  timeoutMs: 10000,
  cacheTtlMs: 300000,
  maxGetRetries: 2,
});

if (typeof globalThis.window !== "undefined" && !globalThis.window.__ANATOMAR_CONFIG__) {
  globalThis.window.__ANATOMAR_CONFIG__ = { ...CLOUD_PUBLIC_CONFIG };
}
