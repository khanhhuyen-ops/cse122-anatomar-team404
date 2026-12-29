/**
 * AnatomAR — Live Supabase Cloud Integration & Regression Verification Suite.
 * Pure Node.js ESM (`node:assert/strict`), zero external packages.
 *
 * Tests against the live public Supabase project:
 *   https://zqxwkgvnrnyigdegsqsn.supabase.co
 */

import assert from "node:assert/strict";

// --- Minimal browser environment shims for Node.js ---
function createMemoryStorage() {
  const store = new Map();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key) {
      const k = String(key);
      return store.has(k) ? store.get(k) : null;
    },
    setItem(key, value) {
      store.set(String(key), String(value));
    },
    removeItem(key) {
      store.delete(String(key));
    },
    key(index) {
      return Array.from(store.keys())[index] ?? null;
    },
  };
}

const localStorageShim = createMemoryStorage();
const sessionStorageShim = createMemoryStorage();
const locationShim = {
  search: "",
  hash: "",
  href: "http://localhost:8000/",
  pathname: "/",
  origin: "http://localhost:8000",
};
const windowShim = {
  localStorage: localStorageShim,
  sessionStorage: sessionStorageShim,
  location: locationShim,
};

Object.defineProperty(globalThis, "location", {
  value: locationShim,
  configurable: true,
  writable: true,
});
Object.defineProperty(globalThis, "localStorage", {
  value: localStorageShim,
  configurable: true,
  writable: true,
});
Object.defineProperty(globalThis, "sessionStorage", {
  value: sessionStorageShim,
  configurable: true,
  writable: true,
});
Object.defineProperty(globalThis, "window", {
  value: windowShim,
  configurable: true,
  writable: true,
});

// Track live fetch URLs without mocking responses
const realFetch = globalThis.fetch.bind(globalThis);
const fetchedUrls = [];
globalThis.fetch = async (input, init) => {
  const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input?.url;
  if (rawUrl) fetchedUrls.push(rawUrl);
  return realFetch(input, init);
};

// Opt into the Cloud integration before importing the runtime state.
windowShim.__ANATOMAR_CONFIG__ = { mode: "cloud" };
const { CLOUD_PUBLIC_CONFIG } = await import("../../js/services/config.js");
const {
  DATA_MODES,
  DATA_MODE_LABELS,
  getDataMode,
  getDataModeInfo,
  markCloudOffline,
  switchToLocalDemo,
  retryCloudConnection,
} = await import("../../js/services/mode-state.js");
const { loadPublicCloudDatabase, invalidatePublicCloudCache } = await import(
  "../../js/services/cloud-provider.js"
);
const { getPublicCatalog, getPublicSystemCatalog, getPublicOrganModel } = await import(
  "../../js/api.js"
);

const SUPABASE_URL = "https://zqxwkgvnrnyigdegsqsn.supabase.co";
const results = [];

async function test(name, fn) {
  try {
    await fn();
    results.push({ name, status: "PASS" });
    console.log(`PASS  ${name}`);
  } catch (error) {
    results.push({ name, status: "FAIL", error });
    console.error(`FAIL  ${name}`);
    console.error(`      ${error?.stack || error}`);
  }
}

// =====================================================================
// 1. Initial State MUST be `connecting` ("Đang kết nối…"), NOT `cloud`
// =====================================================================
await test("Initial state is connecting ('Đang kết nối…'), NOT cloud", () => {
  assert.equal(CLOUD_PUBLIC_CONFIG.supabaseUrl, SUPABASE_URL);
  assert.equal(getDataMode(), DATA_MODES.CONNECTING);
  assert.notEqual(getDataMode(), DATA_MODES.CLOUD);
  const info = getDataModeInfo();
  assert.equal(info.mode, "connecting");
  assert.equal(info.label, "Đang kết nối…");
  assert.equal(DATA_MODE_LABELS[DATA_MODES.CONNECTING], "Đang kết nối…");
});

