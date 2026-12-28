"""Browser acceptance for the static classroom build, using a fresh context per case.

Run with Playwright installed. Set ANATOMAR_BROWSER to an installed Chromium or
Edge executable when Playwright's bundled Chromium is unavailable.
"""

import argparse
import json
import os
import re
from datetime import datetime, timedelta
from pathlib import Path
from time import sleep

from playwright.sync_api import Error as PlaywrightError
from playwright.sync_api import expect, sync_playwright


def open_page(page, route, title):
    response = page.goto(route, wait_until='domcontentloaded')
    assert response and response.ok, route
    expect(page.get_by_role('heading', name=title, level=1)).to_be_visible()


def login(page, role):
    open_page(page, 'pages/login.html', 'Chào mừng bạn trở lại')
    expect(page.locator('[data-data-mode-badge]')).to_have_text('Dữ liệu mẫu cục bộ')
    if role == 'admin':
        page.locator('[name=email]').fill('admin@anatomar.test')
        page.locator('[name=password]').fill(page.locator('[data-demo-password]').inner_text())
    else:
        page.locator(f'[data-demo-fill={role}]').click()
    page.get_by_role('button', name='Đăng nhập', exact=True).click()
    expect(page.get_by_role('heading', name='Đăng nhập thành công')).to_be_visible()
    page.locator('[data-login-continue]').click()
    expect(page).to_have_url(re.compile(f'/pages/{role}-dashboard.html'))


def public_catalog(page):
    open_page(page, './', 'Giải phẫu cơ thể theo từng hệ')
    page.keyboard.press('Tab')
    expect(page.get_by_role('link', name='Bỏ qua điều hướng')).to_be_focused()
    page.keyboard.press('Enter')
    expect(page.locator('#main-content')).to_be_focused()
    open_page(page, 'pages/visitor-systems-overview.html', re.compile('Hệ cơ quan'))
    search = page.locator('[name=search]')
    search.fill('zz-khong-co-he')
    expect(page.get_by_text('Xóa bộ lọc', exact=True)).to_be_visible()
    search.fill('tuan hoan')
    expect(page.get_by_role('heading', name='Hệ tuần hoàn', exact=True)).to_be_visible()


def data_retry(page):
    page.add_init_script('window.__ANATOMAR_CONFIG__ = { timeoutMs: 1000 };')
    def slow_response(route):
        sleep(1.5)  # Hold the test response beyond the configured one-second limit.
        try:
            route.continue_()
        except PlaywrightError as error:
            if 'Route is already handled' not in str(error):
                raise

    page.route('**/db.json', slow_response, times=1)
    open_page(page, 'pages/visitor-systems-overview.html', 'Hệ cơ quan')
    expect(page.get_by_role('heading', name='Chưa tải được dữ liệu')).to_be_visible(timeout=4500)
    page.get_by_role('button', name='Thử lại', exact=True).click()
    expect(page.get_by_role('heading', name='Hệ tuần hoàn', exact=True)).to_be_visible()


def suggestion(page):
    open_page(page, 'pages/visitor-topic-suggestion.html', re.compile('Đề xuất'))
    form = page.locator('[data-suggestion-form]')
    form.locator('[name=systemId]').select_option('circulatory')
    form.locator('[name=requestedName]').fill('Đề xuất kiểm thử')
    form.locator('[name=note]').fill('Bổ sung bài đọc về tuần hoàn cho buổi ôn tập.')
    form.get_by_role('button', name='Gửi đề xuất').click()
    success = page.locator('[data-suggestion-success]')
    expect(success).to_be_visible()
    tracking_code = success.locator('code').inner_text()
    page.reload(wait_until='domcontentloaded')
    lookup = page.locator('[data-lookup-form]')
    lookup.locator('[name=trackingCode]').fill(tracking_code)
    lookup.get_by_role('button', name='Tra cứu').click()
    expect(page.locator('[data-lookup-result]')).to_contain_text('Đề xuất kiểm thử')


def access_control(page):
    page.goto('pages/login.html')
    page.locator('[data-demo-fill=student]').click()
    page.locator('[name=password]').fill('Incorrect-for-this-test')
    page.get_by_role('button', name='Đăng nhập', exact=True).click()
    expect(page.locator('[data-form-status]')).to_contain_text('chưa chính xác')
    login(page, 'student')
    page.goto('pages/teacher-dashboard.html')
    expect(page).to_have_url(re.compile('/403.html'))
    page.goto('pages/login.html')
    page.locator('[data-logout]').click()
    expect(page.locator('[data-login-form]')).to_be_visible()
    page.goto('pages/student-dashboard.html')
    expect(page.get_by_text('Mở bản mô phỏng', exact=True)).to_be_visible()


