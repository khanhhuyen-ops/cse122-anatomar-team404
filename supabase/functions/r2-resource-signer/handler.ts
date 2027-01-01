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
import { createHash, timingSafeEqual } from "node:crypto";
import { allowedUpload, isObjectKey, isUuid, type Upload, validateMagic } from "./validation.ts";
import curatedMedia from "./curated-media.json" with { type: "json" };

const env = Deno.env;
const SUPABASE_URL = env.get("SUPABASE_URL") ?? "";
const ANON_KEY = env.get("SUPABASE_PUBLISHABLE_KEY") || env.get("SUPABASE_ANON_KEY") || "";
const SERVICE_KEY = env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const CLEANUP_TOKEN = env.get("R2_CLEANUP_TOKEN");
const CURATED_PUBLISH_TOKEN = env.get("R2_CURATED_PUBLISH_TOKEN");
const BUCKET = env.get("R2_BUCKET_NAME") ?? "";
const PUBLIC_BASE = env.get("R2_PUBLIC_BASE_URL") || SUPABASE_URL + "/functions/v1/r2-resource-signer";
const origins = new Set(
  (env.get("R2_ALLOWED_ORIGINS") ??
    "https://vtkh.cloud,http://localhost:8000,http://127.0.0.1:8000").split(",").map((s) => s.trim()),
);
origins.add("https://anatomar-cloud-demo.onrender.com");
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