// =====================================================================
// 2. loadPublicCloudDatabase() fetches live & returns all 15 tables
// =====================================================================
let liveDb = null;
await test("loadPublicCloudDatabase() returns the public catalog with the correct quiz access", async () => {
  const key = CLOUD_PUBLIC_CONFIG.supabasePublishableKey;
  const bankResponse = await realFetch(SUPABASE_URL + "/rest/v1/rpc/cloud_quiz_bank", {
    method: "POST", body: "{}",
    headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(10000),
  });
  const bank = await bankResponse.json();
  const hasBank = bankResponse.ok;
  if (!hasBank) {
    assert.equal(bankResponse.status, 404);
    assert.equal(bank.code, "PGRST202", "A missing migration is the only supported legacy response");
  } else {
    assert.equal(bank.role, null);
    assert.ok(Array.isArray(bank.available));
    assert.ok(bank.available.some((entry) => entry.id === "quiz.heart-3d" && entry.count >= 1));
    assert.ok(bank.available.every((entry) => !Object.hasOwn(entry, "questions")));
    assert.deepEqual(bank.mine, []);
    assert.deepEqual(bank.history, []);
  }
  fetchedUrls.length = 0;
  invalidatePublicCloudCache();
  liveDb = await loadPublicCloudDatabase({ forceRefresh: true });
  assert.ok(liveDb && typeof liveDb === "object");

  const supabaseCalls = fetchedUrls.filter((u) => u.startsWith(`${SUPABASE_URL}/rest/v1/`));
  assert.ok(supabaseCalls.length >= 15, `Expected >=15 live PostgREST calls, got ${supabaseCalls.length}`);

  const expectedCounts = {
    anatomySources: 38,
    bodySystems: 11,
    systemSubdivisions: 45,
    organs: 210,
    anatomicalRelationships: 21,
    visualLayers: 7,
    anatomyReferenceAssets: 13,
    anatomyPrototypeBindings: 5,
    organModels: hasBank ? 11 : 10,
    organLessons: 2,
    visualLessons: 2,
    quizzes: hasBank ? 0 : 2,
    flashcardGroups: 2,
    ...(hasBank ? {} : { contentVersions: 8 }),
  };

  for (const [key, expected] of Object.entries(expectedCounts)) {
    const value = liveDb[key];
    const actual = Array.isArray(value)
      ? value.length
      : value && typeof value === "object"
        ? Object.keys(value).length
        : -1;
    assert.equal(actual, expected, `Table "${key}": expected ${expected}, got ${actual}`);
  }
  if (hasBank) {
    assert.ok(Array.isArray(liveDb.contentVersions) && liveDb.contentVersions.length > 0);
    assert.ok(liveDb.contentVersions.every((entry) => entry.contentType !== "quiz"),
      "Anonymous table reads must exclude raw quiz versions and their answer keys");
  }

  assert.ok(liveDb.publicSettings && typeof liveDb.publicSettings === "object", "publicSettings must be present");
  assert.ok(Array.isArray(liveDb.publicSettings.featuredSystemIds), "publicSettings.featuredSystemIds must be an array");
  assert.ok(Array.isArray(liveDb.publicSettings.featuredOrganIds), "publicSettings.featuredOrganIds must be an array");
  assert.ok(Array.isArray(liveDb.publicSettings.featuredAssetIds), "publicSettings.featuredAssetIds must be an array");
});

// =====================================================================
// 3. After live HTTP 200, getDataMode() transitions to `cloud`
// =====================================================================
await test("After live HTTP 200, getDataMode() transitions to cloud ('Supabase Cloud')", () => {
  assert.equal(getDataMode(), DATA_MODES.CLOUD);
  const info = getDataModeInfo();
  assert.equal(info.mode, "cloud");
  assert.equal(info.label, "Supabase Cloud");
  assert.equal(info.lastError, null);
  assert.ok(info.lastCheckedAt, "lastCheckedAt should be populated");
});

