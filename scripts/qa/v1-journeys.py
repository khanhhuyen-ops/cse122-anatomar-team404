from datetime import datetime,timedelta
from pathlib import Path
import os,secrets,sys
from playwright.sync_api import sync_playwright,expect
BASE=os.getenv('ANATOMAR_STAGE_URL','http://127.0.0.1:8826').rstrip('/')
from urllib.parse import urlsplit
if urlsplit(BASE).hostname not in ('127.0.0.1', 'localhost', '::1'):
    raise SystemExit('The rehearsal fixture requires a loopback staging URL.')

OUT=Path(os.getenv('ANATOMAR_QA_OUTPUT','qa-artifacts/v1-restoration'))
OUT.mkdir(parents=True,exist_ok=True)
tag=secrets.token_hex(3)
klass='Lớp v1 QA '+tag
quiz='Quiz v1 QA '+tag
deck='Thẻ v1 QA '+tag
lesson='Bài cơ quan v1 QA '+tag
task='Nhiệm vụ v1 QA '+tag
errors=[]
def go(p,route):
    p.goto(BASE+'/pages/'+route,wait_until='domcontentloaded')
def login(b,k,role,width=1440):
    p=b.new_page(viewport={'width':width,'height':900})
    p.set_default_timeout(13000)
    p.add_init_script("window.__ANATOMAR_CONFIG__={supabaseUrl:location.origin,supabasePublishableKey:'sb_publishable_test_fixture'};")
    p.on('pageerror',lambda error: errors.append(str(error)))
    go(p,'login.html')
    f=p.locator('[data-login-form]')
    f.locator('[name=email]').fill('qa-'+k+'@anatomar.test')
    f.locator('[name=password]').fill('Stage fixture password')
    f.get_by_role('button',name='Đăng nhập',exact=True).click()
    expect(p.locator('[data-user-role]')).to_have_text(role)
    return p
def button(p,label): return p.get_by_role('button',name=label,exact=True)
def modal(p): return p.locator('dialog[open]').last
def save(p,label):
    button(modal(p),label).click()
    expect(p.locator('dialog[open]')).to_have_count(0)
