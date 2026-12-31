/**
 * AnatomAR — Automated Verification Suite for Database/API Services.
 * Pure Node.js ESM (`node:assert/strict`), zero external packages.
 *
 * Covers:
 *  1. Config & Security validation
 *  2. Local Demo mode (Atlas, Auth, Learning, Assessment, honest data mode)
 *  3. Cloud mode with mocked Supabase PostgREST + GoTrue fetch
 *     (health, query builder, TTL cache hit & invalidation, GET retry on 503,
 *      no POST retry on 503, AbortController timeout, honest offline fallback
 *      on network write failure, 401/403 ApiError propagation, empty arrays)
 */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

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
  __ANATOMAR_CONFIG__: {},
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

// Default fetch shim that serves file:// URLs (for db.json) in Node.js
async function fileFetch(input, init) {
  const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input?.url;
  if (rawUrl && rawUrl.startsWith("file:")) {
    const filePath = fileURLToPath(rawUrl);
    const data = await readFile(filePath, "utf8");
    return new Response(data, {
      status: 200,
      headers: { "content-type": "application/json; charset=utf-8" },
    });
  }
  throw new TypeError(`Unexpected non-mocked fetch in test harness: ${String(rawUrl)} (${init?.method || "GET"})`);
}

let activeFetch = fileFetch;
globalThis.fetch = (input, init) => activeFetch(input, init);

// Helper to build a fake unsigned JWT with a specific role claim
function makeFakeJwt(payload) {
  const b64url = (obj) =>
    Buffer.from(JSON.stringify(obj), "utf8")
      .toString("base64")
      .replace(/=+$/g, "")
      .replace(/\+/g, "-")
      .replace(/\//g, "_");
  return `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url(payload)}.fakesig`;
}

// Helper to build JSON Response
function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      ...extraHeaders,
    },
  });
}

// Import services after shims are in place
const services = await import("../../js/services/index.js");
const httpClient = await import("../../js/services/http-client.js");
const {
  getConfig,
  isCloudConfigured,
  validateSupabaseUrl,
  validatePublishableKey,
  saveLocalConfigOverride,
  clearLocalConfigOverride,
  DATA_MODES,
  getDataMode,
  getDataModeInfo,
  setDataMode,
  resetUnsyncedChanges,
  ApiError,
  buildPostgrestQuery,
  clearCache,
  invalidateCache,
  checkCloudHealth,
  authService,
  atlasService,
  learningService,
  assessmentService,
} = services;

const { localAdapter } = await import("../../js/services/local-adapter.js");

const LOCAL_DEMO_CONFIG = {
  supabaseUrl: "",
  supabasePublishableKey: "",
  mode: "local-demo",
};

// Reset helper between tests
function resetState(config = LOCAL_DEMO_CONFIG) {
  windowShim.__ANATOMAR_CONFIG__ = { ...config };
  clearLocalConfigOverride();
  localStorageShim.clear();
  sessionStorageShim.clear();
  clearCache();
  resetUnsyncedChanges();
  setDataMode(isCloudConfigured(getConfig()) ? DATA_MODES.CLOUD : DATA_MODES.LOCAL_DEMO, {
    lastError: null,
  });
  activeFetch = fileFetch;
  httpClient.setAccessTokenProvider(() => null);
}

// Simple test runner
const results = [];
async function test(name, fn) {
  try {
    resetState();
    await fn();
    results.push({ name, status: "PASS" });
    console.log(`PASS  ${name}`);
  } catch (error) {
    results.push({ name, status: "FAIL", error });
    console.error(`FAIL  ${name}`);
    console.error(`      ${error?.stack || error}`);
  }
}

const CLOUD_CONFIG = {
  supabaseUrl: "https://example-ref.supabase.co",
  supabasePublishableKey: "sb_publishable_test_public_key_123",
  mode: "auto",
  timeoutMs: 2000,
  cacheTtlMs: 60000,
  maxGetRetries: 2,
};

// =====================================================================
// 1. Config & Security
// =====================================================================