def student_quiz(page):
    login(page, 'student')
    open_page(page, 'pages/student-memory-quiz.html?quiz=quiz.heart&system=circulatory', re.compile('Tim|tuần hoàn', re.I))
    page.locator('[data-start]').click()
    answers = page.get_by_role('radio')
    expect(answers.first).to_be_visible()
    answers.first.check()
    expect(page.get_by_role('progressbar')).to_have_attribute('value', '1')
    page.reload(wait_until='domcontentloaded')
    expect(page.get_by_role('radio').first).to_be_checked()
    page.locator('[data-submit]').click()
    page.get_by_role('dialog').get_by_role('button', name='Nộp bài', exact=True).click()
    expect(page).to_have_url(re.compile('/student-quiz-result.html\\?attempt='))
    expect(page.get_by_role('heading', level=1)).to_be_visible()


def student_flashcards(page):
    login(page, 'student')
    open_page(page, 'pages/student-flashcards.html?group=flash.heart&system=circulatory', re.compile('Tim|tuần hoàn', re.I))
    page.locator('[data-start]').click()
    progress = page.get_by_role('progressbar')
    expect(progress).to_be_visible()
    for _ in range(int(progress.get_attribute('max'))):
        page.locator('[data-flip]').click()
        expect(page.get_by_text('Mặt sau', exact=True)).to_be_visible()
        page.locator('[data-rate=true]').click()
    expect(page.get_by_role('heading', name='Hoàn thành lượt ôn')).to_be_visible()


def student_organ(page):
    login(page, 'student')
    open_page(page, 'pages/student-system-view.html?view=svg&system=circulatory&organ=organ.heart', re.compile('Hệ tuần hoàn|Sơ đồ'))
    expect(page.locator('[data-svg-atlas] svg').first).to_be_visible()
    open_page(page, 'pages/student-organ-model.html?system=circulatory&organ=organ.heart', re.compile('Tim'))
    mark = page.locator('[data-mark]')
    before = mark.get_attribute('aria-pressed')
    mark.click()
    after = 'false' if before == 'true' else 'true'
    expect(mark).to_have_attribute('aria-pressed', after)
    page.reload(wait_until='domcontentloaded')
    expect(mark).to_have_attribute('aria-pressed', after)


def teacher_class(page):
    login(page, 'teacher')
    open_page(page, 'pages/teacher-class-management.html', 'Quản lý lớp')
    page.locator('[data-create]').click()
    modal = page.get_by_role('dialog')
    expect(modal.get_by_role('button', name='Hủy')).to_be_focused()
    page.keyboard.press('Escape')
    expect(page.locator('[data-create]')).to_be_focused()
    page.locator('[data-create]').click()
    modal.get_by_label('Tên lớp').fill('Lớp nghiệm thu')
    modal.get_by_role('button', name='Tạo lớp').click()
    expect(page.get_by_role('heading', name='Lớp nghiệm thu', level=1)).to_be_visible()
    page.locator('[data-rename]').click()
    modal.get_by_label('Tên lớp').fill('Lớp nghiệm thu đã sửa')
    modal.get_by_role('button', name='Lưu thay đổi').click()
    expect(page.get_by_role('heading', name='Lớp nghiệm thu đã sửa', level=1)).to_be_visible()
    page.locator('[data-archive]').click()
    modal.get_by_role('button', name='Lưu trữ lớp').click()
    expect(page.get_by_text(re.compile('Lớp đã lưu trữ ngày'))).to_be_visible()
    open_page(page, 'pages/teacher-student-progress.html', 'Tiến độ sinh viên')
    expect(page.locator('[data-export-csv]')).to_be_enabled()


