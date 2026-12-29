export const DEMO_SEED_MARKER = "anatomar-cse122-cloud";

const domain = "@anatomar.test";
const studentNames = [
  "Nguyễn Gia An", "Trần Minh Anh", "Lê Bảo Châu", "Phạm Hoàng Duy", "Vũ Thu Giang", "Đặng Minh Hà",
  "Bùi Đức Hiếu", "Đỗ Ngọc Hân", "Phan Quang Huy", "Ngô Khánh Linh", "Võ Phương Mai", "Hoàng Tuấn Nam",
  "Dương Bảo Ngọc", "Hồ Khánh Như", "Lý Minh Phúc", "Trịnh Quỳnh Trang", "Mai Hải Quân", "Lưu Ngọc San",
  "Đinh Thanh Tâm", "Tô Thiên Thảo", "Hà Minh Triết", "Tạ Bảo Vy", "Chu Anh Vũ", "Lâm Nhật Yến",
];
const sampleLevels = [4, 2, 0, 3, 1, 4, 2, 3];
const suffix = (index) => String(index).padStart(2, "0");
const teachers = ["Nguyễn Hải Nam", "Trần Thu Hà", "Lê Minh Phương"].map((name, index) => ({
  key: "teacher-" + suffix(index + 1),
  name, role: "teacher", showcase: true,
  email: "cloud.teacher" + (index ? "." + suffix(index + 1) : "") + domain,
}));
const students = studentNames.map((name, index) => ({
  key: "student-" + suffix(index + 1),
  name, role: "student", showcase: index < 3,
  email: "cloud.student" + (index ? "." + suffix(index + 1) : "") + domain,
}));

export const demoAccounts = [...teachers, ...students];

const classPrefix = "classroom.demo-cloud.";
const classroomPlans = [
  {
    key: "cse122", name: "Lớp mẫu Cloud · Giải phẫu", code: "ANATCSE2", teacher: 0, members: [1, 2, 3, 4, 5, 6, 17, 24],
    tasks: [
      ["circulatory", "circulatory", "Bài tập mẫu · Hệ tuần hoàn", "open", true],
      ["muscular", "muscular", "Bài đã chấm mẫu · Hệ cơ", "closed", true],
      ["cse122-skeletal", "skeletal", "Ôn cấu trúc hệ xương", "recent"],
    ],
  },
  {
    key: "thorax", name: "Giải phẫu lồng ngực", code: "ANATTHRX", teacher: 0, members: [19, 20, 21, 22, 23, 24, 1],
    tasks: [
      ["thorax-heart", "circulatory", "Kiểm tra tim và mạch máu", "closed"],
      ["thorax-lungs", "respiratory", "Ôn phổi và đường dẫn khí", "open"],
      ["thorax-muscle", "muscular", "Ôn hệ cơ và vận động", "recent"],
    ],
  },
  {
    key: "head-neck", name: "Giải phẫu đầu và cổ", code: "ANATHEAD", teacher: 1, members: [7, 8, 9, 10, 11, 12, 2],
    tasks: [
      ["head-nerves", "nervous", "Kiểm tra cấu trúc hệ thần kinh", "closed"],
      ["head-bones", "skeletal", "Nhận diện các xương", "open"],
      ["head-glands", "endocrine", "Ôn tuyến nội tiết", "recent"],
    ],
  },
  {
    key: "abdomen", name: "Giải phẫu bụng và chậu", code: "ANATABDO", teacher: 2, members: [13, 14, 15, 16, 17, 18, 6],
    tasks: [
      ["abdomen-digestion", "digestive", "Kiểm tra hệ tiêu hóa", "closed"],
      ["abdomen-urinary", "urinary", "Ôn thận và đường tiết niệu", "open"],
      ["abdomen-reproductive", "reproductive", "Nhận diện hệ sinh sản", "recent"],
    ],
  },
  {
    key: "review", name: "Ôn tập giải phẫu theo hệ", code: "ANATREVI", teacher: 1, members: [4, 8, 12, 16, 20, 24],
    tasks: [
      ["review-skin", "integumentary", "Ôn cấu trúc da", "closed"],
      ["review-lymph", "lymphatic", "Ôn hệ bạch huyết", "open"],
      ["review-endocrine", "endocrine", "Củng cố kiến thức nội tiết", "recent"],
    ],
  },
];

const windows = {
  closed: { status: "closed", starts: -18, due: -7 },
  open: { status: "assigned", starts: -8, due: 12 },
  recent: { status: "assigned", starts: -2, due: 3 },
};

function makeSubmission(questions, level, offset, classAssignment = false) {
  const total = questions.length;
  const target = Math.max(0, Math.min(total, Math.round(level * total / 4) - (offset % 3 === 0 ? 1 : 0)));
  const answers = {};
  const details = questions.map(({ correctOptionId, explanationVi, structureId, ...question }, index) => {
    const correctIndex = question.options.findIndex(({ id }) => id === correctOptionId);
    if (correctIndex < 0 || question.options.length < 2) throw new Error("Invalid seed question " + question.id);
    const gotIt = (index + offset) % total < target;
    const selectedIndex = gotIt ? correctIndex : (correctIndex + 1) % question.options.length;
    const selected = question.options[selectedIndex].id;
    answers[question.id] = classAssignment ? selectedIndex : selected;
    return { question, selected, correct: correctOptionId, explanation: explanationVi };
  });
  const result = { score: Math.round(100 * target / total), correct: target, total, synthetic: true };
  if (!classAssignment) result.details = details;
  return { answers, result };
}

