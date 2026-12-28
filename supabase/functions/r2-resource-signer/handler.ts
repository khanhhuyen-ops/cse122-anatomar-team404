import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "npm:@aws-sdk/client-s3@3.1020.0";
import { getSignedUrl } from "npm:@aws-sdk/s3-request-presigner@3.1020.0";
import { FetchHttpHandler } from "npm:@smithy/fetch-http-handler@5.8.1";
import { createClient } from "npm:@supabase/supabase-js@2.95.3";
import { allowedUpload, isObjectKey, isUuid, type Upload, validateMagic } from "./validation.ts";

const env = Deno.env;
const SUPABASE_URL = env.get("SUPABASE_URL") ?? "";
const ANON_KEY = env.get("SUPABASE_PUBLISHABLE_KEY") || env.get("SUPABASE_ANON_KEY") || "";
const SERVICE_KEY = env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const BUCKET = env.get("R2_BUCKET_NAME") ?? "";
const PUBLIC_BASE = env.get("R2_PUBLIC_BASE_URL") || SUPABASE_URL + "/functions/v1/r2-resource-signer";
const origins = new Set(
  (env.get("R2_ALLOWED_ORIGINS") ??
    "https://vtkh.cloud,http://localhost:8000,http://127.0.0.1:8000").split(",").map((s) => s.trim()),
);
const uploadLifetime = 300;
const noSession = { auth: { persistSession: false, autoRefreshToken: false } };
let storage: S3Client | undefined;

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function requireValue(condition: unknown, message: string, status = 422): asserts condition {
  if (!condition) throw new HttpError(status, message);
}

function client() {
  requireValue(SUPABASE_URL && ANON_KEY && SERVICE_KEY, "Chưa cấu hình Supabase cho dịch vụ tài nguyên.", 503);
  return createClient(SUPABASE_URL, SERVICE_KEY, noSession);
}

function storageConfig() {
  const account = env.get("R2_ACCOUNT_ID");
  const accessKeyId = env.get("R2_ACCESS_KEY_ID");
  const secretAccessKey = env.get("R2_SECRET_ACCESS_KEY");
  requireValue(
    account && /^[a-f0-9]{32}$/i.test(account) && BUCKET && accessKeyId && secretAccessKey,
    "Chưa cấu hình kho tệp R2.",
    503,
  );
  return { account, accessKeyId, secretAccessKey };
}