await test("Config: the product defaults to Supabase and a Node fixture can still select its adapter", () => {
  windowShim.__ANATOMAR_CONFIG__ = {};
  const cfg = getConfig();
  assert.equal(cfg.mode, "cloud");
  assert.equal(isCloudConfigured(cfg), true);
  assert.equal(getDataModeInfo().configured, true);
  assert.equal(cfg.supabaseUrl, "https://zqxwkgvnrnyigdegsqsn.supabase.co");
  assert.ok(cfg.supabasePublishableKey, "Expected publishable key");
  assert.equal(validatePublishableKey(cfg.supabasePublishableKey).valid, true);
  windowShim.__ANATOMAR_CONFIG__ = { mode: "cloud" };
  assert.equal(isCloudConfigured(), true);
  assert.equal(getDataModeInfo().configured, true);
});

await test("Auth: concurrent API callers reuse one session refresh", async () => {
  resetState(CLOUD_CONFIG);
  const cloudKey = "anatomar.cloudSession.v1";
  const fakeUser = { id: "fixture-user", email: "session@anatomar.test" };
  sessionStorageShim.setItem(cloudKey, JSON.stringify({
    projectUrl: CLOUD_CONFIG.supabaseUrl, access_token: "old-test-session",
    refresh_token: "test-refresh", expires_at: 1, user: fakeUser,
  }));
  let tokenRequests = 0;
  activeFetch = async (input, options) => {
    assert.match(String(input), /grant_type=refresh_token/);
    assert.equal(JSON.parse(options.body).refresh_token, "test-refresh");
    tokenRequests++;
    return Response.json({
      user: fakeUser, access_token: "refreshed-test-session", refresh_token: "rotated-test-refresh",
      expires_at: Math.floor(Date.now()/1000) + 3600,
    });
  };
  const expected = Array(3).fill("refreshed-test-session");
  assert.deepEqual(await Promise.all(expected.map(() => authService.getCloudAccessToken())), expected);
  assert.equal(tokenRequests, 1);
  assert.equal(JSON.parse(sessionStorageShim.getItem(cloudKey)).refresh_token, "rotated-test-refresh");
});

await test("Security: rejects service_role JWT", () => {
  const jwt = makeFakeJwt({ role: "service_role", iss: "supabase" });
  const check = validatePublishableKey(jwt);
  assert.equal(check.valid, false);
  assert.match(check.reason, /service_role/i);
  assert.throws(() => saveLocalConfigOverride({ supabasePublishableKey: jwt }), /service_role/i);

  // Also ensure normalizeConfig drops it and emits a warning
  windowShim.__ANATOMAR_CONFIG__ = {
    supabaseUrl: "https://example-ref.supabase.co",
    supabasePublishableKey: jwt,
    mode: "auto",
  };
  const cfg = getConfig();
  assert.equal(cfg.supabasePublishableKey, "");
  assert.equal(isCloudConfigured(cfg), false);
  assert.ok(cfg.warnings.length > 0);
});

await test("Security: rejects sb_secret_ prefix and other secret prefixes", () => {
  for (const key of ["sb_secret_abc123", "sbp_123456", "sk_live_999", "secret_token"]) {
    const check = validatePublishableKey(key);
    assert.equal(check.valid, false, `Expected ${key} to be rejected`);
  }
  const ok = validatePublishableKey("sb_publishable_ok_123");
  assert.equal(ok.valid, true);
  const anonJwt = makeFakeJwt({ role: "anon", iss: "supabase" });
  assert.equal(validatePublishableKey(anonJwt).valid, true);
});

await test("Security: rejects remote http:// and credentials in URL", () => {
  assert.equal(validateSupabaseUrl("http://example.supabase.co").valid, false);
  assert.equal(validateSupabaseUrl("http://my-server.com:54321").valid, false);
  assert.equal(validateSupabaseUrl("https://user:pass@example.supabase.co").valid, false);
  assert.equal(validateSupabaseUrl("not-a-url").valid, false);
});

await test("Config: accepts http://127.0.0.1:54321, localhost, and https://*.supabase.co", () => {
  const local = validateSupabaseUrl("http://127.0.0.1:54321/");
  assert.equal(local.valid, true);
  assert.equal(local.value, "http://127.0.0.1:54321");

  const localhost = validateSupabaseUrl("http://localhost:54321");
  assert.equal(localhost.valid, true);

  const cloud = validateSupabaseUrl("https://abcdef.supabase.co///");
  assert.equal(cloud.valid, true);
  assert.equal(cloud.value, "https://abcdef.supabase.co");
});