def teacher_authoring(page):
    login(page, 'teacher')
    for route, title in [('quiz', 'trắc nghiệm'), ('flashcard', 'thẻ')]:
        open_page(page, f'pages/teacher-{route}-builder.html?new=1', re.compile(title, re.I))
        expect(page.locator('[data-add-row]')).to_be_visible()
        page.locator('[data-add-row]').click()
        expect(page.locator('[data-row]').first).to_be_visible()
        page.locator('[name=title]').fill('')
        page.get_by_role('button', name='Gửi duyệt').click()
        expect(page.locator('form [role=alert]').first).to_be_visible()
        title = f'Học liệu nghiệm thu {route}'
        page.locator('[name=title]').fill(title)
        while page.locator('[data-row]').count() > 1:
            page.locator('[data-row] [data-remove-row]').last.click()
            page.get_by_role('dialog').get_by_role('button', name='Xóa', exact=True).click()
        row = page.locator('[data-row]').first
        if route == 'quiz':
            row.locator('[name=promptVi]').fill('Câu kiểm thử có bốn lựa chọn?')
            row.locator('[name=explanationVi]').fill('Mô tả dùng để xác minh luồng lưu trữ.')
            for choice in 'ABCD':
                row.locator(f'[name=option{choice}]').fill(f'Phương án {choice}')
            row.locator('[name=correct]').select_option('A')
        else:
            row.locator('[name=front]').fill('Mặt trước của thẻ kiểm thử')
            row.locator('[name=back]').fill('Mặt sau của thẻ kiểm thử')
        page.get_by_role('button', name='Lưu bản nháp').click()
        expect(page).to_have_url(re.compile(r'\?edit=.*saved=1'))
        expect(page.locator('[name=title]')).to_have_value(title)
        page.locator('[name=title]').fill(title + ' đã sửa')
        page.get_by_role('button', name='Lưu bản nháp').click()
        expect(page.locator('main .heading').first).to_contain_text(title + ' đã sửa')
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('[name=title]')).to_have_value(title + ' đã sửa')
    open_page(page, 'pages/teacher-anatomy-manage.html?system=circulatory&organ=organ.heart#role-main', 'Biên soạn Atlas')
    expect(page).to_have_url(re.compile(r'/teacher-visual-builder.html\?system=circulatory&organ=organ.heart#role-main$'))
    expect(page.locator('[data-organ-editor]')).to_contain_text('Tim')
    expect(page.locator('[name=workspaceOrgan]')).to_have_value('organ.heart')


def teacher_new_organ(page):
    login(page, 'teacher')
    page.set_viewport_size({'width': 360, 'height': 900})
    open_page(page, 'pages/teacher-anatomy-manage.html?system=circulatory', 'Biên soạn Atlas')
    page.get_by_role('link', name='Đề xuất cơ quan mới').click()
    expect(page.locator('[name=system]')).to_have_value('circulatory')
    page.locator('[name=organ]').select_option('organ.heart')
    page.locator('[name=system]').select_option('skeletal')
    expect(page.locator('[name=organ]')).to_have_value('')
    expect(page.locator('[name=proposedName]')).to_be_visible()
    page.locator('[name=system]').select_option('circulatory')
    title = 'Cơ quan mẫu dùng khi nghiệm thu'
    page.locator('[name=title]').fill(title)
    page.locator('[name=proposedName]').fill(title)
    page.get_by_role('button', name='Lưu bản nháp').click()
    expect(page.locator('#role-status')).to_contain_text('Đã lưu tài liệu')
    expect(page.locator('[name=proposedName]')).to_have_value(title)
    page.locator('[name=proposedName]').fill('')
    page.get_by_role('button', name='Lưu bản nháp').click()
    expect(page.locator('form [role=alert]').first).to_contain_text('nhập tên cơ quan đề xuất')
    page.locator('[name=proposedName]').fill(title)
    page.locator('[name=function]').fill('Mô tả chức năng của dữ liệu kiểm thử, không dùng làm học liệu.')
    page.locator('[name=anatomy]').fill('Mô tả cấu tạo của dữ liệu kiểm thử.')
    page.locator('[name=sourceUrl]').fill('https://example.org/qa-fixture')
    page.get_by_role('button', name='Gửi duyệt').click()
    expect(page.locator('#role-status')).to_contain_text('Đã gửi duyệt tài liệu')
    assert page.evaluate('document.documentElement.scrollWidth - innerWidth') <= 1

    page.goto('pages/login.html')
    page.locator('[data-logout]').click()
    login(page, 'admin')
    open_page(page, 'pages/admin-review-queue.html', re.compile('duyệt', re.I))
    item = page.locator('.admin-review-item').filter(has_text=title)
    item.locator('[data-approve-content]').click()
    page.get_by_role('dialog').get_by_role('button', name='Duyệt', exact=True).click()
    expect(item.locator('[data-approve-content]')).to_have_count(0)

    page.goto('pages/login.html')
    page.locator('[data-logout]').click()
    login(page, 'teacher')
    open_page(page, 'pages/teacher-visual-builder.html?system=circulatory', 'Biên soạn Atlas')
    expect(page.locator('[name=workspaceOrgan]').locator('option').filter(has_text=title)).to_have_count(1)