function storageClient(
  account: string,
  credentials: { accessKeyId: string; secretAccessKey: string; sessionToken?: string },
) {
  return new S3Client({
    region: "auto",
    endpoint: `https://${account}.r2.cloudflarestorage.com`,
    credentials,
    requestHandler: new FetchHttpHandler({ requestTimeout: 6000 }),
    maxAttempts: 1,
    defaultUserAgentProvider: () => Promise.resolve([["app", "AnatomAR"]]),
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
}

function r2() {
  if (!storage) {
    const { account, accessKeyId, secretAccessKey } = storageConfig();
    storage = storageClient(account, { accessKeyId, secretAccessKey });
  }
  return storage;
}

async function scopedSigner(key: string, operation: "PutObject" | "GetObject") {
  const { account, accessKeyId } = storageConfig();
  const apiToken = env.get("CLOUDFLARE_API_TOKEN");
  requireValue(apiToken, "Chưa cấu hình Cloudflare Temporary Credentials.", 503);
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${account}/r2/temp-access-credentials`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${apiToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        bucket: BUCKET,
        parentAccessKeyId: accessKeyId,
        objects: [key],
        permission: operation === "PutObject" ? "object-read-write" : "object-read-only",
        ttlSeconds: uploadLifetime + 30,
      }),
      signal: AbortSignal.timeout(8000),
    },
  );
  requireValue(response.ok, "Cloudflare chưa cấp quyền tạm thời cho tệp.", 502);
  const payload = await response.json();
  const value = payload.result;
  requireValue(
    payload.success && typeof value?.accessKeyId === "string" && value.accessKeyId &&
      value.accessKeyId !== accessKeyId && value.secretAccessKey && value.sessionToken,
    "Cloudflare chưa cấp khóa tạm thời riêng cho tệp.",
    502,
  );
  return storageClient(account, {
    accessKeyId: value.accessKeyId,
    secretAccessKey: value.secretAccessKey,
    sessionToken: value.sessionToken,
  });
}

type Admin = ReturnType<typeof client>;
type Body = Record<string, unknown>;
type KeyRow = { object_key: string; put_expires_at: string };

function href(id: string, slot = "file") {
  const url = new URL(PUBLIC_BASE);
  requireValue(
    url.protocol === "https:" || (url.protocol === "http:" &&
      ["127.0.0.1", "localhost"].includes(url.hostname)),
    "URL tài nguyên chưa được cấu hình đúng.",
    503,
  );
  url.searchParams.set("resource", id);
  url.searchParams.set("slot", slot);
  return url.href;
}

function description(value: unknown, max: number, name: string) {
  requireValue(typeof value === "string" && value.trim().length <= max, `${name} vượt giới hạn.`);
  return value.trim();
}

function sourceLink(value: unknown) {
  const text = description(value ?? "", 500, "Nguồn");
  if (!text) return null;
  const url = URL.parse(text);
  requireValue(url?.protocol === "https:" && !url.username && !url.password, "Nhập URL nguồn HTTPS hợp lệ.");
  return url.href;
}

function relation(value: unknown) {
  if (value === "" || value == null) return null;
  requireValue(
    typeof value === "string" && /^[A-Za-z0-9._-]{1,120}$/.test(value),
    "Mã cơ quan hoặc hệ không hợp lệ.",
  );
  return value;
}

function revision(value: unknown) {
  if (value == null) return null;
  requireValue(
    typeof value === "number" && Number.isSafeInteger(value) && value > 0 && value < 2_147_483_647,
    "Phiên bản tài nguyên không hợp lệ.",
  );
  return value;
}

function dbError(error: { code?: string } | null) {
  if (!error) return;
  if (error.code === "42501") throw new HttpError(403, "Bạn không có quyền thay đổi tài nguyên này.");
  if (error.code === "PT409") {
    throw new HttpError(409, "Tài nguyên hoặc lượt tải đã thay đổi. Tải lại danh sách để tiếp tục.");
  }
  if (error.code === "PT429") throw new HttpError(429, "Có quá nhiều lượt tải chưa hoàn tất.");
  if (["22023", "23503", "23514", "23502"].includes(error.code || "")) {
    throw new HttpError(422, "Dữ liệu tài nguyên chưa hợp lệ.");
  }
  if (error.code === "23505") throw new HttpError(409, "Tài nguyên đã thay đổi. Tải lại danh sách.");
  throw new HttpError(502, "Supabase chưa xác nhận thao tác. Tải lại danh sách trước khi thử lại.");
}

async function change(admin: Admin, actor: string, action: string, input: Body) {
  const { data, error } = await admin.rpc("r2_resource_change", {
    p_actor: actor,
    p_action: action,
    p_input: input,
  });
  dbError(error);
  return data;
}

async function cleanup(admin: Admin, actor: string | null, keys?: string[]) {
  if (keys && !keys.length) return { removed: 0, pending: 0 };
  let rows: KeyRow[];
  if (keys) {
    const { data, error } = await admin.from("resource_objects").select("object_key,put_expires_at")
      .in("object_key", keys).eq("state", "deleting");
    if (error) return { removed: 0, pending: keys.length };
    rows = data || [];
  } else {
    const { data, error } = await admin.rpc("r2_resource_cleanup", { p_actor: actor });
    dbError(error);
    rows = data || [];
  }
  const outcomes = await Promise.all(rows.map(async (row) => {
    // A still-valid PUT URL could recreate a deleted key. Retain its tombstone until expiry.
    if (!isObjectKey(row.object_key) || Date.parse(row.put_expires_at) > Date.now()) return false;
    try {
      await r2().send(new DeleteObjectCommand({ Bucket: BUCKET, Key: row.object_key }));
      const { error } = await admin.from("resource_objects").delete().eq("object_key", row.object_key).eq(
        "state",
        "deleting",
      );
      return !error;
    } catch {
      // Preserve the tombstone for a subsequent cleanup run.
      return false;
    }
  }));
  const removed = outcomes.filter(Boolean).length;
  return { removed, pending: rows.length - removed };
}

async function verifyUploaded(
  admin: Admin,
  actor: string,
  id: string,
  key: unknown,
  slot: "file" | "thumbnail",
  kind?: string,
) {
  requireValue(isObjectKey(key), "Mã tệp tải lên không hợp lệ.");
  const { data: ticket, error } = await admin.from("resource_objects").select("mime_type,file_size,resource_type")
    .eq("object_key", key).eq("uploader", actor).eq("resource_id", id).eq("slot", slot)
    .eq("state", "pending").gt("expires_at", new Date().toISOString()).maybeSingle();
  dbError(error);
  requireValue(
    ticket && (slot === "thumbnail" ? ticket.resource_type === "image" : ticket.resource_type === kind),
    "Không tìm thấy lượt tải hợp lệ của bạn.",
    409,
  );
  try {
    const info = await r2().send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }));
    requireValue(
      info.ContentLength === Number(ticket.file_size) && info.ContentType === ticket.mime_type,
      "Kích thước hoặc MIME trên R2 không khớp lượt tải.",
    );
    const limit = ticket.mime_type === "model/vnd.usdz+zip" ? 1024 : 16;
    const first = await r2().send(
      new GetObjectCommand({ Bucket: BUCKET, Key: key, Range: `bytes=0-${limit - 1}` }),
    );
    requireValue(
      first.ContentLength != null && first.ContentLength <= limit,
      "R2 chưa xác nhận được định dạng tệp.",
      502,
    );
    requireValue(
      validateMagic(ticket.mime_type, await first.Body?.transformToByteArray()),
      "Nội dung tệp không khớp định dạng đã chọn.",
    );
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(409, "Chưa xác minh được tệp trên R2. Thử tải lại.");
  }
}

async function signUpload(admin: Admin, actor: string, id: string, body: Body) {
  const slot = body.slot ?? "file";
  requireValue(slot === "file" || slot === "thumbnail", "Vị trí tệp không hợp lệ.");
  let file: Upload;
  try {
    file = allowedUpload(body.file, slot);
  } catch (error) {
    throw new HttpError(422, (error as Error).message);
  }
  const date = new Date();
  const key = `resources/${file.type}/${date.toISOString().slice(0, 7)}/${crypto.randomUUID()}.${file.ext}`;
  const publicUrl = href(id, slot);
  const signer = await scopedSigner(key, "PutObject");
  const uploadUrl = await getSignedUrl(
    signer,
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      ContentType: file.mime,
      ContentLength: file.size,
      IfNoneMatch: "*",
    }),
    {
      expiresIn: uploadLifetime,
      signingDate: new Date(),
      signableHeaders: new Set(["content-type", "content-length", "if-none-match"]),
    },
  );
  requireValue(
    ["content-type", "content-length", "if-none-match"].every((header) =>
      new URL(uploadUrl).searchParams.get("X-Amz-SignedHeaders")?.split(";").includes(header)
    ),
    "R2 chưa ký đủ điều kiện tải tệp.",
    503,
  );
  await change(admin, actor, "reserve", {
    id,
    revision: revision(body.revision),
    objectKey: key,
    slot,
    resourceType: file.type,
    mimeType: file.mime,
    size: file.size,
  });
  return { uploadUrl, publicUrl, objectKey: key, contentType: file.mime };
}

export async function handle(request: Request) {
  const origin = request.headers.get("Origin");
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    Vary: "Origin",
  });
  if (origin && origins.has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "authorization, apikey, content-type, x-client-info");
  }
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });

  try {
    requireValue(!origin || origins.has(origin), "Nguồn truy cập không được phép.", 403);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    requireValue(["GET", "POST"].includes(request.method), "Phương thức không hỗ trợ.", 405);
    const token = request.headers.get("Authorization")?.match(/^Bearer ([^\s,]+)$/i)?.[1];
    requireValue(token, "Vui lòng đăng nhập Supabase.", 401);
    const admin = client();
    let body: Body;
    if (request.method === "GET") {
      const params = new URL(request.url).searchParams;
      body = { action: "read-resource", id: params.get("resource"), slot: params.get("slot") };
    } else {
      requireValue(Number(request.headers.get("content-length") || 0) <= 16384, "Yêu cầu quá lớn.", 413);
      const raw = await request.text();
      requireValue(raw.length <= 16384, "Yêu cầu quá lớn.", 413);
      const payload = await Promise.resolve().then(() => JSON.parse(raw)).catch(() => null);
      requireValue(
        payload && typeof payload === "object" && !Array.isArray(payload),
        "Dữ liệu gửi không hợp lệ.",
        400,
      );
      body = payload;
    }

    if (body.action === "cleanup" && token === SERVICE_KEY) return json(await cleanup(admin, null));

    const caller = createClient(SUPABASE_URL, ANON_KEY, {
      ...noSession,
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: { user }, error: authError } = await caller.auth.getUser(token);
    requireValue(user && !authError, "Phiên Supabase không hợp lệ hoặc đã hết hạn.", 401);
    if (body.action === "read-resource") {
      requireValue(isUuid(body.id), "Mã tài nguyên không hợp lệ.");
      const { data: resource, error } = await caller.from("resources")
        .select("storage_provider,object_key,thumbnail_object_key,file_url,thumbnail_url").eq("id", body.id)
        .maybeSingle();
      dbError(error);
      requireValue(resource, "Tài nguyên không tồn tại hoặc bạn không có quyền xem.", 404);
      const thumbnail = body.slot === "thumbnail";
      const key = thumbnail ? resource.thumbnail_object_key : resource.object_key;
      let url = thumbnail ? resource.thumbnail_url : resource.file_url;
      if (key) {
        requireValue(isObjectKey(key), "Địa chỉ kho tệp không hợp lệ.", 502);
        const signer = await scopedSigner(key, "GetObject");
        url = await getSignedUrl(
          signer,
          new GetObjectCommand({
            Bucket: BUCKET,
            Key: key,
            ResponseContentDisposition: "attachment",
          }),
          { expiresIn: uploadLifetime },
        );
      }
      requireValue(url, "Tài nguyên chưa có tệp.", 404);
      // Local asset paths are relative to the AnatomAR site; resolve them in the browser.
      return json({ url });
    }

    const { data: profile, error: profileError } = await admin.from("profiles").select("role,is_active")
      .eq("auth_user_id", user.id).maybeSingle();
    dbError(profileError);
    requireValue(
      profile?.is_active && ["teacher", "admin"].includes(profile.role),
      "Chỉ giảng viên và quản trị viên được quản lý tài nguyên.",
      403,
    );
    if (body.action === "session") return json({ role: profile.role, userId: user.id });
    if (body.action === "cleanup") return json(await cleanup(admin, user.id));
    if (body.action === "delete-object") {
      requireValue(isObjectKey(body.objectKey), "Mã tệp không hợp lệ.");
      const result = await change(admin, user.id, "discard", { objectKey: body.objectKey });
      return json({ ...result, cleanup: await cleanup(admin, user.id, result.keys || []) });
    }

    requireValue(isUuid(body.id), "Mã tài nguyên không hợp lệ.");
    const id = body.id;
    if (body.action === "presign-upload") return json(await signUpload(admin, user.id, id, body));
    if (body.action === "delete-resource") {
      const result = await change(admin, user.id, "delete", { id, revision: revision(body.revision) });
      return json({ deleted: result.deleted, cleanup: await cleanup(admin, user.id, result.keys) });
    }
    requireValue(body.action === "save-resource", "Thao tác không hỗ trợ.", 400);
    const title = description(body.title, 140, "Tên tài nguyên");
    requireValue(title.length > 0, "Nhập tên tài nguyên.");
    const kind = body.resourceType;
    requireValue(
      typeof kind === "string" && ["glb", "usdz", "pdf", "image", "video"].includes(kind),
      "Loại tài nguyên không hợp lệ.",
    );
    requireValue(
      typeof body.status === "string" && ["draft", "published", "archived"].includes(body.status),
      "Trạng thái tài nguyên không hợp lệ.",
    );
    if (body.objectKey != null) await verifyUploaded(admin, user.id, id, body.objectKey, "file", kind);
    if (body.thumbnailKey != null) await verifyUploaded(admin, user.id, id, body.thumbnailKey, "thumbnail");
    const result = await change(admin, user.id, "save", {
      id,
      revision: revision(body.revision),
      title,
      description: description(body.description ?? "", 2000, "Mô tả"),
      sourceUrl: sourceLink(body.sourceUrl),
      author: description(body.author ?? "", 150, "Tác giả"),
      license: description(body.license ?? "", 150, "Giấy phép"),
      organId: relation(body.organId),
      systemId: relation(body.systemId),
      resourceType: kind,
      status: body.status,
      objectKey: body.objectKey,
      thumbnailKey: body.thumbnailKey,
      removeThumbnail: body.removeThumbnail === true,
      fileUrl: body.objectKey != null ? href(id) : null,
      thumbnailUrl: body.thumbnailKey != null ? href(id, "thumbnail") : null,
    });
    return json({ resource: result.resource, cleanup: await cleanup(admin, user.id, result.keys) });
  } catch (error) {
    return error instanceof HttpError
      ? json({ message: error.message }, error.status)
      : json({ message: "Chưa xác nhận được thao tác tài nguyên. Tải lại danh sách trước khi thử lại." }, 502);
  }
}