export function buildClassroomFixtures(db, sampleQuizzes, sampleDeck) {
  const versionById = new Map(db.contentVersions.map((entry) => [entry.id, entry]));
  const quizBySystem = new Map(sampleQuizzes.map((entry) => [entry.version.systemId, entry]));
  const catalogSystems = db.bodySystems.map(({ id }) => id);
  const classrooms = [];
  const memberships = [];
  const assignments = [];
  const quizzes = [];
  const grades = [];

  for (const [classIndex, plan] of classroomPlans.entries()) {
    const id = classPrefix + plan.key;
    const teacher = teachers[plan.teacher];
    classrooms.push({ id, name: plan.name, join_code: plan.code, teacher_key: teacher.key });
    for (const number of plan.members) {
      memberships.push({ class_id: id, student_key: students[number - 1].key });
    }
    for (const [taskIndex, [key, system, title, window, legacy]] of plan.tasks.entries()) {
      const assignmentId = classPrefix + key;
      let quizId = "quiz.cloud.class-seed." + key;
      let versionId = quizId + ".v1";
      let version;
      if (legacy) {
        const quiz = quizBySystem.get(system);
        quizId = quiz.id;
        versionId = quiz.version.id;
        version = quiz.version;
      } else {
        const source = versionById.get("demo.quiz." + system + ".v1");
        if (!source?.questions?.length) throw new Error("Missing classroom topic " + system);
        version = {
          ...source, id: versionId, title, visibility: "class", classIds: [id], contentId: quizId,
        };
        quizzes.push({ id: quizId, ownerKey: teacher.key, publishedVersionId: versionId, version });
      }
      const schedule = windows[window];
      assignments.push({
        id: assignmentId, class_id: id, quiz_id: quizId, version_id: versionId, title, status: schedule.status,
        start_days: key === "circulatory" ? -1 : key === "muscular" ? -7 : schedule.starts,
        due_days: key === "circulatory" ? 30 : key === "muscular" ? -1 : schedule.due,
      });

      const taskOffset = classIndex * 3 + taskIndex;
      for (const number of plan.members) {
        const level = sampleLevels[(number - 1) % sampleLevels.length];
        if (level === 0 || window === "recent") continue;
        if (window === "open" && (number + classIndex) % 5 >= level) continue;
        if (window === "closed" && (number + taskOffset) % 7 === 0) continue;
        grades.push({
          assignment_id: assignmentId, student_key: students[number - 1].key,
          elapsed: 0.24 + ((number + taskOffset) % 5) * 0.13,
          ...makeSubmission(version.questions, level, number + taskOffset, true),
        });
      }
    }
  }

  const studyAttempts = [];
  const remembered = [];
  const flashReviews = [];
  const organs = db.organs.filter(({ kind }) => kind === "organ");
  const cards = sampleDeck.version.cards;
  for (const [index, student] of students.entries()) {
    const level = sampleLevels[index % sampleLevels.length];
    if (!level) continue;
    for (let step = 0; step < level + (index % 2); step++) {
      const system = catalogSystems[(index * 3 + step) % catalogSystems.length];
      const version = versionById.get("demo.quiz." + system + ".v1");
      if (!version?.questions?.length) throw new Error("Missing study topic " + system);
      studyAttempts.push({
        id: "quiz.study.cloud-demo." + student.key + "." + system,
        student_key: student.key, quiz_id: version.contentId, version_id: version.id,
        days: 1 + step * 3 + index % 5,
        ...makeSubmission(version.questions, Math.min(4, level + (step % 2)), index + step),
      });
    }
    const amount = [0, 2, 6, 12, 20][level];
    for (let step = 0; step < amount && step < organs.length; step++) {
      const organ = organs[(index * 5 + step) % organs.length];
      remembered.push({
        id: "memory.cloud-demo." + student.key + "." + organ.id,
        student_key: student.key, organ_id: organ.id, days: 1 + (index + step) % 15,
      });
    }
    const reviewedCount = level === 4 ? cards.length : level * 2 + index % 2;
    const ratings = {};
    for (let step = 0; step < reviewedCount; step++) {
      ratings[cards[(index + step) % cards.length].id] = (index + step) % 5 < level;
    }
    flashReviews.push({
      id: "cloudflash.cloud-demo." + student.key,
      student_key: student.key, group_id: sampleDeck.id, version_id: sampleDeck.version.id,
      days: 1 + index % 8, ratings,
    });
  }
  return { classrooms, memberships, assignments, quizzes, grades, studyAttempts, remembered, flashReviews };
}
