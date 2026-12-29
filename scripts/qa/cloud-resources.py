"""Verify the Cloud resource UI with disposable Auth, API and object-storage fixtures.

Start the static site on 127.0.0.1:8769 and install Playwright in an isolated
environment. Set ANATOMAR_BROWSER when using your installed Chromium/Edge.
"""

import json
import os
from pathlib import Path
import struct

from playwright.sync_api import expect, sync_playwright

API = "https://resource-fixture.example.test"
BUCKET = "https://storage-fixture.example.test"
BASE = "http://127.0.0.1:8769/"
TEACHER_ID = "00000000-0000-4000-8000-000000000001"


def sample_glb():
    blob = struct.pack("<9f", -1, -1, 0, 1, -1, 0, 0, 1, 0)
    model = {
        "asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0}], "meshes": [{"primitives": [{"attributes": {"POSITION": 0}}]}],
        "buffers": [{"byteLength": len(blob)}],
        "bufferViews": [{"buffer": 0, "byteLength": len(blob), "target": 34962}],
        "accessors": [{"bufferView": 0, "componentType": 5126, "count": 3,
                       "type": "VEC3", "min": [-1, -1, 0], "max": [1, 1, 0]}],
    }
    model_bytes = json.dumps(model).encode()
    model_bytes += b" " * (-len(model_bytes) % 4)
    chunks = struct.pack("<I4s", len(model_bytes), b"JSON") + model_bytes
    chunks += struct.pack("<I4s", len(blob), b"BIN\0") + blob
    return struct.pack("<4sII", b"glTF", 2, 12 + len(chunks)) + chunks