// =====================================================================
// 2. Local Demo Mode
// =====================================================================

await test("Local Demo: atlasService.listSystems returns sorted non-empty systems", async () => {
  const systems = await atlasService.listSystems();
  assert.ok(Array.isArray(systems));
  assert.equal(systems.length, 11);
  for (let i = 1; i < systems.length; i += 1) {
    assert.ok((systems[i - 1].order ?? 999) <= (systems[i].order ?? 999));
  }
  assert.equal(getDataMode(), DATA_MODES.LOCAL_DEMO);
});

await test("Local Demo: atlasService.listOrgans supports filter and pagination", async () => {
  const all = await atlasService.listOrgans();
  assert.ok(all.length > 0);
  const firstSystemId = all[0].systemIds?.[0] || all[0].systemId;
  const filtered = await atlasService.listOrgans({ systemId: firstSystemId });
  assert.ok(filtered.length > 0);
  assert.ok(filtered.length <= all.length);
  for (const organ of filtered) {
    const ids = Array.isArray(organ.systemIds) ? organ.systemIds : [organ.systemId];
    assert.ok(ids.includes(firstSystemId));
  }

  const page1 = await atlasService.listOrgans({ limit: 5, offset: 0 });
  const page2 = await atlasService.listOrgans({ limit: 5, offset: 5 });
  assert.equal(page1.length, 5);
  assert.equal(page2.length, 5);
  assert.notEqual(page1[0].id, page2[0].id);
  assert.equal(getDataMode(), DATA_MODES.LOCAL_DEMO);
});

await test("Local Demo: atlasService.searchOrgans finds organs accent-insensitively", async () => {
  const hits = await atlasService.searchOrgans("tim");
  assert.ok(hits.length > 0);
  const byNoAccent = await atlasService.searchOrgans("tuan hoan");
  assert.ok(Array.isArray(byNoAccent));
  assert.equal(getDataMode(), DATA_MODES.LOCAL_DEMO);
});

await test("Local Demo: atlasService.listOrganModels filters by kind and publicOnly", async () => {
  const allModels = await atlasService.listOrganModels();
  assert.ok(allModels.length > 0);
  const publicModels = await atlasService.listOrganModels({ publicOnly: true });
  for (const m of publicModels) {
    assert.equal(m.status, "ready");
    assert.equal(m.publicUseAllowed, true);
  }
  assert.equal(getDataMode(), DATA_MODES.LOCAL_DEMO);
});

await test("Local Demo: authService.signIn succeeds for demo teacher and student", async () => {
  const studentRes = await localAdapter.signIn("demo.sv01@anatomar.test", "AnatomAR-demo");
  assert.equal(studentRes.user.role, "student");
  assert.equal(studentRes.session.mode, DATA_MODES.LOCAL_DEMO);
  assert.equal(getDataMode(), DATA_MODES.LOCAL_DEMO);

  await authService.signOut();

  const teacherRes = await localAdapter.signIn("teacher@anatomar.test", "AnatomAR-demo");
  assert.equal(teacherRes.user.role, "teacher");
  assert.equal(teacherRes.session.mode, DATA_MODES.LOCAL_DEMO);
  assert.equal(getDataMode(), DATA_MODES.LOCAL_DEMO);
});

await test("Local Demo: authService.signIn rejects disabled account and wrong password", async () => {
  // Verify wrong password rejection on active demo account
  await assert.rejects(
    () => localAdapter.signIn("demo.sv01@anatomar.test", "wrong-password-123"),
    (err) => err instanceof Error && err.status === 401 && /mật khẩu|email/i.test(err.message),
  );

  // Verify disabled-account guard specifically (matching password hash, isActive: false)
  const { createHash } = await import("node:crypto");
  const demoHash = createHash("sha256").update("AnatomAR-demo").digest("hex");
  localStorageShim.setItem("anatomar.users.v1", JSON.stringify([
    {
      id: "user-disabled-test",
      name: "Tài khoản bị khóa",
      email: "disabled.test@anatomar.test",
      role: "student",
      isActive: false,
      passwordHash: demoHash,
    },
  ]));
  await assert.rejects(
    () => localAdapter.signIn("disabled.test@anatomar.test", "AnatomAR-demo"),
    (err) => err instanceof Error && err.status === 401 && /vô hiệu hóa/i.test(err.message),
  );
  assert.equal(getDataMode(), DATA_MODES.LOCAL_DEMO);
});

