"""Chromium coverage with local static files and Supabase/R2 HTTP fixtures."""

import json
import os
import re
from datetime import datetime
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
BASE = os.getenv("ANATOMAR_QA_URL", "http://127.0.0.1:8769")
API = "https://quiz-fixture.example.test"
R2 = "https://fixture.r2.cloudflarestorage.com"
WEBGL = os.getenv("ANATOMAR_QA_WEBGL") == "1"
QUIZ = "quiz.cloud.seed.circulatory"
TITLE = "Luyện tập Cloud · Tim và lồng ngực"
SOURCE = json.loads((ROOT / "db.json").read_text(encoding="utf-8"))
VERSION = next(v for v in SOURCE["contentVersions"] if v["id"] == "quiz.heart-3d.v1")
HEART = next(v for v in SOURCE["contentVersions"] if v["id"] == "quiz.heart.v1")
SVG_QUESTION = {
    "id": QUIZ + ".svg", "kind": "svg", "promptVi": "Cơ quan nào nằm giữa hai phổi?",
    "options": [{"id": "A", "label": "Dạ dày", "regionId": "organ.stomach"},
                {"id": "B", "label": "Tim", "regionId": "organ.heart"}],
}


def mobile(page):
    width = page.evaluate("({ viewport: innerWidth, scroll: document.documentElement.scrollWidth })")
    assert width["viewport"] == 360 and width["scroll"] <= 361, width


def open_page(page, path):
    response = page.goto(path, wait_until="domcontentloaded")
    assert response and response.ok, path