function r2() {
  if (storage) return storage;
  const { account, accessKeyId, secretAccessKey } = storageConfig();
  storage = new S3Client({
    region: "auto",
    endpoint: `https://${account}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
    requestHandler: new FetchHttpHandler({ requestTimeout: 6000 }),
    maxAttempts: 1,
    defaultUserAgentProvider: () => Promise.resolve([["app", "AnatomAR"]]),
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return storage;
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
  const uploadUrl = await getSignedUrl(
    r2(),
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

async function signAtlasVariant(variant: string) {
  requireValue(variant === "male" || variant === "female", "Mẫu Atlas không hợp lệ.");
  const admin = client();
  const mapping = await admin.from("atlas_models").select("resource_id,revision").eq("variant", variant).maybeSingle();
  dbError(mapping.error);
  requireValue(mapping.data, "Chưa công bố mẫu Atlas này.", 404);
  const { data: resource, error } = await admin.from("resources").select("object_key")
    .eq("id", mapping.data.resource_id).eq("revision", mapping.data.revision).eq("storage_provider", "r2")
    .eq("resource_type", "glb").eq("status", "published").maybeSingle();
  dbError(error);
  requireValue(resource && isObjectKey(resource.object_key), "Chưa công bố mẫu Atlas này.", 404);
  return {
    url: await getSignedUrl(r2(), new GetObjectCommand({ Bucket: BUCKET, Key: resource.object_key }),
      { expiresIn: uploadLifetime }),
  };
}

async function publicSample(id: string) {
  const asset = curatedMedia.find((entry) => entry.id === id);
  requireValue(asset, "Mẫu chưa được công bố.", 404);
  const admin = client();
  if (asset.id === "asset.cloud.thorax") {
    const { row, key } = await curatedAsset(admin, id);
    requireValue(row.r2_key === key && row.r2_sha256 === asset.sha256, "Tệp R2 chưa được công bố.", 404);
    return await getSignedUrl(r2(), new GetObjectCommand({ Bucket: BUCKET, Key: key }),
      { expiresIn: uploadLifetime });
  }
  const [catalog, result] = await Promise.all([
    admin.from("organ_models").select("id").eq("id", id).eq("status", "ready")
      .eq("public_use_allowed", true).eq("license", asset.license).maybeSingle(),
    admin.from("resources").select("object_key").eq("legacy_model_id", id).eq("storage_provider", "r2")
      .eq("status", "published").eq("revision", 2).eq("file_size", asset.size)
      .eq("mime_type", asset.mime).eq("license", asset.license).maybeSingle(),
  ]);
  dbError(catalog.error);
  dbError(result.error);
  requireValue(catalog.data && result.data && isObjectKey(result.data.object_key), "Mẫu chưa được công bố.", 404);
  return await getSignedUrl(r2(), new GetObjectCommand({ Bucket: BUCKET, Key: result.data.object_key }),
    { expiresIn: uploadLifetime });
}

async function curatedAsset(admin: Admin, id: unknown) {
  const asset = curatedMedia.find((entry) => entry.id === id);
  requireValue(asset, "Tài nguyên chưa có trong danh sách phát hành.", 404);
  const { data: row, error } = await admin.from("organ_models")
    .select("r2_key,r2_sha256")
    .eq("id", asset.id).eq("path", asset.path).eq("license", asset.license)
    .eq("status", "ready").eq("public_use_allowed", true).maybeSingle();
  dbError(error);
  requireValue(row, "Tài nguyên chưa được phép phát hành.", 404);
  const extension = asset.path.split(".").at(-1);
  return { asset, row, key: `resources/curated/${asset.sha256}.${extension}` };
}

async function curatedTicket(admin: Admin, id: unknown) {
  const { asset, row, key } = await curatedAsset(admin, id);
  requireValue(!row.r2_key || row.r2_key === key, "Tài nguyên đã có phiên bản R2 khác.", 409);
  if (row.r2_key === key && row.r2_sha256 === asset.sha256) return { published: true, key };
  const uploadUrl = await getSignedUrl(r2(), new PutObjectCommand({
    Bucket: BUCKET, Key: key, ContentType: asset.mime, ContentLength: asset.size, IfNoneMatch: "*",
  }), { expiresIn: uploadLifetime, signableHeaders: new Set(["content-type", "content-length", "if-none-match"]) });
  const signed = new URL(uploadUrl).searchParams.get("X-Amz-SignedHeaders")?.split(";") ?? [];
  requireValue(["content-type", "content-length", "if-none-match"].every((header) => signed.includes(header)),
    "R2 chưa ký đủ điều kiện tải tệp.", 503);
  return { uploadUrl, key, mime: asset.mime };
}

async function finishCuratedAsset(admin: Admin, id: unknown) {
  const { asset, row, key } = await curatedAsset(admin, id);
  requireValue(!row.r2_key || row.r2_key === key, "Tài nguyên đã có phiên bản R2 khác.", 409);
  const object = await r2().send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
  requireValue(object.Body && object.ContentType?.split(";")[0] === asset.mime,
    "Tệp R2 không khớp định dạng.", 422);
  // R2 can omit Content-Length for compressed responses. Verify the actual byte count and digest below.
  const reader = object.Body.transformToWebStream().getReader();
  const hash = createHash("sha256");
  let size = 0;
  try {
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      size += chunk.value.byteLength;
      requireValue(size <= asset.size, "Tệp R2 lớn hơn dung lượng đã duyệt.", 422);
      hash.update(chunk.value);
    }
  } finally {
    await reader.cancel();
    reader.releaseLock();
  }
  requireValue(size === asset.size && hash.digest("hex") === asset.sha256, "SHA-256 tệp R2 không khớp.", 422);
  const { data, error } = await admin.from("organ_models").update({ r2_key: key, r2_sha256: asset.sha256 })
    .eq("id", asset.id).eq("path", asset.path).eq("license", asset.license)
    .eq("status", "ready").eq("public_use_allowed", true).or(`r2_key.is.null,r2_key.eq.${key}`)
    .select("id").maybeSingle();
  dbError(error);
  requireValue(data, "Quyền xuất bản tài nguyên đã thay đổi.", 409);
  return { published: true, key, sha256: asset.sha256 };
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
    const params = new URL(request.url).searchParams;
    if (request.method === "GET" && params.has("atlas")) {
      return json(await signAtlasVariant(params.get("atlas") ?? ""));
    }
    if (request.method === "GET" && params.has("publicSample")) {
      const url = await publicSample(params.get("publicSample") ?? "");
      if (params.get("download") === "1") {
        headers.set("Location", url);
        return new Response(null, { status: 302, headers });
      }
      return json({ url });
    }
    if (request.method === "GET" && params.has("media")) {
      const { asset, row, key } = await curatedAsset(client(), params.get("media"));
      requireValue(row.r2_key === key && row.r2_sha256 === asset.sha256, "Tệp R2 chưa được công bố.", 404);
      return json({ url: await getSignedUrl(r2(), new GetObjectCommand({ Bucket: BUCKET, Key: key }),
        { expiresIn: uploadLifetime }), sha256: asset.sha256 });
    }
    const token = request.headers.get("Authorization")?.match(/^Bearer ([^\s,]+)$/i)?.[1];
    requireValue(token, "Vui lòng đăng nhập Supabase.", 401);
    const admin = client();
    let body: Body;
    if (request.method === "GET") {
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
    if (body.action === "curated-ticket" || body.action === "curated-verify") {
      const publishToken = request.headers.get("X-R2-Curated-Publish-Token");
      const releaseAuthorized = !origin && CURATED_PUBLISH_TOKEN && publishToken &&
        timingSafeEqual(createHash("sha256").update(CURATED_PUBLISH_TOKEN).digest(),
          createHash("sha256").update(publishToken).digest());
      requireValue(SERVICE_KEY && token === SERVICE_KEY || releaseAuthorized,
        "Chỉ tiến trình phát hành được đồng bộ tệp đã duyệt.", 403);
      return json(await (body.action === "curated-ticket" ? curatedTicket(admin, body.id) : finishCuratedAsset(admin, body.id)));
    }

    if (body.action === "cleanup" && (token === SERVICE_KEY || (CLEANUP_TOKEN && token === CLEANUP_TOKEN))) {
      return json(await cleanup(admin, null));
    }

    const caller = createClient(SUPABASE_URL, ANON_KEY, {
      ...noSession,
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: { user }, error: authError } = await caller.auth.getUser(token);
    requireValue(user && !authError, "Phiên Supabase không hợp lệ hoặc đã hết hạn.", 401);
    if (body.action === "read-heart-part") {
      const active = await admin.from("profiles").select("role,is_active").eq("auth_user_id", user.id).maybeSingle();
      dbError(active.error);
      requireValue(active.data?.is_active, "Tài khoản chưa được cấp quyền xem.", 403);
      const key = "internal organs/models/heart/aortic_valve.glb";
      const file = await r2().send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }));
      requireValue(file.ContentLength === 299888 && file.ContentType === "model/gltf-binary", "Tệp van chưa được xác minh.", 404);
      return json({ url: await getSignedUrl(r2(), new GetObjectCommand({ Bucket: BUCKET, Key: key }),
        { expiresIn: uploadLifetime }) });
    }
    if (body.action === "read-model-bundle") {
      requireValue(isUuid(body.id) && typeof body.versionId === "string" && typeof body.bundleId === "string",
        "Mã bộ mô hình không hợp lệ.");
      const { data: allowed, error: permissionError } = await caller.rpc("cloud_can_read_model_bundle_file", {
        p_version: body.versionId, p_bundle: body.bundleId, p_file: body.id,
        p_assignment: body.assignmentId || null, p_item: body.itemId || null,
      });
      dbError(permissionError);
      requireValue(allowed === true, "Bộ mô hình hiện không khả dụng.", 404);
      const { data: file, error: fileError } = await admin.from("resources").select("object_key")
        .eq("id", body.id).eq("resource_type", "glb").eq("storage_provider", "r2").neq("status", "archived").maybeSingle();
      dbError(fileError);
      requireValue(isObjectKey(file?.object_key), "Tệp bộ phận chưa khả dụng.", 404);
      return json({ url: await getSignedUrl(r2(), new GetObjectCommand({ Bucket: BUCKET, Key: file.object_key }),
        { expiresIn: uploadLifetime }) });
    }
    if (body.action === "read-resource") {
      requireValue(isUuid(body.id), "Mã tài nguyên không hợp lệ.");
      const { data: resource, error } = await caller.from("resources")
        .select("resource_type,storage_provider,object_key,thumbnail_object_key,file_url,thumbnail_url").eq("id", body.id)
        .maybeSingle();
      dbError(error);
      requireValue(resource, "Tài nguyên không tồn tại hoặc bạn không có quyền xem.", 404);
      const thumbnail = body.slot === "thumbnail";
      const key = thumbnail ? resource.thumbnail_object_key : resource.object_key;
      let url = thumbnail ? resource.thumbnail_url : resource.file_url;
      if (key) {
        requireValue(isObjectKey(key), "Địa chỉ kho tệp không hợp lệ.", 502);
        const inlinePdf = body.inline === true && !thumbnail && resource.resource_type === "pdf";
        if (inlinePdf && body.id === "0e26a8c9-51f0-4656-af33-2aea59d05032") {
          const book = await r2().send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }));
          requireValue(book.ContentLength === 61631537 && book.ContentType === "application/pdf",
            "Bản PDF trong kho chưa khớp giáo trình.", 404);
        }
        url = await getSignedUrl(
          r2(),
          new GetObjectCommand({
            Bucket: BUCKET,
            Key: key,
            ResponseContentDisposition: inlinePdf ? "inline" : "attachment",
          }),
          { expiresIn: inlinePdf ? 1800 : uploadLifetime },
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