def assignment(page):
    login(page, 'teacher')
    open_page(page, 'pages/teacher-assignments.html?new=1&reading=20&class=demo.class.d1', 'Giao nhiệm vụ')
    page.locator('[name=title]').fill('Nhiệm vụ nghiệm thu')
    page.locator('[name=dueAt]').fill((datetime.now() + timedelta(days=4)).strftime('%Y-%m-%dT%H:%M'))
    page.get_by_role('button', name='Giao nhiệm vụ', exact=True).click()
    page.get_by_role('dialog').get_by_role('button', name='Giao nhiệm vụ', exact=True).click()
    expect(page).to_have_url(re.compile('/teacher-assignments.html\\?assignment='))
    expect(page.get_by_role('heading', name='Nhiệm vụ nghiệm thu', level=1)).to_be_visible()
    page.goto('pages/login.html')
    page.locator('[data-logout]').click()
    login(page, 'student')
    expect(page.get_by_text('Nhiệm vụ nghiệm thu', exact=True)).to_be_visible()


def admin_catalog(page):
    login(page, 'admin')
    open_page(page, 'pages/admin-user-management.html', 'Quản lý người dùng')
    page.locator('[data-user-search]').fill('demo.sv02')
    expect(page.locator('[data-view-user]')).to_have_count(1)
    page.locator('[data-view-user]').click()
    expect(page.get_by_role('dialog')).to_contain_text('demo.sv02@anatomar.test')
    page.keyboard.press('Escape')
    expect(page.locator('[data-view-user]')).to_be_focused()
    open_page(page, 'pages/admin-body-system-config.html', 'Cấu hình hệ cơ quan')
    expect(page.locator('[data-add-system]')).to_be_visible()
    open_page(page, 'pages/admin-model-library.html', re.compile('Thư viện'))
    open_page(page, 'pages/admin-review-queue.html', re.compile('duyệt', re.I))


def admin_account_lifecycle(page):
    login(page, 'admin')
    open_page(page, 'pages/admin-user-management.html', 'Quản lý người dùng')
    page.locator('[data-add-user]').click()
    modal = page.get_by_role('dialog')
    modal.locator('[name=name]').fill('Tài khoản thử nghiệm')
    modal.locator('[name=email]').fill('qa.local@example.test')
    modal.locator('[name=password]').fill('Local-qa-2026')
    modal.get_by_role('button', name='Lưu tài khoản').click()
    page.locator('[data-user-search]').fill('qa.local')
    expect(page.locator('[data-edit-user]')).to_have_count(1)
    page.locator('[data-edit-user]').click()
    modal.locator('[name=role]').select_option('teacher')
    modal.get_by_role('button', name='Lưu tài khoản').click()
    page.locator('[data-user-search]').fill('qa.local')
    expect(page.locator('.admin-user-row').filter(has_text='qa.local@example.test')).to_contain_text('Giảng viên')
    page.locator('[data-toggle-user]').click()
    modal.get_by_role('button', name='Vô hiệu hóa', exact=True).click()
    page.locator('[data-user-search]').fill('qa.local')
    expect(page.locator('[data-toggle-user]')).to_have_text('Kích hoạt lại')
    page.goto('pages/login.html')
    page.locator('[data-logout]').click()
    page.locator('[name=email]').fill('qa.local@example.test')
    page.locator('[name=password]').fill('Local-qa-2026')
    page.get_by_role('button', name='Đăng nhập', exact=True).click()
    expect(page.locator('[data-form-status]')).to_contain_text('Tài khoản đã bị vô hiệu hóa')


