"""Test the Cloud classroom in Chromium with authenticated API fixtures.

Serve the project at http://127.0.0.1:8769 before running. ANATOMAR_BROWSER
selects an installed Chromium-based browser.
"""
import datetime
import json
import os

from playwright.sync_api import expect, sync_playwright

BASE = "http://127.0.0.1:8769"
API = "https://classroom-fixture.example.test"
CLASS_NAME = "Giải phẫu tuần hoàn"
QUIZ_TITLE = "Câu hỏi về tim"
CODE = "A12BC345"


def main():
    classes, assignments, questions = [], [], []
    membership = False
    result = None
    cors = {
        "Access-Control-Allow-Origin": BASE,
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "apikey, authorization, content-type",
    }

    def respond(route, data=None, status=200):
        route.fulfill(status=status, headers=cors, json=data)

    def api(route):
        nonlocal membership, result
        req = route.request
        if req.method == "OPTIONS":
            return respond(route, status=204)
        path = req.url[len(API):].split("?")[0]
        body = req.post_data_json
        if path == "/auth/v1/token":
            role = body["email"].split("@")[0]
            user = {"id": role, "user_metadata": {"role": "admin"}}
            return respond(route, {"access_token": role, "user": user})
        if path == "/auth/v1/logout":
            return respond(route)

        role = req.headers.get("authorization", "").removeprefix("Bearer ")
        assert req.method == "POST" and role in ("teacher", "student") and path.startswith("/rest/v1/rpc/")
        teacher = role == "teacher"
        name = path.split("/")[-1]
        if name == "cloud_memory_progress":
            assert not teacher
            respond(route, [{"systemId": "circulatory", "systemName": "Hệ tuần hoàn", "memorized": 1, "total": 4}])
        elif name == "cloud_classroom_state":
            visible_classes = classes if teacher or membership else []
            visible_assignments = assignments if teacher or membership else []
            respond(route, {
                "profile": {"id": role, "name": "Giảng viên" if teacher else "Sinh viên", "role": role},
                "classes": visible_classes,
                "assignments": [row | {
                    "result": None if teacher else result,
                    "results": [result | {"studentName": "Sinh viên"}] if teacher and result else [],
                } for row in visible_assignments],
            })
        elif name == "cloud_create_class":
            assert teacher and body == {"p_name": CLASS_NAME}
            classes.append({"id": "classroom.demo", "name": CLASS_NAME, "joinCode": CODE, "studentCount": 0})
            respond(route, {"id": "classroom.demo"})
        elif name == "cloud_join_class":
            assert not teacher and body == {"p_code": CODE}
            membership = True
            classes[0]["studentCount"] = 1
            respond(route, {"id": "classroom.demo"})
        elif name == "cloud_publish_quiz":
            assert teacher and body["p_class_id"] == "classroom.demo" and body["p_title"] == QUIZ_TITLE
            assert body["p_due_at"].endswith("Z")
            question = body["p_questions"][0]
            assert question["correctIndex"] == 1
            questions.append({"id": "question.1", "prompt": question["prompt"], "options": question["options"]})
            assignments.append({
                "id": "classroom.quiz", "title": QUIZ_TITLE, "classId": "classroom.demo",
                "questionCount": 1, "dueAt": body["p_due_at"], "status": "assigned",
            })
            respond(route, {"id": "classroom.quiz"})
        elif name == "cloud_quiz_for_student":
            assert not teacher and membership and body == {"p_assignment_id": "classroom.quiz"}
            respond(route, {"id": "classroom.quiz", "title": QUIZ_TITLE, "questions": questions})
        elif name == "cloud_submit_quiz":
            assert not teacher and membership
            assert body == {"p_assignment_id": "classroom.quiz", "p_answers": {"question.1": 1}}
            result = {"correct": 1, "total": 1, "score": 100}
            respond(route, result)
        else:
            raise AssertionError(name)

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("ANATOMAR_BROWSER"), args=["--no-sandbox"])
        errors = []

        def open_role(path, email):
            context = browser.new_context(viewport={"width": 390, "height": 900})
            context.add_init_script("window.__ANATOMAR_CONFIG__ = " + json.dumps({
                "supabaseUrl": API, "supabasePublishableKey": "sb_publishable_fixture", "mode": "local-demo",
            }))
            context.route(API + "/**", api)
            page = context.new_page()
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(BASE + "/pages/" + path + "?source=cloud")
            page.get_by_label("Email").fill(email + "@example.test")
            page.get_by_label("Mật khẩu").fill("fixture-password")
            page.get_by_role("button", name="Đăng nhập", exact=True).click()
            expect(page.get_by_role("heading", name="Lớp học Cloud")).to_be_visible()
            return page

        teacher = open_role("teacher-class-management.html", "teacher")
        teacher.get_by_role("button", name="Tạo lớp", exact=True).click()
        modal = teacher.get_by_role("dialog")
        modal.get_by_label("Tên lớp học").fill(CLASS_NAME)
        modal.get_by_role("button", name="Tạo lớp", exact=True).click()
        expect(teacher.get_by_text(CODE)).to_be_visible()

        student = open_role("student-dashboard.html", "student")
        expect(student.get_by_text("Hệ tuần hoàn · 1/4 cơ quan đã thuộc")).to_be_visible()
        student.get_by_role("button", name="Tham gia lớp", exact=True).click()
        modal = student.get_by_role("dialog")
        modal.get_by_label("Mã tham gia").fill(CODE.lower())
        modal.get_by_role("button", name="Tham gia", exact=True).click()
        expect(student.get_by_text(CLASS_NAME, exact=True)).to_be_visible()

        teacher.get_by_role("button", name="Soạn và giao bài").click()
        modal = teacher.get_by_role("dialog")
        modal.get_by_label("Tên bài").fill(QUIZ_TITLE)
        due = datetime.datetime.now() + datetime.timedelta(days=1)
        modal.get_by_label("Hạn nộp").fill(due.strftime("%Y-%m-%dT%H:%M"))
        modal.get_by_label("Nội dung câu hỏi").fill("Cơ quan nào bơm máu?")
        for letter, option in zip("ABCD", ["Phổi", "Tim", "Thận", "Gan"]):
            modal.get_by_label("Lựa chọn " + letter).fill(option)
        modal.get_by_label("Đáp án đúng").select_option("1")
        modal.get_by_role("button", name="Giao bài").click()
        expect(teacher.get_by_role("heading", name=QUIZ_TITLE)).to_be_visible()

        student.reload()
        student.get_by_role("button", name="Làm bài").click()
        modal = student.get_by_role("dialog")
        modal.get_by_role("radio", name="Tim", exact=True).check()
        modal.get_by_role("button", name="Nộp bài").click()
        expect(student.get_by_role("article").get_by_text("1/1 câu đúng · 100%")).to_be_visible()
        expect(student.get_by_text("Đã nộp 1/1 bài.")).to_be_visible()

        teacher.reload()
        teacher.get_by_text("Kết quả đã nộp (1)", exact=True).click()
        expect(teacher.get_by_text("Sinh viên · 1/1 câu đúng · 100%")).to_be_visible()
        for page in (teacher, student):
            assert page.evaluate("!localStorage.getItem('anatomar.mock.v1')")
            assert page.evaluate("document.documentElement.scrollWidth - innerWidth") <= 1
        assert not errors, errors
        browser.close()
        print("PASS: classroom create, join, quiz publish, submit, results and mobile layout")


if __name__ == "__main__":
    main()