class CloudFixture:
    def __init__(self, context):
        self.mine = []
        self.results = {}
        self.revision = 0
        self.calls = []
        self.offline = False
        context.add_init_script(
            "window.__ANATOMAR_CONFIG__ = {supabaseUrl:"
            + json.dumps(API) + ",supabasePublishableKey:'sb_publishable_quiz_test_fixture'};"
        )
        context.route(API + "/**", self.handle)
        context.route(R2 + "/thorax.svg", lambda route: route.fulfill(
            path=ROOT / "assets/organ-svg/thorax.svg", content_type="image/svg+xml"
        ))
        context.route(re.compile(r"https://[a-z0-9]+\.supabase\.co/.*"), self.wrong_destination)

    @staticmethod
    def wrong_destination(route):
        raise AssertionError("Browser tried to reach the hosted Supabase project during local QA.")

    def handle(self, route):
        request = route.request
        path = urlsplit(request.url).path
        origin = {
            "Access-Control-Allow-Origin": BASE, "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
            "Access-Control-Allow-Headers": "apikey, authorization, content-type, prefer",
        }

        def respond(data=None, status=200):
            if status == 204:
                route.fulfill(status=status, headers=origin)
            else:
                route.fulfill(status=status, headers=origin, json=data)

        if request.method == "OPTIONS":
            return respond(status=204)
        self.calls.append(path)
        body = request.post_data_json if request.method == "POST" else None
        if path == "/auth/v1/token":
            assert body["password"] == "fixture-password-only"
            role = body["email"].split("@")[0].split(".")[-1]
            assert role in ("student", "teacher")
            return respond({"access_token": role + "-fixture", "user": {"id": role}})
        if path == "/auth/v1/logout":
            return respond(status=204)
        role = request.headers.get("authorization", "").removeprefix("Bearer ").removesuffix("-fixture")
        if path == "/rest/v1/body_systems":
            return respond([{"id": v["id"], "name_vi": v["nameVi"], "summary": v["summary"],
                             "display_order": v["order"]} for v in SOURCE["bodySystems"]])
        if path == "/rest/v1/organs":
            return respond([{"id": v["id"], "name_vi": v["nameVi"], "name_en": v.get("nameEn"),
                             "system_id": v.get("systemId"), "system_ids": v.get("systemIds"),
                             "description_vi": v["descriptionVi"]} for v in SOURCE["organs"]])
        if path == "/rest/v1/public_settings":
            return respond([{"featured_system_ids": ["circulatory"]}])
        if path == "/functions/v1/r2-resource-signer":
            assert "media=asset.cloud.thorax" in request.url
            return respond({"url": R2 + "/thorax.svg"})
        if path == "/rest/v1/rpc/cloud_classroom_state":
            assert role == "teacher"
            return respond({"profile": {"id": "teacher", "name": "Giảng viên Cloud", "role": "teacher"}})
        if path == "/rest/v1/rpc/cloud_quiz_bank":
            if self.offline:
                return respond({"message": "Fixture unavailable"}, 503)
            return respond({
                "role": role if role in ("teacher", "student") else None, "mine": self.mine if role == "teacher" else [],
                "available": [{"id": "quiz.heart-3d", "title": "Định vị tim 3D", "count": 5}] +
                ([{"id": QUIZ, "title": TITLE, "count": 1}] if role == "student" else []),
                "classes": [], "history": list(self.results.values()) if role == "student" else [],
            })
        if path == "/rest/v1/rpc/cloud_start_study_quiz":
            assert role == "student"
            if body["p_quiz"] == QUIZ:
                return respond({"id": "attempt.svg", "title": TITLE, "systemId": "circulatory", "questions": [SVG_QUESTION]})
            first = {k: v for k, v in VERSION["questions"][0].items() if k not in
                     ("correctOptionId", "explanationVi", "structureId")}
            return respond({"id": "attempt.3d", "title": "Định vị tim 3D", "systemId": "circulatory", "questions": [first]})
        if path == "/rest/v1/rpc/cloud_submit_study_quiz":
            assert role == "student" and body == {"p_attempt": "attempt.svg", "p_answers": {SVG_QUESTION["id"]: "B"}}
            result = {"id": "attempt.svg", "title": TITLE, "score": 100, "total": 1, "correct": 1, "systemId": "circulatory",
                      "details": [{"question": SVG_QUESTION, "selected": "B", "correct": "B",
                                   "explanation": "Tim nằm giữa hai phổi."}]}
            self.results[result["id"]] = result
            return respond(result)
        if path == "/rest/v1/rpc/cloud_study_quiz_result":
            assert role == "student"
            return respond(self.results[body["p_attempt"]])
        if path == "/rest/v1/rpc/cloud_save_quiz_bank":
            assert role == "teacher" and body["p_questions"][0]["correctOptionId"] == "A"
            if body["p_quiz"]:
                assert body["p_version"] == self.mine[0]["version"]
            self.revision += 1
            self.mine = [{"id": "bank.new", "version": "v" + str(self.revision), "title": body["p_title"],
                          "systemId": body["p_system"], "questions": body["p_questions"], "state": "draft"}]
            return respond("bank.new")
        if path == "/rest/v1/rpc/cloud_archive_quiz_bank":
            assert role == "teacher" and body == {"p_quiz": "bank.new", "p_version": self.mine[0]["version"]}
            self.mine = []
            return respond(status=204)
        raise AssertionError("Unexpected fixture route " + path)


def auth(page, role):
    page.get_by_label("Email", exact=True).fill(f"cloud.{role}@anatomar.test")
    page.get_by_label("Mật khẩu", exact=True).fill("fixture-password-only")
    page.get_by_role("button", name="Đăng nhập", exact=True).click()


