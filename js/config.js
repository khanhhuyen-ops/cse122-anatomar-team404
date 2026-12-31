// Old bookmarks may contain a mode parameter. Keep their destination and use the same app.
const browser = globalThis.window;
if (browser?.location?.href) {
  const url = new URL(browser.location.href);
  if (url.searchParams.has("source")) {
    url.searchParams.delete("source");
    browser.history.replaceState(browser.history.state, "", url);
  }
}