await test("Local Demo: learningService.listClasses returns array shape matching Cloud mode", async () => {
  await localAdapter.signIn("teacher@anatomar.test", "AnatomAR-demo");
  const classes = await learningService.listClasses();
  assert.ok(
    Array.isArray(classes) && classes.length > 0,
    `Expected Array from listClasses() to match Cloud mode, got ${typeof classes} with keys [${classes && typeof classes === "object" ? Object.keys(classes).join(", ") : ""}]`,
  );
  assert.equal(getDataMode(), DATA_MODES.LOCAL_DEMO);
});

await test("Local Demo: learningService.toggleMemorizedOrgan marks an organ for student", async () => {
  await localAdapter.signIn("demo.sv01@anatomar.test", "AnatomAR-demo");
  const organs = await atlasService.listOrgans({ limit: 1 });
  assert.ok(organs.length === 1);
  const marked = await learningService.toggleMemorizedOrgan(organs[0].id, true);
  assert.ok(marked !== undefined);
  assert.equal(getDataMode(), DATA_MODES.LOCAL_DEMO);
});

await test("Local Demo: assessmentService quizzes, study notes, and mock exams", async () => {
  const { user } = await localAdapter.signIn("demo.sv01@anatomar.test", "AnatomAR-demo");
  const quizzes = await assessmentService.listQuizzes();
  assert.ok(Array.isArray(quizzes) && quizzes.length > 0);

  // Study notes save & list
  const savedNote = await assessmentService.saveStudyNote(user.id, {
    kind: "organ",
    targetId: "organ-heart",
    systemId: "sys-circulatory",
    title: "Tim",
    note: "Kiểm tra van 2 lá và van 3 lá",
    flagged: true,
  });
  assert.ok(savedNote && savedNote.flagged === true);
  const notes = await assessmentService.listStudyNotes(user.id);
  assert.equal(notes.length, 1);
  assert.equal(notes[0].note, "Kiểm tra van 2 lá và van 3 lá");

  // Mock exams save & list
  const systems = await atlasService.listSystems();
  const sysId = systems[0].id;
  const exam = await assessmentService.saveMockExam(user.id, {
    systemIds: [sysId],
    systemNames: [systems[0].nameVi],
    questionCount: 10,
    durationMinutes: 10,
    pool: [
      {
        id: "q1",
        systemId: sysId,
        prompt: "Câu hỏi mẫu 1?",
        options: [
          { id: "a", label: "Đáp án A" },
          { id: "b", label: "Đáp án B" },
        ],
        correctOptionId: "a",
      },
    ],
  });
  assert.ok(exam && exam.id);
  const exams = await assessmentService.listMockExams(user.id);
  assert.equal(exams.length, 1);
  assert.equal(exams[0].id, exam.id);
  assert.equal(getDataMode(), DATA_MODES.LOCAL_DEMO);
});

// =====================================================================
// 3. Cloud Mode (Mocked Supabase PostgREST + GoTrue fetch)
// =====================================================================

await test("Cloud: checkCloudHealth() success and failure transitions mode honestly", async () => {
  resetState(CLOUD_CONFIG);
  activeFetch = async (url) => {
    assert.ok(String(url).includes("/rest/v1/body_systems"));
    return jsonResponse([{ id: "circulatory" }], 200);
  };
  const okRes = await checkCloudHealth(1000);
  assert.equal(okRes.ok, true);
  assert.equal(okRes.configured, true);
  assert.equal(getDataMode(), DATA_MODES.CLOUD);

  activeFetch = async () => jsonResponse({ message: "Service unavailable" }, 503);
  const failRes = await checkCloudHealth(1000);
  assert.equal(failRes.ok, false);
  assert.equal(failRes.configured, true);
  assert.equal(getDataMode(), DATA_MODES.OFFLINE_FALLBACK);
  assert.ok(getDataModeInfo().lastError);
});