def registration_and_recovery(page):
    page.goto('pages/register.html', wait_until='domcontentloaded')
    form = page.locator('[data-register-form]')
    form.locator('[name=name]').fill('Sinh viên kiểm thử')
    form.locator('[name=email]').fill('registration.qa@example.test')
    form.locator('[name=password]').fill('Local-qa-2026')
    form.locator('[name=confirmPassword]').fill('Local-qa-2026')
    form.locator('[type=submit]').click()
    expect(page).to_have_url(re.compile('/pages/login.html'))
    expect(page.locator('[name=email]')).to_have_value('registration.qa@example.test')
    page.goto('pages/forgot-password.html', wait_until='domcontentloaded')
    request = page.locator('[data-reset-request]')
    request.locator('[name=email]').fill('registration.qa@example.test')
    request.locator('[type=submit]').click()
    code = page.locator('[data-reset-code]')
    expect(code).to_have_text(re.compile(r'^\d{6}$'))
    reset = page.locator('[data-reset-form]')
    reset.locator('[name=code]').fill(code.inner_text())
    reset.locator('[name=password]').fill('Local-qa-recovery')
    reset.locator('[name=confirmPassword]').fill('Local-qa-recovery')
    reset.locator('[type=submit]').click()
    expect(page).to_have_url(re.compile('/pages/login.html'))
    page.locator('[name=email]').fill('registration.qa@example.test')
    page.locator('[name=password]').fill('Local-qa-recovery')
    page.get_by_role('button', name='Đăng nhập', exact=True).click()
    expect(page.get_by_role('heading', name='Đăng nhập thành công')).to_be_visible()


def shared_settings(page):
    login(page, 'student')
    open_page(page, 'pages/profile.html', 'Hồ sơ cá nhân')
    page.locator('[name=name]').fill('Sinh viên đã đổi tên')
    page.locator('[data-profile-form] [type=submit]').click()
    expect(page.locator('[data-profile-status]')).to_contain_text('Đã lưu tên hiển thị')
    page.reload(wait_until='domcontentloaded')
    expect(page.locator('[name=name]')).to_have_value('Sinh viên đã đổi tên')
    open_page(page, 'pages/settings.html', 'Cài đặt')
    page.locator('[name=reduceMotion]').check()
    page.locator('[data-settings-form] [type=submit]').click()
    expect(page.locator('[data-settings-status]')).to_contain_text('Đã lưu cài đặt')
    page.reload(wait_until='domcontentloaded')
    expect(page.locator('html')).to_have_attribute('data-reduced-motion', 'true')
    open_page(page, 'pages/notifications.html', 'Thông báo')
    expect(page.locator('[data-mark-all-read]')).to_be_enabled()
    page.locator('[data-mark-all-read]').click()
    expect(page.locator('[data-mark-all-read]')).to_be_disabled()
    page.reload(wait_until='domcontentloaded')
    expect(page.locator('article.notification-card').first).to_be_visible()
    expect(page.locator('article.notification-card--unread')).to_have_count(0)
    link = page.get_by_role('link', name='Mở nội dung').first
    url = link.get_attribute('href')
    link.click()
    assert page.url.endswith(url), page.url


def admin_system_lifecycle(page):
    login(page, 'admin')
    open_page(page, 'pages/admin-body-system-config.html', 'Cấu hình hệ cơ quan')
    page.locator('[data-add-system]').click()
    modal = page.get_by_role('dialog')
    title = 'Hệ dữ liệu nghiệm thu'
    modal.locator('[name=nameVi]').fill(title)
    modal.locator('[name=nameEn]').fill('Acceptance test system')
    modal.get_by_role('button', name='Lưu hệ').click()
    item = page.locator('.admin-config-item').filter(has_text=title)
    expect(item).to_contain_text('Đang công khai')
    item.locator('[data-edit-system]').click()
    modal.locator('[name=summary]').fill('Dữ liệu giả để kiểm thử hệ cơ quan.')
    modal.locator('[name=isPublic]').uncheck()
    modal.get_by_role('button', name='Lưu hệ').click()
    expect(item).to_contain_text('Ẩn công khai')
    item.locator('[data-edit-system]').click()
    expect(modal.locator('[name=summary]')).to_have_value('Dữ liệu giả để kiểm thử hệ cơ quan.')


def heart_model(page):
    page.goto('pages/visitor-organ-preview.html?system=circulatory&organ=organ.heart', wait_until='domcontentloaded')
    expect(page.locator('[data-organ-stage] canvas').first).to_be_visible(timeout=45000)
    page.get_by_role('button', name='Phóng to', exact=True).first.click()