def local_demo(page, fixture):
    open_page(page, "/")
    expect(page.locator("[data-home-systems]").get_by_role("heading").first).to_be_visible()
    expect(page.locator("[data-data-mode-badge]")).to_have_text("Dữ liệu mẫu cục bộ")
    expect(page.get_by_role("link", name="Bản Cloud")).to_have_attribute("href", re.compile(r"source=cloud"))
    mobile(page)
    open_page(page, "/pages/login.html")
    page.locator("[data-demo-fill=student]").click()
    page.get_by_role("button", name="Đăng nhập", exact=True).click()
    page.locator("[data-login-continue]").click()
    open_page(page, "/pages/student-memory-quiz.html?quiz=quiz.heart&system=circulatory")
    page.locator("[data-start]").click()
    page.get_by_role("radio").first.check()
    expect(page.get_by_role("progressbar")).to_have_attribute("value", "1")
    page.reload(wait_until="domcontentloaded")
    expect(page.get_by_role("radio").first).to_be_checked()
    assert fixture.calls == []
    mobile(page)
    page.locator("[data-source-switch]").click()
    expect(page).to_have_url(re.compile(r"source=cloud"))
    expect(page.get_by_role("heading", name="Đăng nhập trắc nghiệm Cloud")).to_be_visible()


def cloud_student_svg(page, _fixture):
    open_page(page, "/pages/student-memory-quiz.html?source=cloud")
    expect(page.get_by_role("heading", name="Quiz công khai")).to_be_visible()
    auth(page, "student")
    page.get_by_role("article").filter(has_text=TITLE).get_by_role("button", name="Bắt đầu").click()
    expect(page.locator("[data-choice='B']")).to_be_visible()
    page.locator("[data-choice='B']").click()
    expect(page.get_by_role("radio", name="Tim", exact=True)).to_be_checked()
    mobile(page)
    page.get_by_role("button", name="Nộp trắc nghiệm").click()
    expect(page).to_have_url(re.compile(r"student-quiz-result\.html\?source=cloud&attempt=attempt.svg"))
    expect(page.get_by_text("1/1 câu đúng · 100%")).to_be_visible()
    page.get_by_text("Xem vị trí đáp án", exact=True).click()
    expect(page.locator("[data-choice='B']")).to_have_attribute("aria-current", "true")
    mobile(page)


def cloud_student_model(page, _fixture):
    open_page(page, "/pages/student-memory-quiz.html?source=cloud")
    auth(page, "student")
    page.get_by_role("article").filter(has_text="Định vị tim 3D").get_by_role("button", name="Bắt đầu").click()
    expect(page.get_by_role("radio")).to_have_count(4)
    page.get_by_role("radio").nth(1).check()
    expect(page.get_by_role("button", name="Nộp trắc nghiệm")).to_be_enabled()
    if WEBGL:
        expect(page.locator("[data-cloud-quiz-viewer] canvas")).to_be_visible(timeout=30000)
        expect(page.locator("[data-cloud-quiz-viewer]")).to_have_attribute("aria-busy", "false", timeout=30000)
        expect(page.locator("[data-cloud-quiz-viewer] [data-organ-part]")).to_have_value("aorta")
    else:
        expect(page.get_by_text("Không mở được mô hình 3D.", exact=False)).to_be_visible(timeout=25000)
    mobile(page)


def cloud_teacher_crud(page, fixture):
    open_page(page, "/pages/teacher-quiz-builder.html?source=cloud")
    auth(page, "teacher")
    page.get_by_role("button", name="Tạo bộ câu hỏi").click()
    modal = page.get_by_role("dialog")
    modal.get_by_label("Tên bộ câu hỏi").fill("Quiz giảng viên thử nghiệm")
    modal.get_by_label("Nội dung", exact=True).fill(HEART["questions"][0]["promptVi"])
    for ident, text in zip("ABCD", ("Máu", "Khí", "Nước", "Bạch huyết")):
        modal.get_by_label("Lựa chọn " + ident, exact=True).fill(text)
    modal.get_by_label("Giải thích", exact=True).fill("Tim bơm máu qua hệ tuần hoàn.")
    mobile(page)
    modal.get_by_role("button", name="Lưu bộ câu hỏi").click()
    expect(page.get_by_role("heading", name="Quiz giảng viên thử nghiệm")).to_be_visible()
    page.get_by_role("button", name="Sửa", exact=True).click()
    modal.get_by_label("Tên bộ câu hỏi").fill("Quiz đã sửa")
    modal.get_by_role("button", name="Lưu bộ câu hỏi").click()
    expect(page.get_by_role("heading", name="Quiz đã sửa")).to_be_visible()
    assert fixture.revision == 2
    page.get_by_role("button", name="Lưu trữ", exact=True).click()
    modal.get_by_role("button", name="Lưu trữ", exact=True).click()
    expect(page.get_by_text("Chưa có bộ trắc nghiệm.")).to_be_visible()
    mobile(page)


