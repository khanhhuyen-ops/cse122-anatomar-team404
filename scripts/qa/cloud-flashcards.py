"""Playwright regression for rating several cards in one Cloud study session."""
import json
import os

from playwright.sync_api import expect, sync_playwright

BASE = os.getenv("ANATOMAR_QA_ORIGIN", "http://127.0.0.1:8769").rstrip("/")
API = "https://flash-fixture.example.test"
CARDS = [
    {"id": "first", "front": "Cơ quan bơm máu?", "back": "Tim"},
    {"id": "second", "front": "Cơ quan trao đổi khí?", "back": "Phổi"},
]


def main():
    ratings = {}
    headers = {
        "Access-Control-Allow-Origin": BASE,
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "apikey, authorization, content-type",
    }

    def api(route):
        req = route.request
        if req.method == "OPTIONS":
            return route.fulfill(status=204, headers=headers)
        path = req.url.split("?")[0].removeprefix(API)
        if path == "/auth/v1/token":
            data = {"access_token": "student", "user": {"id": "student"}}
        elif path == "/rest/v1/rpc/cloud_classroom_state":
            data = {"profile": {"id": "student", "role": "student", "name": "Sinh viên"}}
        elif path == "/rest/v1/rpc/cloud_flashcards":
            data = [{"id": "demo", "version": "v1", "title": "Hai thẻ", "cards": CARDS,
                     "ratings": ratings, "ratedAt": {}}]
        elif path == "/rest/v1/rpc/cloud_rate_flashcard":
            body = req.post_data_json
            assert body["p_group"] == "demo" and body["p_version"] == "v1"
            ratings[body["p_card"]] = body["p_known"]
            data = {"ratings": ratings, "ratedAt": {}}
        else:
            raise AssertionError(path)
        route.fulfill(headers=headers, json=data)

    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("ANATOMAR_BROWSER"))
        page = browser.new_page(viewport={"width": 390, "height": 860})
        page.add_init_script("window.__ANATOMAR_CONFIG__ = " + json.dumps({
            "supabaseUrl": API, "supabasePublishableKey": "sb_publishable_fixture", "mode": "cloud",
        }))
        page.route(API + "/**", api)
        page.goto(BASE + "/pages/student-flashcards.html?source=cloud")
        page.get_by_label("Email").fill("student@example.test")
        page.get_by_label("Mật khẩu").fill("fixture-only-password")
        page.get_by_role("button", name="Đăng nhập", exact=True).click()
        page.get_by_role("button", name="Ôn thẻ", exact=True).click()
        session = page.get_by_role("dialog")
        for index, choice in enumerate(("Đã thuộc", "Cần ôn lại")):
            expect(session.get_by_text(CARDS[index]["front"], exact=True)).to_be_visible()
            session.get_by_role("button", name="Lật thẻ").click()
            expect(session.get_by_text(CARDS[index]["back"], exact=True)).to_be_visible()
            session.get_by_role("button", name=choice, exact=True).click()
        expect(session.get_by_text("Đã ôn 2/2 thẻ.")).to_be_visible()
        assert ratings == {"first": True, "second": False}
        page.reload()
        expect(page.get_by_text("1/2 thẻ đã thuộc", exact=False)).to_be_visible()
        browser.close()
        print("PASS consecutive Cloud card ratings and reload")


if __name__ == "__main__":
    main()
