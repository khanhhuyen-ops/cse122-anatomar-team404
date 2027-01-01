import { createClient } from "npm:@supabase/supabase-js@2.95.3";

const url = Deno.env.get("SUPABASE_URL") ?? "";
const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const origins = new Set(["https://vtkh.cloud", "https://anatomar-cloud-demo.onrender.com", "http://127.0.0.1:8000", "http://localhost:8000"]);

Deno.serve(async (request) => {
  const origin = request.headers.get("Origin");
  const headers = new Headers({ "Content-Type": "application/json", "Cache-Control": "no-store", Vary: "Origin" });
  const respond = (status: number, message: string) => Response.json({ message }, { status, headers });
  if (origin) {
    if (!origins.has(origin)) return respond(403, "Nguồn truy cập không được phép.");
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "authorization, apikey, content-type");
  }
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return respond(405, "Phương thức không hỗ trợ.");

  try {
    const token = request.headers.get("Authorization")?.match(/^Bearer ([^\s,]+)$/i)?.[1];
    if (!token) return respond(401, "Vui lòng đăng nhập Supabase.");
    const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: { user }, error } = await admin.auth.getUser(token);
    if (error || !user) return respond(401, "Phiên Supabase không hợp lệ.");
    const { data: profile, error: profileError } = await admin.from("profiles").select("role,is_active")
      .eq("auth_user_id", user.id).maybeSingle();
    if (profileError) return respond(503, "Chưa kiểm tra được quyền tài khoản.");
    if (!profile?.is_active || profile.role !== "admin") return respond(403, "Chỉ quản trị viên được thêm tài khoản.");

    const raw = await request.text();
    if (raw.length > 4096) return respond(413, "Yêu cầu quá lớn.");
    const body = JSON.parse(raw) as { name?: unknown; email?: unknown; password?: unknown; role?: unknown } | null;
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body?.password === "string" ? body.password : "";
    const role = body?.role === undefined ? "student" : body.role;
    if (role !== "student" && role !== "teacher") return respond(422, "Chọn vai trò sinh viên hoặc giảng viên.");
    if (name.length < 2 || name.length > 100 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      || password.length < 12 || new TextEncoder().encode(password).length > 72) {
      return respond(422, "Kiểm tra họ tên, email và mật khẩu từ 12 ký tự đến 72 byte.");
    }
    const existing = await admin.from("profiles").select("id").eq("email", email).maybeSingle();
    if (existing.error) return respond(503, "Chưa kiểm tra được email.");
    if (existing.data) return respond(409, "Email đã có tài khoản hoặc hồ sơ mẫu.");
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email, password, email_confirm: true, user_metadata: { name },
      ...(role === "teacher" ? { app_metadata: { anatomar_initial_role: "teacher" } } : {}),
    });
    if (createError?.code === "email_exists" || createError?.code === "user_already_exists") {
      return respond(409, "Email đã có tài khoản.");
    }
    if (createError) return respond(422, "Supabase chưa tạo được tài khoản. Kiểm tra email và mật khẩu.");
    if (!created.user) return respond(502, "Chưa xác nhận được tài khoản.");
    const link = await admin.from("profiles").select("role").eq("auth_user_id", created.user.id).maybeSingle();
    if (link.error || link.data?.role !== role) {
      const removed = await admin.auth.admin.deleteUser(created.user.id);
      if (!removed.error) {
        await admin.from("profiles").delete().eq("id", "auth." + created.user.id).is("auth_user_id", null);
      }
      return respond(502, "Chưa liên kết được hồ sơ tài khoản.");
    }
    return respond(201, role === "teacher" ? "Đã tạo tài khoản giảng viên." : "Đã tạo tài khoản sinh viên.");
  } catch (error) {
    return error instanceof SyntaxError ? respond(400, "Dữ liệu gửi không hợp lệ.")
      : respond(502, "Chưa xác nhận được thao tác. Hãy tải lại danh sách tài khoản.");
  }
});