def main():
    records, uploaded, events = {}, set(), []
    fail_next_save = False
    memorized = False
    cors = {"Access-Control-Allow-Origin": BASE.rstrip("/"), "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
            "Access-Control-Allow-Headers": "authorization,apikey,content-type,if-none-match"}
    glb = sample_glb()

    def respond(route, data=None, status=200):
        route.fulfill(status=status, headers=cors, json=data)

    def api(route):
        nonlocal fail_next_save, memorized
        request = route.request
        if request.method == "OPTIONS":
            respond(route, status=204)
            return
        path = request.url[len(API):].split("?")[0]
        if path == "/auth/v1/token":
            role = request.post_data_json["email"].split("@")[0]
            respond(route, {"access_token": role, "user": {"id": TEACHER_ID if role == "teacher" else role}})
        elif path == "/auth/v1/logout":
            respond(route)
        else:
            role = request.headers.get("authorization", "").removeprefix("Bearer ")
            staff = role in ("teacher", "admin")
            if path == "/rest/v1/resources":
                respond(route, [row for row in records.values() if staff or row["status"] == "published"])
            elif path == "/rest/v1/rpc/cloud_organ_memory":
                assert not staff and request.post_data_json["p_organ_id"] == "organ.heart"
                active = request.post_data_json["p_active"]
                if active is not None:
                    memorized = active
                respond(route, memorized)
            elif path == "/rest/v1/body_systems":
                respond(route, [{"id": "circulatory", "name_vi": "Hệ tuần hoàn"}])
            elif path == "/rest/v1/organs":
                respond(route, [{"id": "organ.heart", "system_id": "circulatory", "name_vi": "Tim"}])
            else:
                assert path == "/functions/v1/r2-resource-signer", path
                body = request.post_data_json
                action = body["action"]
                events.append(action)
                if action == "read-resource":
                    respond(route, {"url": BUCKET + "/download.glb"})
                elif not staff:
                    respond(route, {"message": "Chỉ giảng viên và quản trị viên được quản lý tài nguyên."}, 403)
                elif action == "session":
                    respond(route, {"role": role, "userId": TEACHER_ID if role == "teacher" else role})
                elif action == "presign-upload":
                    key = f"resources/glb/2026-12/{body['id']}.glb"
                    respond(route, {"uploadUrl": BUCKET + "/" + key, "objectKey": key, "contentType": "model/gltf-binary"})
                elif action == "save-resource":
                    assert body["objectKey"] in uploaded, "DB save occurred before upload"
                    if fail_next_save:
                        fail_next_save = False
                        respond(route, {"message": "Supabase chưa xác nhận thao tác thử."}, 502)
                        return
                    records[body["id"]] = {
                        "id": body["id"], "title": body["title"], "description": body["description"],
                        "resource_type": body["resourceType"], "status": body["status"], "storage_provider": "r2",
                        "object_key": body["objectKey"], "created_by": TEACHER_ID, "revision": 1,
                    }
                    respond(route, {"resource": records[body["id"]], "cleanup": {"pending": 0}})
                elif action == "delete-object":
                    uploaded.discard(body["objectKey"])
                    respond(route, {"cleanup": {"pending": 0}})
                elif action == "delete-resource":
                    uploaded.discard(records.pop(body["id"])["object_key"])
                    respond(route, {"deleted": True, "cleanup": {"pending": 0}})
                else:
                    raise AssertionError(action)

    def bucket(route):
        if route.request.method == "OPTIONS":
            respond(route, status=204)
        elif route.request.method == "PUT":
            assert route.request.headers["if-none-match"] == "*"
            assert route.request.post_data_buffer == glb
            uploaded.add(route.request.url[len(BUCKET) + 1:])
            events.append("R2 PUT")
            route.fulfill(status=200, headers=cors)
        else:
            route.fulfill(status=200, headers=cors, content_type="model/gltf-binary", body=glb)

    def prepare(context):
        context.add_init_script(f"window.__ANATOMAR_CONFIG__ = {{supabaseUrl:{json.dumps(API)},supabasePublishableKey:'sb_publishable_fixture',mode:'local-demo'}};")
        context.route(API + "/**", api)
        context.route(BUCKET + "/**", bucket)

    def sign_in(page, email):
        form = page.locator("main form").first
        form.locator("[name=email]").fill(email)
        form.locator("[name=password]").fill("fixture-password")
        form.get_by_role("button", name="Đăng nhập", exact=True).click()

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("ANATOMAR_BROWSER"),
                                            args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        teacher = browser.new_context(viewport={"width": 390, "height": 940})
        prepare(teacher)
        page = teacher.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(BASE + "pages/teacher-visual-builder.html?source=cloud&organ=organ.heart")
        sign_in(page, "teacher@example.test")
        page.get_by_role("button", name="Thêm tài nguyên").click()
        dialog = page.get_by_role("dialog")
        dialog.get_by_label("Tên tài nguyên").fill("Mô hình thử nghiệm")
        dialog.get_by_label("Trạng thái").select_option("published")
        file_input = dialog.locator("[name=file]")
        save = dialog.get_by_role("button", name="Lưu tài nguyên")
        file_input.set_input_files({"name": "bad.html", "mimeType": "text/html", "buffer": b"<html>"})
        save.click()
        expect(dialog.get_by_role("alert")).to_have_text("Tệp không đúng định dạng đã chọn.")
        assert "presign-upload" not in events

        file_input.set_input_files({"name": "sample.glb", "mimeType": "model/gltf-binary", "buffer": glb})
        fail_next_save = True
        save.click()
        expect(dialog.get_by_role("alert")).to_have_text("Supabase chưa xác nhận thao tác thử.")
        assert events[-4:] == ["presign-upload", "R2 PUT", "save-resource", "delete-object"]
        assert not records and not uploaded
        expect(page.get_by_text("Đã lưu tài nguyên trên Supabase.")).not_to_be_visible()

        save.click()
        expect(page.get_by_text("Đã lưu tài nguyên trên Supabase.")).to_be_visible()
        transfers = [event for event in events if event != "session"]
        assert transfers[-3:] == ["presign-upload", "R2 PUT", "save-resource"], transfers
        page.reload()
        expect(page.get_by_role("heading", name="Mô hình thử nghiệm")).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth - innerWidth") <= 1
        Path("qa-artifacts/cloud-resources").mkdir(parents=True, exist_ok=True)
        page.screenshot(path="qa-artifacts/cloud-resources/teacher-mobile.png", timeout=10000)

        student = browser.new_context()
        prepare(student)
        other = student.new_page()
        other.goto(BASE + "pages/teacher-visual-builder.html?source=cloud")
        sign_in(other, "student@example.test")
        expect(other.get_by_role("heading", name="Bạn không có quyền quản lý tài nguyên")).to_be_visible()
        other.goto(BASE + "pages/student-organ-model.html?source=cloud&organ=organ.heart")
        expect(other.get_by_role("heading", name="Mô hình thử nghiệm")).to_be_visible()
        mark = other.locator("[data-cloud-memory]")
        expect(mark).to_have_attribute("aria-pressed", "false")
        mark.click()
        expect(mark).to_have_attribute("aria-pressed", "true")
        other.reload()
        expect(mark).to_have_attribute("aria-pressed", "true")
        mark.click()
        expect(mark).to_have_attribute("aria-pressed", "false")
        other.get_by_role("button", name="Xem tài nguyên").click()
        expect(other.get_by_role("link", name="Mở hoặc tải tệp")).to_have_attribute("href", BUCKET + "/download.glb")
        expect(other.locator("[data-organ-stage] canvas")).to_be_visible(timeout=40000)

        admin = browser.new_context()
        prepare(admin)
        manager = admin.new_page()
        manager.goto(BASE + "pages/admin-model-library.html?source=cloud")
        sign_in(manager, "admin@example.test")
        expect(manager.get_by_role("heading", name="Mô hình thử nghiệm")).to_be_visible()
        manager.get_by_role("button", name="Xóa", exact=True).click()
        manager.get_by_role("dialog").get_by_role("button", name="Xóa", exact=True).click()
        expect(manager.get_by_text("Không có tài nguyên phù hợp.")).to_be_visible()
        page.reload()
        expect(page.get_by_text("Không có tài nguyên phù hợp.")).to_be_visible()
        assert not records and not uploaded
        assert not errors, errors
        browser.close()
    print("PASS Cloud UI fixtures: input guard, failed save cleanup, confirmed upload, separate role sessions, WebGL and delete")


if __name__ == "__main__":
    main()
