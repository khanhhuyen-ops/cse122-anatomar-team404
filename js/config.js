/**
 * AnatomAR — Public Static-Site Supabase Configuration.
 * Contains ONLY the public Supabase project URL and publishable client key.
 * NEVER place `service_role`, `sbp_`, `sk_`, or secret credentials in this file.
 *
 * Local overrides:
 * - Load `js/config.local.js` before this file to set `window.__ANATOMAR_CONFIG__`.
 * - Or set `localStorage["anatomar.dataConfig.v1"]` in DevTools.
 */

(function () {
  var CLOUD_PUBLIC_CONFIG = {
    supabaseUrl: "https://zqxwkgvnrnyigdegsqsn.supabase.co",
    supabasePublishableKey: "sb_publishable_7dw4EwNLXYQPkd7XIHwwtQ_Q3H4ou_v",
    mode: globalThis.location?.hostname === "anatomar-cloud-demo.onrender.com" ? "cloud" : "local-demo",
    timeoutMs: 10000,
    cacheTtlMs: 300000,
    maxGetRetries: 2,
  };

  if (typeof globalThis.window !== "undefined" && !globalThis.window.__ANATOMAR_CONFIG__) {
    globalThis.window.__ANATOMAR_CONFIG__ = Object.assign({}, CLOUD_PUBLIC_CONFIG);
  }
})();