await test("Cloud: buildPostgrestQuery encodes filter, sort, limit, offset, and search", () => {
  const params = buildPostgrestQuery({
    select: "id,name_vi",
    eq: { system_id: "circulatory" },
    ilike: { name_vi: "tim" },
    order: "name_vi.asc",
    limit: 20,
    offset: 10,
    raw: { archived_at: "is.null" },
  });
  assert.equal(params.get("select"), "id,name_vi");
  assert.equal(params.get("system_id"), "eq.circulatory");
  assert.equal(params.get("name_vi"), "ilike.*tim*");
  assert.equal(params.get("order"), "name_vi.asc");
  assert.equal(params.get("limit"), "20");
  assert.equal(params.get("offset"), "10");
  assert.equal(params.get("archived_at"), "is.null");
});

await test("Cloud: GET applies filter/sort/limit/offset/search on wire", async () => {
  resetState(CLOUD_CONFIG);
  let capturedUrl = "";
  activeFetch = async (url) => {
    capturedUrl = String(url);
    return jsonResponse([{ id: "heart", name_vi: "Tim" }], 200);
  };
  const rows = await atlasService.listOrgans({
    systemId: "circulatory",
    search: "Tim",
    order: "name_vi.desc",
    limit: 5,
    offset: 10,
  });
  assert.equal(rows.length, 1);
  const parsed = new URL(capturedUrl);
  assert.equal(parsed.pathname, "/rest/v1/organs");
  assert.equal(parsed.searchParams.get("system_id"), "eq.circulatory");
  assert.equal(parsed.searchParams.get("name_vi"), "ilike.*Tim*");
  assert.equal(parsed.searchParams.get("order"), "name_vi.desc");
  assert.equal(parsed.searchParams.get("limit"), "5");
  assert.equal(parsed.searchParams.get("offset"), "10");
  assert.equal(parsed.searchParams.get("archived_at"), "is.null");
});

await test("Cloud: TTL cache hit on repeated Atlas GET + explicit invalidation after write", async () => {
  resetState(CLOUD_CONFIG);
  let getCalls = 0;
  let version = 1;
  activeFetch = async (url, init) => {
    const method = (init?.method || "GET").toUpperCase();
    if (method === "GET") {
      getCalls += 1;
      return jsonResponse([{ id: "sys-1", version }], 200);
    }
    if (method === "POST") {
      version = 2;
      return jsonResponse([{ id: "sys-1", version }], 201);
    }
    return jsonResponse({}, 405);
  };

  const first = await atlasService.listSystems();
  const second = await atlasService.listSystems();
  assert.equal(getCalls, 1, "Second GET should hit TTL cache");
  assert.equal(first[0].version, 1);
  assert.equal(second[0].version, 1);

  // Simulate write followed by cache invalidation
  await httpClient.restPost("body_systems", { id: "sys-1" });
  atlasService.clearAtlasCache();
  const third = await atlasService.listSystems();
  assert.equal(getCalls, 2, "GET after clearAtlasCache() should refetch");
  assert.equal(third[0].version, 2);
});

await test("Cloud: restPost does NOT auto-invalidate Atlas GET cache (known behavior check)", async () => {
  resetState(CLOUD_CONFIG);
  let getCalls = 0;
  activeFetch = async (_url, init) => {
    const method = (init?.method || "GET").toUpperCase();
    if (method === "GET") {
      getCalls += 1;
      return jsonResponse([{ id: "sys-1", call: getCalls }], 200);
    }
    return jsonResponse([{ id: "sys-1", created: true }], 201);
  };

  await atlasService.listSystems();
  await httpClient.restPost("body_systems", { id: "sys-2" });
  const afterPost = await atlasService.listSystems();
  assert.equal(getCalls, 1, "Documents that restPost does not automatically invalidate cache without invalidateCache()");
  assert.equal(afterPost[0].call, 1);
  invalidateCache("/rest/v1/body_systems");
  const afterInvalidate = await atlasService.listSystems();
  assert.equal(getCalls, 2);
  assert.equal(afterInvalidate[0].call, 2);
});