// =====================================================================
// 4. Public catalog helpers return valid mapped camelCase records
// =====================================================================
await test("Public catalog helpers return valid mapped camelCase records", async () => {
  const catalog = await getPublicCatalog();
  assert.ok(catalog && typeof catalog === "object");
  assert.equal(
    catalog.systems.length,
    liveDb.publicSettings.featuredSystemIds.length,
    "getPublicCatalog().systems should match featuredSystemIds length",
  );
  assert.ok(catalog.systems.length > 0);
  assert.ok(catalog.organs.length > 0);
  assert.ok(catalog.assets.length > 0);

  const heartOrgan = catalog.organs.find((o) => o.id === "organ.heart");
  assert.ok(heartOrgan, "Expected organ.heart in public catalog");
  assert.equal(typeof heartOrgan.nameVi, "string");
  assert.ok(Array.isArray(heartOrgan.systemIds), "Expected camelCase systemIds on organ");

  const circulatory = await getPublicSystemCatalog("circulatory");
  assert.ok(circulatory.system && circulatory.system.id === "circulatory");
  assert.equal(typeof circulatory.system.nameVi, "string");
  assert.ok(circulatory.organs.length > 0);
  assert.ok(circulatory.organs.some((o) => o.id === "organ.heart"));
  assert.ok(circulatory.subdivisions.length > 0);

  const heartModel = await getPublicOrganModel("organ.heart");
  assert.ok(heartModel, "Expected a model for organ.heart");
  assert.equal(heartModel.id, "asset.heart-model");
  assert.equal(heartModel.organId, "organ.heart");
  assert.equal(heartModel.publicUseAllowed, true);
  assert.equal(typeof heartModel.sourceUrl, "string");
});

// =====================================================================
// 5. RLS blocks unauthenticated reads of private tables (HTTP 200 [])
// =====================================================================
await test("RLS blocks unauthenticated reads of private tables (HTTP 200 [])", async () => {
  const privateTables = [
    "profiles",
    "quiz_attempts",
    "study_notes",
    "mock_exams",
    "lesson_questions",
    "class_faqs",
  ];

  const headers = {
    apikey: CLOUD_PUBLIC_CONFIG.supabasePublishableKey,
    Authorization: `Bearer ${CLOUD_PUBLIC_CONFIG.supabasePublishableKey}`,
    Accept: "application/json",
  };

  for (const table of privateTables) {
    const res = await realFetch(`${SUPABASE_URL}/rest/v1/${table}?select=*`, { headers });
    assert.equal(res.status, 200, `Expected HTTP 200 for anon read of ${table}, got ${res.status}`);
    const data = await res.json();
    assert.deepEqual(data, [], `Expected empty array [] for anon read of ${table}, got ${data?.length} rows`);
  }
});

// =====================================================================
// 6. Simulating 401 / 403 / 42501 via markCloudOffline() stays `cloud`
// =====================================================================
await test("markCloudOffline() ignores 401 / 403 / 42501 and stays cloud", () => {
  assert.equal(getDataMode(), DATA_MODES.CLOUD);

  const authErrors = [
    { status: 401, message: "JWT expired" },
    { status: 403, message: "Forbidden" },
    { code: "42501", message: "permission denied for table profiles" },
  ];

  for (const err of authErrors) {
    const info = markCloudOffline(err);
    assert.equal(info.mode, DATA_MODES.CLOUD, `Expected mode to stay cloud on ${JSON.stringify(err)}`);
    assert.equal(getDataMode(), DATA_MODES.CLOUD);
    assert.notEqual(getDataMode(), DATA_MODES.OFFLINE);
    assert.notEqual(getDataMode(), DATA_MODES.LOCAL_DEMO);
  }
});

// =====================================================================
// 7. switchToLocalDemo() and retryCloudConnection() transitions
// =====================================================================
await test("switchToLocalDemo() switches to local-demo; retryCloudConnection() resets to connecting and re-verifies cloud", async () => {
  const localInfo = switchToLocalDemo();
  assert.equal(localInfo.mode, DATA_MODES.LOCAL_DEMO);
  assert.equal(localInfo.label, "Dữ liệu mẫu cục bộ");
  assert.equal(getDataMode(), DATA_MODES.LOCAL_DEMO);

  const retryInfo = retryCloudConnection();
  assert.equal(retryInfo.mode, DATA_MODES.CONNECTING);
  assert.equal(retryInfo.label, "Đang kết nối…");
  assert.equal(getDataMode(), DATA_MODES.CONNECTING);

  invalidatePublicCloudCache();
  await loadPublicCloudDatabase({ forceRefresh: true });
  assert.equal(getDataMode(), DATA_MODES.CLOUD);
  assert.equal(getDataModeInfo().label, "Supabase Cloud");
});

// =====================================================================
// Summary
// =====================================================================
const passed = results.filter((r) => r.status === "PASS").length;
const failed = results.filter((r) => r.status === "FAIL").length;
console.log(`\nSummary: ${passed} passed, ${failed} failed, ${results.length} total.`);
if (failed > 0) {
  process.exitCode = 1;
}
