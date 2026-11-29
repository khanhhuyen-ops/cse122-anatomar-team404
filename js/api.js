// Hợp đồng mock dùng chung khi tích hợp các trang đăng nhập và quản trị.
const DB_KEY = 'anatomar.mock.v1';
const SESSION_KEY = 'anatomar.session.v1';
let initialData;

export class MockError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function check(condition, status, message) {
  if (!condition) throw new MockError(status, message);
}

export const now = () => new Date().toISOString();
export const record = (values) => ({ id: crypto.randomUUID(), createdAt: now(), updatedAt: now(), ...values });

async function database() {
  if (!initialData) {
    initialData = fetch(new URL('../db.json', import.meta.url)).then(async (response) => {
      check(response.ok, 503, 'Không tải được dữ liệu AnatomAR.');
      return response.json();
    }).catch(() => {
      initialData = undefined;
      throw new MockError(503, 'Không tải được dữ liệu AnatomAR.');
    });
  }
  const seed = await initialData;
  const saved = localStorage.getItem(DB_KEY);
  return saved ? { ...structuredClone(seed), ...JSON.parse(saved) } : structuredClone(seed);
}

function authenticate(db, role) {
  const session = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
  const user = db.users.find((entry) => entry.id === session?.userId && entry.status === 'active');
  check(user && session.expiresAt > Date.now(), 401, 'Phiên đã hết hạn. Vui lòng đăng nhập.');
  check(!role || user.role === role, 403, 'Tài khoản hiện tại không có quyền vào khu vực này.');
  return user;
}

function publicUser({ id, displayName, email, role, reducedMotion }) {
  return { id, displayName, email, role, reducedMotion };
}

export async function login(email, password) {
  const db = await database();
  const user = db.users.find((entry) => entry.email === email.trim().toLowerCase() && entry.password === password);
  check(user?.status === 'active', 401, 'Thông tin đăng nhập không hợp lệ hoặc tài khoản đã bị vô hiệu hóa.');
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ userId: user.id, expiresAt: Date.now() + 8 * 3600_000 }));
  return publicUser(user);
}

export function logout() {
  sessionStorage.removeItem(SESSION_KEY);
}

export async function getSession(role) {
  return publicUser(authenticate(await database(), role));
}

// Callbacks run synchronously against the latest snapshot after initialization.
// A failed operation never commits partial changes.
export async function withRole(role, operation, write = false) {
  const db = await database();
  const result = operation(db, authenticate(db, role));
  if (write) {
    const { anatomySources, anatomicalRelationships,
      visualLayers, anatomyReferenceAssets, anatomyReferenceAuditPath, anatomyPrototypeBindings, ...mutable } = db;
    localStorage.setItem(DB_KEY, JSON.stringify(mutable));
  }
  return result;
}