def cloud_diagram(page, _fixture):
    open_page(page, "/pages/student-system-view.html?source=cloud&view=svg&system=circulatory")
    expect(page.locator("[data-cloud-thorax] img")).to_be_visible()
    assert page.locator("[data-cloud-thorax] img").evaluate("img => img.naturalWidth > 0")
    expect(page.locator("[data-cloud-thorax] [role=status]")).to_have_text("Tệp Cloudflare R2")
    expect(page.locator('[data-svg-atlas] svg g[id="cardiovascular"]')).to_be_visible()
    mobile(page)


def cloud_retry(page, fixture):
    fixture.offline = True
    open_page(page, "/pages/student-memory-quiz.html?source=cloud")
    expect(page.get_by_role("heading", name="Chưa tải được trắc nghiệm")).to_be_visible()
    fixture.offline = False
    page.get_by_role("button", name="Thử lại").click()
    expect(page.get_by_role("heading", name="Đăng nhập trắc nghiệm Cloud")).to_be_visible()


def cloud_login(page, _fixture):
    open_page(page, "/pages/login.html?source=cloud&next=teacher-quiz-builder.html")
    expect(page.locator("[data-demo-accounts]")).to_be_hidden()
    auth(page, "teacher")
    expect(page.get_by_role("heading", name="Đăng nhập thành công")).to_be_visible()
    page.locator("[data-login-continue]").click()
    expect(page).to_have_url(re.compile(r"teacher-quiz-builder\.html\?source=cloud"))
    expect(page.get_by_role("heading", name="Soạn trắc nghiệm Cloud")).to_be_visible()
    mobile(page)


def main():
    output = ROOT / "qa-artifacts" / ("cloud-quiz-" + datetime.now().strftime("%Y%m%d-%H%M%S"))
    output.mkdir(parents=True)
    cases = [local_demo, cloud_student_svg, cloud_student_model, cloud_teacher_crud, cloud_diagram, cloud_retry, cloud_login]
    results = []
    with sync_playwright() as playwright:
        args = ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"] if WEBGL else ["--disable-webgl"]
        browser = playwright.chromium.launch(executable_path=os.getenv("ANATOMAR_BROWSER"), args=args)
        for case in cases:
            context = browser.new_context(base_url=BASE, viewport={"width": 360, "height": 900}, ignore_https_errors=True)
            context.set_default_timeout(11000)
            fixture = CloudFixture(context)
            page = context.new_page()
            errors, console = [], []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("console", lambda message: console.append(message.text) if message.type == "error" else None)
            try:
                case(page, fixture)
                assert not errors, errors
                if case is local_demo:
                    assert not [message for message in console if "WebGL" not in message and "favicon" not in message], console
                status, detail = "PASS", ""
            except Exception as error:
                status, detail = "FAIL", str(error)
            print(status, case.__name__, detail[:200], flush=True)
            page.screenshot(path=output / (case.__name__ + ".png"))
            results.append({"case": case.__name__, "status": status, "detail": detail,
                            "pageErrors": errors, "consoleErrors": console})
            context.close()
        browser_version = browser.version
    (output / "report.json").write_text(json.dumps({"browser": browser_version, "width": 360,
        "mode": "local data and HTTP fixtures", "webgl": WEBGL,
        "results": results}, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
    print(output)
    return int(any(result["status"] == "FAIL" for result in results))


if __name__ == "__main__":
    raise SystemExit(main())