def full_body_atlas(page):
    open_page(page, './', 'Giải phẫu cơ thể theo từng hệ')
    expect(page.locator('[data-atlas-stage] canvas').first).to_be_visible(timeout=45000)
    page.get_by_role('button', name='Nữ', exact=True).click()
    expect(page.get_by_role('button', name='Nữ', exact=True)).to_have_attribute('aria-pressed', 'true', timeout=45000)
    expect(page.locator('[data-atlas-stage] canvas').first).to_be_visible(timeout=45000)


def quiz_model(page):
    login(page, 'student')
    page.goto('pages/student-memory-quiz.html?quiz=quiz.heart-3d&system=circulatory', wait_until='domcontentloaded')
    page.locator('[data-start]').click()
    expect(page.locator('[data-organ-stage] canvas').first).to_be_visible(timeout=45000)
    page.get_by_role('button', name='Phóng to', exact=True).first.click()
    page.get_by_role('radio').first.check()
    expect(page.get_by_role('progressbar')).to_have_attribute('value', '1')


def responsive(page):
    for width in (360, 390, 768, 1280, 1920):
        page.set_viewport_size({'width': width, 'height': 900})
        for route, title in [
            ('pages/login.html', 'Chào mừng bạn trở lại'),
            ('pages/visitor-systems-overview.html', re.compile('Hệ cơ quan')),
        ]:
            open_page(page, route, title)
            assert page.evaluate('document.documentElement.scrollWidth - innerWidth') <= 1, (width, route)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('url', help='Base URL ending in /')
    parser.add_argument('output', type=Path, help='Path to the JSON report')
    parser.add_argument('--timeout-ms', type=int, default=12000, help='Timeout for ordinary browser actions and assertions')
    parser.add_argument('--include-3d', action='store_true', help='Load public 3D assets over HTTPS')
    parser.add_argument('--smoke', action='store_true', help='Only read and log in with demo accounts')
    args = parser.parse_args()
    expect.set_options(timeout=args.timeout_ms)
    cases = [public_catalog, access_control, student_quiz, student_flashcards, student_organ,
             teacher_class, teacher_authoring, teacher_new_organ, assignment, admin_catalog, admin_account_lifecycle,
             registration_and_recovery, shared_settings, admin_system_lifecycle, responsive, suggestion, data_retry]
    if args.smoke:
        cases = [public_catalog, access_control, admin_catalog, responsive]
        cases.insert(2, lambda page: login(page, 'teacher'))
    if args.include_3d:
        cases += [heart_model, full_body_atlas, quiz_model]
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv('ANATOMAR_BROWSER'),
                                            args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
        results = []
        for case in cases:
            context = browser.new_context(base_url=args.url, viewport={'width': 1280, 'height': 900})
            context.set_default_timeout(args.timeout_ms)
            errors = []
            failed_requests = []
            page = context.new_page()
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('requestfailed', lambda request: failed_requests.append([request.url, request.failure])
                    if request.failure != 'net::ERR_ABORTED' else None)
            page.on('response', lambda response: failed_requests.append([response.url, response.status])
                    if response.status >= 400 else None)
            status, detail = 'PASS', ''
            try:
                case(page)
                assert not errors, errors
            except Exception as error:
                status, detail = 'FAIL', str(error)
            name = case.__name__ if case.__name__ != '<lambda>' else 'teacher_login'
            report = {'case': name, 'status': status, 'detail': detail, 'errors': errors,
                      'failed_requests': failed_requests}
            print(f'{status} {name} {detail[:240]}', flush=True)
            if status == 'FAIL' or name in ('public_catalog', 'student_quiz', 'teacher_class', 'responsive',
                                            'heart_model', 'full_body_atlas', 'quiz_model'):
                try:
                    page.screenshot(path=args.output.parent / f'{name}.png', timeout=8000)
                except PlaywrightError as error:
                    report['screenshot_error'] = str(error)
                    print(f'EVIDENCE {name} screenshot unavailable', flush=True)
            results.append(report)
            args.output.write_text(json.dumps({'url': args.url, 'browser': browser.version, 'results': results},
                                              ensure_ascii=False, indent=2) + '\n')
            context.close()
    return int(any(row['status'] == 'FAIL' for row in results))


if __name__ == '__main__':
    raise SystemExit(main())