def heading(p,label): return p.get_by_role('heading',name=label,exact=True).first
def passed(message): print('PASS '+message,flush=True)

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/microsoft-edge',args=['--no-sandbox'])
    p=None
    step='teacher signs in and creates class'
    try:
        teacher=login(b,'teacher','Giảng viên')
        p=teacher
        go(teacher,'teacher-class-management.html')
        expect(teacher.locator('.role-sidebar')).to_be_visible()
        button(teacher,'Thu gọn điều hướng').click()
        expect(teacher.locator('body')).to_have_class('role-pages sidebar-collapsed')
        button(teacher,'Mở rộng điều hướng').click()
        button(teacher,'Tạo lớp').click()
        modal(teacher).locator('[name=name]').fill(klass)
        save(teacher,'Tạo lớp')
        class_item=teacher.locator('li').filter(has=teacher.get_by_text(klass,exact=True))
        expect(class_item).to_be_visible()
        enrollment=class_item.locator('code').inner_text()
        class_id=class_item.locator('[data-class-edit]').get_attribute('data-class-edit')
        passed('desktop sidebar collapse and real class creation')
        step='student joins and teacher views roster'
        student=login(b,'student','Sinh viên',390)
        p=student
        go(student,'student-dashboard.html')
        menu=student.locator('#role-shell .menu-toggle')
        menu.click()
        expect(menu).to_have_attribute('aria-expanded','true')
        student.keyboard.press('Escape')
        expect(menu).to_have_attribute('aria-expanded','false')
        button(student,'Tham gia lớp').click()
        modal(student).locator('[name=code]').fill(enrollment)
        save(student,'Tham gia')
        expect(student.get_by_text(klass,exact=True)).to_be_visible()
        p=teacher
        teacher.reload(wait_until='domcontentloaded')
        class_item.get_by_role('button',name='Thành viên',exact=True).click()
        expect(modal(teacher).get_by_text('Sinh viên QA',exact=True)).to_be_visible()
        button(modal(teacher),'Thêm sinh viên').click()
        modal(teacher).locator('[name=email]').fill('qa-other@anatomar.test')
        button(modal(teacher),'Thêm vào lớp').click()
        expect(teacher.locator('dialog[open]')).to_have_count(0)
        class_item.get_by_role('button',name='Thành viên',exact=True).click()
        other=modal(teacher).locator('tr').filter(has_text='Sinh viên đối chứng')
        expect(other).to_be_visible()
        button(other,'Gỡ khỏi lớp').click()
        button(modal(teacher),'Gỡ khỏi lớp').click()
        expect(teacher.locator('dialog[open]')).to_have_count(0)
        class_item.get_by_role('button',name='Thành viên',exact=True).click()
        expect(modal(teacher).get_by_text('Sinh viên đối chứng',exact=True)).to_have_count(0)
        button(modal(teacher),'Đóng').click()
        passed('mobile menu, join code, teacher adds/removes roster member, fresh read verifies it')

        step='teacher submits organ material'
        go(teacher,'teacher-visual-builder.html')
        button(teacher,'Soạn bài cơ quan').click()
        m=modal(teacher)
        m.locator('[name=title]').fill(lesson)
        m.locator('[name=system]').select_option('circulatory')
        m.locator('[name=organ]').select_option('organ.heart')
        m.locator('[name=anatomy]').fill('Nội dung học liệu dùng riêng để kiểm thử.')
        m.locator('[name=state]').select_option('pending')
        m.get_by_text('Lưu học liệu',exact=True).click()
        expect(heading(teacher,lesson)).to_be_visible()
        button(teacher,'Mở trình chiếu').click()
        m=modal(teacher)
        expect(button(m,'Đố ngẫu nhiên 1 bộ phận')).to_be_visible()
        button(m,'Lưu góc nhìn trình chiếu').click()
        expect(m.get_by_text('Đã lưu góc nhìn trình chiếu:',exact=False)).to_be_visible()
        button(m,'Thoát trình chiếu').click()
        teacher.reload(wait_until='domcontentloaded')
        button(teacher,'Mở trình chiếu').click()
        expect(button(modal(teacher),'Khôi phục góc nhìn đã lưu')).to_be_visible()
        button(modal(teacher),'Thoát trình chiếu').click()
        passed('teacher creates pending organ lesson and reloads the saved teaching view')

        step='teacher submits quiz'
        go(teacher,'teacher-quiz-builder.html')
        button(teacher,'Tạo bộ câu hỏi').click()
        m=modal(teacher)
        m.locator('[name=title]').fill(quiz)
        m.locator('[name=system]').select_option('circulatory')
        m.locator('[name=prompt]').fill('Câu hỏi kiểm thử đã xuất bản?')
        m.locator('[name=explanation]').fill('Giải thích kiểm thử.')
        for index,label in enumerate(('Đúng QA','Sai QA 1','Sai QA 2','Sai QA 3')):
            m.locator('[name=choice-'+str(index)+']').fill(label)
        m.locator('[name=correct]').select_option('A')
        m.locator('[name=submit]').check()
        m.locator('button[type=submit]').click()
        expect(heading(teacher,quiz)).to_be_visible()
        step='teacher submits a flash deck'
        go(teacher,'teacher-flashcard-builder.html')
        button(teacher,'Tạo bộ thẻ').click()
        modal(teacher).locator('[name=title]').fill(deck)
        modal(teacher).locator('[name=system]').select_option('circulatory')
        modal(teacher).locator('[name=front]').fill('Mặt trước QA')
        modal(teacher).locator('[name=back]').fill('Mặt sau QA')
        modal(teacher).locator('[name=state]').select_option('pending')
        save(teacher,'Lưu bộ thẻ')
        expect(heading(teacher,deck)).to_be_visible()
        passed('teacher saves quiz and flashcard versions for moderation')

        step='admin publishes and student is denied in admin area'
        admin=login(b,'admin','Quản trị viên')
        p=admin
        go(admin,'admin-dashboard.html')
        expect(admin.get_by_text('Tài khoản đang hoạt động',exact=True)).to_be_visible()
        for title in (lesson,quiz,deck):
            go(admin,'admin-review-queue.html')
            card=admin.locator('article').filter(has=heading(admin,title))
            button(card,'Xem chi tiết').click()
            modal(admin).locator('[name=decision]').select_option('approve')
            save(admin,'Lưu quyết định')
            expect(card.get_by_text('Đã xuất bản',exact=True)).to_be_visible()
        p=student
        go(student,'admin-dashboard.html')
        expect(student).to_have_url(BASE+'/pages/403.html?next=admin-dashboard.html')
        passed('admin stats, publication of all versions, student denied in admin route')

        step='teacher creates assignment choosing published versions'
        p=teacher
        go(teacher,'teacher-assignments.html?new=1&class='+class_id)
        form=teacher.locator('#role-main form')
        expect(form.locator('[name=title]')).to_be_visible()
        form.locator('[name=title]').fill(task)
        form.locator('[name=dueAt]').fill((datetime.now()+timedelta(days=1)).strftime('%Y-%m-%dT%H:%M'))
        teacher.get_by_text('Bài đọc theo hệ cơ quan',exact=True).click()
        form.locator('[data-item-key="reading|anatomar-atlas|circulatory"]').check()
        for label in ('Làm trắc nghiệm · '+quiz,'Ôn thẻ · '+deck):
            form.get_by_label(label,exact=True).check()
        form.get_by_role('button',name='Giao nhiệm vụ',exact=True).click()
        save(teacher,'Giao nhiệm vụ')
        expect(heading(teacher,task)).to_be_visible()
        task_url=teacher.url
        passed('teacher assigns pinned reading, quiz and flashcard versions')

        step='student reads, confirms, then opens and saves quiz'
        p=student
        go(student,'student-dashboard.html')
        item=student.locator('tr').filter(has_text=task)
        item.get_by_role('link',name='Xem nhiệm vụ').click()
        expect(heading(student,task)).to_be_visible()
        detail=student.url
        student.locator('tr').filter(has_text='Đọc sơ đồ · Hệ tuần hoàn').get_by_role('link',name='Mở học liệu').click()
        button(student,'Xác nhận đã đọc').click()
        expect(student.get_by_text('Đã xác nhận đọc',exact=False).first).to_be_visible()
        student.goto(detail,wait_until='domcontentloaded')
        student.locator('tr').filter(has_text=quiz).get_by_role('link',name='Mở học liệu').click()
        with student.expect_response(lambda r:'/rpc/cloud_save_assigned_quiz_progress' in r.url) as saved:
            student.get_by_label('Đúng QA',exact=True).check()
        assert saved.value.ok
        expect(student.locator('[data-answered]')).to_have_text('1/1 câu đã trả lời')
        attempt=student.url
        student.close()
        p=student=login(b,'student','Sinh viên',390)
        student.goto(attempt,wait_until='domcontentloaded')
        expect(student.get_by_label('Đúng QA',exact=True)).to_be_checked()
        button(student,'Nộp trắc nghiệm').click()
        expect(student.get_by_text('1/1 câu đúng · 100%',exact=True)).to_be_visible()
        passed('reading confirmation and quiz answer persist across a new authenticated context')

        step='student rates pinned deck and teacher verifies result'
        student.goto(detail,wait_until='domcontentloaded')
        student.locator('tr').filter(has_text=deck).get_by_role('link',name='Mở học liệu').click()
        button(student,'Ôn thẻ').first.click()
        button(modal(student),'Lật thẻ').click()
        button(modal(student),'Đã thuộc').click()
        expect(modal(student).get_by_text('Đã ôn 1/1 thẻ.')).to_be_visible()
        p=teacher
        teacher.goto(task_url,wait_until='domcontentloaded')
        expect(teacher.get_by_text('3/3',exact=True).first).to_be_visible()
        passed('pinned flashcard review saved, teacher sees 3/3 completed')
        step='student timed mock persists selected system and answer'
        p=student
        go(student,'student-memory-quiz.html?source=demo')
        assert 'source=' not in student.url
        mock=student.locator('#mock-exam')
        expect(mock.locator('[name=systems][value=circulatory]')).to_be_visible()
        mock.locator('[name=systems][value=circulatory]').check()
        mock.locator('[name=count]').select_option('5')
        mock.locator('[name=minutes]').select_option('5')
        button(mock,'Bắt đầu thi thử').click()
        first=student.locator('[name=answer]').first
        expect(first).to_be_visible()
        value=first.get_attribute('value')
        with student.expect_response(lambda r:'/rpc/cloud_save_mock_progress' in r.url) as saved:
            first.check()
        assert saved.value.ok
        expect(student.locator('[data-answered]')).to_contain_text('1/')
        student.reload(wait_until='domcontentloaded')
        expect(student.locator('[name=answer][value="'+value+'"]')).to_be_checked()
        button(student,'Nộp bài thi thử').click()
        expect(student.get_by_text('câu đúng',exact=False).first).to_be_visible()
        passed('timed mock saves and resumes by system with a visible server-graded result')
        step='note survives logout in a new context'
        go(student,'student-organ-model.html?organ=organ.heart')
        note=student.locator('[data-organ-note]')
        expect(note.locator('[name=note]')).to_be_visible()
        note.locator('[name=note]').fill('Ghi chú kiểm thử '+tag)
        with student.expect_response(lambda r:'/rpc/cloud_save_organ_note' in r.url) as saved:
            button(note,'Lưu ghi chú').click()
        assert saved.value.ok
        student.close()
        p=student=login(b,'student','Sinh viên')
        go(student,'student-organ-model.html?organ=organ.heart')
        expect(student.locator('[data-organ-note] [name=note]')).to_have_value('Ghi chú kiểm thử '+tag)
        passed('organ note survives a new browser context')
        assert not errors
    except Exception as error:
        print('FAIL',step,type(error).__name__,urlsplit(p.url).path,flush=True)
        if p:
            for message in p.locator('[role=alert]:visible,.form-message:visible').all()[:5]:
                print('APP',message.inner_text()[:240],flush=True)
            print('MAIN',p.locator('#role-main').inner_text()[:360] if p.locator('#role-main').count() else '',flush=True)
            p.screenshot(path=str(OUT/'staging-failure.png'))
        print('PAGE ERRORS',errors[:6],flush=True)
        sys.exit(1)
    finally:
        b.close()