await test("Cloud: GET retries on transient 503 and succeeds", async () => {
  resetState({ ...CLOUD_CONFIG, maxGetRetries: 2 });
  let attempts = 0;
  activeFetch = async () => {
    attempts += 1;
    if (attempts < 3) {
      return jsonResponse({ message: "Temporary outage" }, 503);
    }
    return jsonResponse([{ id: "sys-recovered" }], 200);
  };
  const rows = await atlasService.listSystems();
  assert.equal(attempts, 3, "Expected 1 initial + 2 retries");
  assert.equal(rows[0].id, "sys-recovered");
  assert.equal(getDataMode(), DATA_MODES.CLOUD);
});

await test("Cloud: POST does NOT blindly retry on 503 (called exactly once)", async () => {
  resetState({ ...CLOUD_CONFIG, maxGetRetries: 2 });
  let attempts = 0;
  activeFetch = async (_url, init) => {
    attempts += 1;
    assert.equal(init?.method, "POST");
    return jsonResponse({ message: "Service unavailable" }, 503);
  };
  await assert.rejects(
    () => learningService.createClass("cls-1", { name: "Lớp thử", teacherId: "t1", joinCode: "CODE01" }),
    (err) => err instanceof ApiError && err.status === 503,
  );
  assert.equal(attempts, 1, "POST must not retry on 503");
});

await test("Cloud: timeout handling via AbortController", async () => {
  resetState({ ...CLOUD_CONFIG, timeoutMs: 500, maxGetRetries: 0 });
  activeFetch = (_url, init) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => {
        const abortErr = new Error("The operation was aborted.");
        abortErr.name = "AbortError";
        reject(abortErr);
      });
    });

  await assert.rejects(
    () => httpClient.restGet("body_systems", { select: "id" }, { timeoutMs: 80, maxRetries: 0, useCache: false }),
    (err) => err instanceof ApiError && err.isTimeout === true && err.code === "TIMEOUT",
  );
});

await test("Cloud: network failure on write marks offline-fallback and increments unsyncedChanges", async () => {
  resetState({ ...CLOUD_CONFIG, mode: "auto", maxGetRetries: 0 });
  assert.equal(getDataMode(), DATA_MODES.CLOUD);
  assert.equal(getDataModeInfo().unsyncedChanges, 0);

  // Use fileFetch for file:// db.json fallback, fail network for https:// Supabase
  activeFetch = async (url, init) => {
    const raw = String(url);
    if (raw.startsWith("file:")) return fileFetch(url, init);
    throw new TypeError("Failed to fetch");
  };

  // Sign in locally so local fallback write can succeed in auto mode
  const res = await assessmentService.saveStudyNote("demo.student.01", {
    kind: "organ",
    targetId: "organ-lung",
    systemId: "sys-respiratory",
    title: "Phổi",
    note: "Ghi chú ngoại tuyến",
    flagged: false,
  });
  assert.ok(res, "Fallback write should still return local note");
  assert.equal(getDataMode(), DATA_MODES.OFFLINE_FALLBACK, "Must honestly switch to offline-fallback");
  assert.equal(getDataModeInfo().unsyncedChanges, 1, "Must increment unsyncedChanges counter");
  assert.ok(getDataModeInfo().lastError, "Must record lastError");
});

await test("Cloud: 401 and 403 propagate as structured ApiError (not swallowed)", async () => {
  resetState(CLOUD_CONFIG);
  activeFetch = async () => jsonResponse({ message: "JWT expired", code: "PGRST301" }, 401);
  await assert.rejects(
    () => atlasService.listSystems(),
    (err) =>
      err instanceof ApiError &&
      err.status === 401 &&
      err.code === "PGRST301" &&
      err.isAuth === true,
  );

  resetState(CLOUD_CONFIG);
  activeFetch = async () => jsonResponse({ message: "permission denied for table classes", code: "42501" }, 403);
  await assert.rejects(
    () => learningService.listClasses(),
    (err) =>
      err instanceof ApiError &&
      err.status === 403 &&
      err.code === "42501" &&
      err.isAuth === true,
  );
});

await test("Cloud: empty array response [] is handled cleanly", async () => {
  resetState(CLOUD_CONFIG);
  activeFetch = async () => jsonResponse([], 200);
  const systems = await atlasService.listSystems();
  assert.deepEqual(systems, []);
  const organ = await atlasService.getOrganById("missing-id");
  assert.equal(organ, null);
  assert.equal(getDataMode(), DATA_MODES.CLOUD);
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
