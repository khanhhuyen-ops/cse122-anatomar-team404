import { readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { parseArgs } from "node:util";
import { svgRegionIds } from "../../js/modules/atlas-regions.js";
import { buildClassroomFixtures, demoAccounts, DEMO_SEED_MARKER } from "./cloud-demo-roster.mjs";

const { values: args } = parseArgs({ options: {
  sql: { type: "string" },
  "dry-run": { type: "boolean" },
  "provision-auth": { type: "boolean" },
} });
const db = JSON.parse(readFileSync(new URL("../../db.json", import.meta.url), "utf8"));
const marker = DEMO_SEED_MARKER;
const quizVersions = db.contentVersions.filter(({ contentType }) => contentType === "quiz");
const decks = db.contentVersions.filter(({ contentType }) => contentType === "flash");
const versionById = new Map(db.contentVersions.map((version) => [version.id, version]));
const organById = new Map(db.organs.map((organ) => [organ.id, organ]));
const samples = [
  ["integumentary", "tissue.skin"], ["skeletal", "bone.cranium"], ["muscular", "muscle.biceps-brachii"],
  ["nervous", "organ.brain"], ["endocrine", "organ.pituitary"], ["circulatory", "organ.heart"],
  ["lymphatic", "structure.lymph-node"], ["respiratory", "organ.trachea"], ["digestive", "organ.stomach"],
  ["urinary", "organ.kidney"], ["reproductive", "organ.ovary"],
].map(([systemId, organId]) => {
  const system = db.bodySystems.find(({ id }) => id === systemId);
  const organ = organById.get(organId);
  if (!system || !organ || organ.systemId !== systemId) throw new Error("Invalid catalog fixture: " + organId);
  return { system, organ };
});
const extraQuizzes = samples.map(({ system, organ }, index) => {
  const id = "quiz.cloud.seed." + system.id;
  const selection = [organ, ...[1, 3, 6].map((offset) => samples[(index + offset) % samples.length].organ)];
  const shift = index % selection.length;
  const options = selection.slice(shift).concat(selection.slice(0, shift))
    .map((choice, position) => ({ id: String.fromCharCode(65 + position), label: choice.nameVi }));
  const questions = [{
    id: id + ".q1", kind: "choice", promptVi: "Cấu trúc nào thuộc " + system.nameVi.toLowerCase() + "?",
    options, correctOptionId: options.find(({ label }) => label === organ.nameVi).id,
    explanationVi: organ.nameVi + " thuộc " + system.nameVi.toLowerCase() + ". " + organ.descriptionVi,
  }];
  if (system.id === "circulatory") {
    const locations = ["organ.stomach", "organ.liver", "organ.heart", "organ.lung-right"];
    if (locations.some((key) => !svgRegionIds.has(key))) throw new Error("Missing SVG region");
    questions.push({
      id: id + ".svg", kind: "svg", promptVi: "Cấu trúc nào nằm giữa hai phổi và bơm máu?",
      options: locations.map((regionId, i) => ({
        id: String.fromCharCode(65 + i), regionId, label: organById.get(regionId).nameVi,
      })),
      correctOptionId: "C",
      explanationVi: "Tim nằm trong trung thất, giữa hai phổi. Tim bơm máu qua tuần hoàn phổi và tuần hoàn hệ thống.",
    });
  }
  return {
    id, publishedVersionId: id + ".v1",
    version: { id: id + ".v1", visibility: "students", state: "published", versionNumber: 1,
      title: "Luyện tập mẫu · " + system.nameVi, systemId: system.id, questions },
  };
});
const extraDeck = {
  id: "flash.cloud.seed.systems", publishedVersionId: "flash.cloud.seed.systems.v1",
  version: { id: "flash.cloud.seed.systems.v1", state: "published", visibility: "students", versionNumber: 1,
    title: "Ôn tập mẫu · 11 hệ cơ quan", cards: samples.map(({ system, organ }) => ({
      id: "flash.cloud.seed." + system.id, organId: organ.id,
      front: organ.nameVi + " thuộc hệ cơ quan nào?", back: system.nameVi + ". " + organ.descriptionVi,
    })) },
};

const cohort = buildClassroomFixtures(db, extraQuizzes, extraDeck);

const studyProgress = extraQuizzes.slice(0, 8).map(({ id, version }, index) => {
  const questions = version.questions;
  const details = questions.map(({ correctOptionId, explanationVi, structureId, ...question }) => ({
    question,
    selected: index % 3 === 0 ? question.options.find((o) => o.id !== correctOptionId).id : correctOptionId,
    correct: correctOptionId, explanation: explanationVi,
  }));
  const correct = details.filter((entry) => entry.correct === entry.selected).length;
  return {
    id: "quiz.study.seed." + (index + 1), quiz: id, version: version.id, title: version.title,
    system: version.systemId, days: 8 - index,
    answers: Object.fromEntries(details.map((entry) => [entry.question.id, entry.selected])),
    result: { score: Math.round(100 * correct / details.length), correct, total: details.length, details, synthetic: true },
  };
});

function packageContent(entries, extras, type) {
  return [...entries.map((entry) => ({ ...entry, version: versionById.get(entry.publishedVersionId) })), ...extras]
    .map(({ id, ownerId, ownerKey, version }) => {
      if (!version) throw new Error("Missing published version: " + id);
      const { state, title, visibility, classIds, systemId, organId, versionNumber } = version;
      const content = type === "quiz" ? { questions: version.questions } : { cards: version.cards };
      return {
        id, owner_id: ownerId || null, owner_key: ownerKey || null, version_id: version.id, version_number: versionNumber,
        title, state, visibility, class_ids: classIds || [], system_id: systemId || null, organ_id: organId || null,
        ...content,
      };
    });
}

function sqlJson(value) {
  return "'" + JSON.stringify(value).replaceAll("'", "''") + "'::jsonb";
}

function insertLibrary(table, type, source) {
  const column = type === "quiz" ? "questions" : "cards";
  return `
create temp table ${type}_seed on commit drop as
select entries.*, coalesce(d.profile_id, p.id, a.teacher) as resolved_owner
from jsonb_to_recordset(${sqlJson(source)}) as entries(
  id text, owner_id text, owner_key text, version_id text, version_number integer, title text, state text,
  visibility text, class_ids text[], system_id text, organ_id text, ${column} jsonb
)
cross join demo_actors a left join public.profiles p on p.id = entries.owner_id
left join demo_accounts d on d.actor_key = entries.owner_key;

insert into public.${table} (id, owner_id)
select id, resolved_owner from ${type}_seed on conflict (id) do nothing;

with inserted as (
  insert into public.content_versions (id, content_type, content_id, version_number, state, visibility,
    class_ids, title, system_id, organ_id, ${column}, metadata)
  select s.version_id, '${type}', s.id, s.version_number, s.state, s.visibility, s.class_ids, s.title,
    s.system_id, s.organ_id, s.${column}, '{"seed":"anatomar-cse122-cloud"}'::jsonb
  from ${type}_seed s join public.${table} p on p.id = s.id and p.owner_id = s.resolved_owner
  on conflict do nothing returning id, content_id
)
update public.${table} target set published_version_id = inserted.id
from inserted where target.id = inserted.content_id and target.published_version_id is null;
`;
}

function seedClassroomProgress() {
  return `
create temp table demo_classes on commit drop as
select x.*, d.profile_id as teacher_id from jsonb_to_recordset(${sqlJson(cohort.classrooms)})
  as x(id text, name text, join_code text, teacher_key text)
join demo_accounts d on d.actor_key = x.teacher_key and d.role = 'teacher';
insert into public.classes (id, name, teacher_id, join_code, created_at)
select id, name, teacher_id, join_code, now() - interval '45 days' from demo_classes
on conflict (id) do nothing;
do $$
begin
  if exists (select 1 from demo_classes d left join public.classes c on c.id = d.id
    where c.teacher_id is distinct from d.teacher_id) then
    raise exception 'A demo classroom belongs to a different account.';
  end if;
end $$;
insert into public.class_members (class_id, student_id, joined_at)
select x.class_id, d.profile_id, now() - interval '30 days'
from jsonb_to_recordset(${sqlJson(cohort.memberships)}) as x(class_id text, student_key text)
join demo_classes c on c.id = x.class_id
join demo_accounts d on d.actor_key = x.student_key and d.role = 'student'
on conflict do nothing;

create temp table demo_assignments on commit drop as
select x.* from jsonb_to_recordset(${sqlJson(cohort.assignments)}) as x(
  id text, class_id text, quiz_id text, version_id text, title text, status text, start_days integer, due_days integer
)
join demo_classes c on c.id = x.class_id
join public.content_versions v on v.id = x.version_id and v.content_id = x.quiz_id and v.content_type = 'quiz'
join public.quizzes q on q.id = v.content_id and q.archived_at is null
  and (v.visibility = 'students' or (q.owner_id = c.teacher_id and x.class_id = any(v.class_ids)));
insert into public.assignments (id, class_id, title, starts_at, assigned_at, due_at, status, created_at)
select id, class_id, title, now() + make_interval(days => start_days),
  now() + make_interval(days => start_days), now() + make_interval(days => due_days), status,
  now() + make_interval(days => start_days)
from demo_assignments on conflict (id) do nothing;
insert into public.assignment_items (id, assignment_id, item_type, kind, content_id, version_id,
  version_number, system_id, title)
select a.id || '.quiz', a.id, 'quiz', 'quiz', d.quiz_id, d.version_id, v.version_number, v.system_id, v.title
from demo_assignments d join public.assignments a on a.id = d.id and a.class_id = d.class_id
join public.content_versions v on v.id = d.version_id
on conflict (id) do nothing;

with planned as (
  select a.id || '.' || actor.profile_id as id, actor.profile_id as student_id, a.id as assignment_id,
    i.id as item_id, i.content_id, i.version_id, a.title, i.system_id, r.answers, r.result,
    a.starts_at + ((least(a.due_at, now()) - a.starts_at) * r.elapsed) as submitted_at
  from jsonb_to_recordset(${sqlJson(cohort.grades)}) as r(
    assignment_id text, student_key text, elapsed double precision, answers jsonb, result jsonb
  )
  join demo_accounts actor on actor.actor_key = r.student_key and actor.role = 'student'
  join demo_assignments d on d.id = r.assignment_id
  join public.assignments a on a.id = d.id and a.class_id = d.class_id and a.starts_at < least(a.due_at, now())
  join public.class_members member on member.class_id = a.class_id and member.student_id = actor.profile_id
  join public.assignment_items i on i.id = a.id || '.quiz' and i.assignment_id = a.id
    and i.content_id = d.quiz_id and i.version_id = d.version_id
), recorded as (
  insert into public.quiz_attempts (id, student_id, quiz_id, version_id, assignment_id, item_id,
    title, system_id, status, submitted_at, answers, result, created_at)
  select id, student_id, content_id, version_id, assignment_id, item_id, title, system_id,
    'submitted', submitted_at, answers, result, submitted_at
  from planned on conflict do nothing returning id, student_id, assignment_id, item_id, submitted_at
)
insert into public.assignment_progress (id, student_id, assignment_id, item_id, completed_at, created_at)
select id, student_id, assignment_id, item_id, submitted_at, submitted_at from recorded on conflict do nothing;

insert into public.quiz_attempts (id, student_id, quiz_id, version_id, title, system_id,
  status, submitted_at, answers, result, created_at)
select r.id, d.profile_id, q.id, v.id, v.title, v.system_id, 'submitted',
  now() - make_interval(days => r.days), r.answers, r.result, now() - make_interval(days => r.days)
from jsonb_to_recordset(${sqlJson(cohort.studyAttempts)}) as r(
  id text, student_key text, quiz_id text, version_id text, days integer, answers jsonb, result jsonb
)
join demo_accounts d on d.actor_key = r.student_key and d.role = 'student'
join public.quizzes q on q.id = r.quiz_id and q.archived_at is null
join public.content_versions v on v.id = r.version_id and v.content_id = q.id and v.content_type = 'quiz'
  and v.state in ('published', 'superseded') and v.visibility in ('public', 'students')
on conflict (id) do nothing;

insert into public.memorized_markers (id, student_id, organ_id, marked_at)
select r.id, actor.profile_id, organ.id, now() - make_interval(days => r.days)
from jsonb_to_recordset(${sqlJson(cohort.remembered)}) as r(
  id text, student_key text, organ_id text, days integer
)
join demo_accounts actor on actor.actor_key = r.student_key and actor.role = 'student'
join public.organs organ on organ.id = r.organ_id and organ.kind = 'organ'
on conflict do nothing;

insert into public.flashcard_reviews (
  id, student_id, group_id, version_id, title, system_id, status, card_ids, ratings, rated_at
)
select r.id, d.profile_id, g.id, v.id, v.title, v.system_id,
  case when cards.ids <@ array(select jsonb_object_keys(r.ratings)) then 'completed' else 'open' end,
  cards.ids, r.ratings, (
    select jsonb_object_agg(card_id, now() - make_interval(days => r.days))
    from jsonb_object_keys(r.ratings) as rated(card_id)
  )
from jsonb_to_recordset(${sqlJson(cohort.flashReviews)}) as r(
  id text, student_key text, group_id text, version_id text, days integer, ratings jsonb
)
join demo_accounts d on d.actor_key = r.student_key and d.role = 'student'
join public.flashcard_groups g on g.id = r.group_id and g.archived_at is null
join public.content_versions v on v.id = r.version_id and v.content_id = g.id and v.content_type = 'flash'
  and v.visibility in ('public', 'students')
cross join lateral (
  select array_agg(card->>'id' order by ordinal) as ids
  from jsonb_array_elements(v.cards) with ordinality as entries(card, ordinal)
) cards
where array(select jsonb_object_keys(r.ratings)) <@ cards.ids
on conflict do nothing;
`;
}

function seedSql() {
  const migratedAssignments = db.assignments.map(({ id, classId, title, description, startsAt, assignedAt, dueAt, status, items }) =>
    ({ id, class_id: classId, title, description, starts_at: startsAt, assigned_at: assignedAt, due_at: dueAt, status, items }));
  const originalClasses = db.classes.filter((group) => migratedAssignments.some((task) => task.class_id === group.id))
    .map(({ id, name, teacherId, joinCode, status }) => ({ id, name, teacher_id: teacherId, join_code: joinCode, status }));
  return `begin;
set local standard_conforming_strings = on;
select pg_advisory_xact_lock(hashtextextended('${marker}', 233));

-- Only tagged Auth users created by this seed are eligible for these demo roles.
create temp table demo_accounts on commit drop as
select r.key as actor_key, r.role, p.id as profile_id
from jsonb_to_recordset(${sqlJson(demoAccounts.map(({ key, email, role }) => ({ key, email, role })))})
  as r(key text, email text, role text)
join auth.users u on lower(u.email) = r.email and u.raw_app_meta_data->>'anatomar_seed' = '${marker}'
join public.profiles p on p.auth_user_id = u.id;
do $$
begin
  if (select count(distinct actor_key) from demo_accounts) <> ${demoAccounts.length}
    then raise exception 'Provision all ${demoAccounts.length} tagged demo Auth accounts first.'; end if;
  if exists (select 1 from public.profiles p join demo_accounts d on d.profile_id = p.id
    where not p.is_active or p.role not in ('teacher', 'student') or (d.role = 'student' and p.role <> 'student'))
    then raise exception 'A demo profile is inactive or has an unexpected role.'; end if;
end $$;
alter table demo_accounts add primary key (actor_key);
update public.profiles p set role = 'teacher'
from demo_accounts d where p.id = d.profile_id and d.role = 'teacher' and p.role = 'student';
create temp table demo_actors on commit drop as
select max(profile_id) filter (where actor_key = 'teacher-01') as teacher,
  max(profile_id) filter (where actor_key = 'student-01') as student from demo_accounts;
update public.organ_models set organ_id = 'organ.heart'
where id = 'asset.cloud.thorax' and organ_id is null and exists (select 1 from public.organs where id = 'organ.heart');

${insertLibrary("quizzes", "quiz", packageContent(db.quizzes, [...extraQuizzes, ...cohort.quizzes], "quiz"))}
${insertLibrary("flashcard_groups", "flash", packageContent(db.flashcardGroups, [extraDeck], "flash"))}

insert into public.classes (id, name, teacher_id, join_code, status)
select src.id, src.name, src.teacher_id, src.join_code, src.status
from jsonb_to_recordset(${sqlJson(originalClasses)})
  as src(id text, name text, teacher_id text, join_code text, status text)
join public.profiles p on p.id = src.teacher_id
on conflict (id) do nothing;

create temp table source_assignments on commit drop as
select * from jsonb_to_recordset(${sqlJson(migratedAssignments)}) as a(id text, class_id text,
  title text, description text, starts_at timestamptz, assigned_at timestamptz, due_at timestamptz, status text, items jsonb);
insert into public.assignments (id, class_id, title, description, starts_at, assigned_at, due_at, status)
select a.id, a.class_id, a.title, coalesce(a.description, ''), a.starts_at, a.assigned_at, a.due_at, a.status
from source_assignments a join public.classes c on c.id = a.class_id on conflict (id) do nothing;
insert into public.assignment_items (id, assignment_id, item_order, item_type, kind, content_id, version_id,
  version_number, system_id, system_ids, title, pages, minimum_score)
select item->>'id', a.id, n - 1, item->>'type', item->>'kind', item->>'contentId', item->>'versionId',
  (item->>'versionNumber')::integer, item->>'systemId',
  array(select jsonb_array_elements_text(coalesce(item->'systemIds', '[]'::jsonb))),
  item->>'title', item->>'pages', (item->>'minimumScore')::integer
from source_assignments a join public.assignments existing on existing.id = a.id and existing.class_id = a.class_id
cross join lateral jsonb_array_elements(a.items) with ordinality as i(item, n)
on conflict (id) do nothing;

insert into public.quiz_attempts (id, student_id, quiz_id, version_id, title, system_id, status, submitted_at, answers, result)
select r.id, a.student, r.quiz, r.version, r.title, r.system, 'submitted',
  now() - make_interval(days => r.days), r.answers, r.result
from jsonb_to_recordset(${sqlJson(studyProgress)}) as r(id text, quiz text, version text, title text,
  system text, days integer, answers jsonb, result jsonb)
cross join demo_actors a join public.quizzes q on q.id = r.quiz and q.owner_id = a.teacher
join public.content_versions v on v.id = r.version and v.content_id = q.id and v.version_number = 1
on conflict (id) do nothing;

${seedClassroomProgress()}
commit;
`;
}

async function provisionAuth() {
  const endpoint = URL.parse(process.env.SUPABASE_URL || "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const local = endpoint?.protocol === "http:" && ["localhost", "127.0.0.1"].includes(endpoint.hostname);
  if (!endpoint || endpoint.username || endpoint.password || endpoint.pathname !== "/" || endpoint.search ||
    !(local || (endpoint.protocol === "https:" && endpoint.hostname.endsWith(".supabase.co"))) || !key) {
    throw new Error("Set a trusted SUPABASE_URL and server-only SUPABASE_SERVICE_ROLE_KEY.");
  }
  const passwords = {
    teacher: process.env.ANATOMAR_DEMO_TEACHER_PASSWORD,
    student: process.env.ANATOMAR_DEMO_STUDENT_PASSWORD,
  };
  if (Object.values(passwords).some((password) => !password || password.length < 14)) {
    throw new Error("Set both private demo passwords (at least 14 characters).");
  }
  if (passwords.teacher === passwords.student) throw new Error("Use different passwords for each demo role.");
  async function admin(path, init = {}) {
    const res = await fetch(new URL("/auth/v1/admin/users" + path, endpoint), {
      ...init, headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" },
      redirect: "error", signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error("Supabase Auth admin request failed (HTTP " + res.status + ").");
    return res.json();
  }
  const targetEmails = new Set(demoAccounts.map(({ email }) => email));
  const targets = new Map();
  let ended = false;
  for (let page = 1; page <= 100; page++) {
    const { users } = await admin("?page=" + page + "&per_page=100");
    if (!Array.isArray(users)) throw new Error("Invalid Auth response.");
    for (const user of users) {
      const email = user.email?.toLowerCase();
      if (targetEmails.has(email)) targets.set(email, user);
    }
    if (users.length < 100) { ended = true; break; }
  }
  if (!ended && targets.size < demoAccounts.length) throw new Error("Could not finish checking Auth account names.");
  for (const { email } of demoAccounts) {
    if (targets.has(email) && targets.get(email).app_metadata?.anatomar_seed !== marker) {
      throw new Error("The demo email " + email + " is already managed outside this seed.");
    }
  }
  for (const { email, name, role, showcase } of demoAccounts) {
    if (!targets.has(email)) {
      const password = showcase ? passwords[role] : randomBytes(24).toString("base64url");
      await admin("", { method: "POST", body: JSON.stringify({
        email, password, email_confirm: true, user_metadata: { name }, app_metadata: { anatomar_seed: marker },
      }) });
    }
    console.log((targets.has(email) ? "Reused " : "Created ") + email);
  }
}

if (args["provision-auth"]) {
  if (args["dry-run"] || args.sql) throw new Error("Provision Auth separately from SQL generation.");
  await provisionAuth();
} else if (args.sql && !args["dry-run"]) {
  writeFileSync(args.sql, seedSql(), "utf8");
  console.log("Wrote " + args.sql);
} else {
  console.log(JSON.stringify({
    source: {
      quizzes: quizVersions.length, questions: quizVersions.reduce((n, version) => n + version.questions.length, 0),
      flashcardGroups: decks.length, flashcards: decks.reduce((n, version) => n + version.cards.length, 0),
      assignments: db.assignments.length, assignmentItems: db.assignments.flatMap((entry) => entry.items).length,
    },
    synthetic: {
      quizzes: extraQuizzes.length + cohort.quizzes.length,
      questions: [...extraQuizzes, ...cohort.quizzes].flatMap(({ version }) => version.questions).length,
      flashcardGroups: 1, flashcards: extraDeck.version.cards.length,
      teachers: demoAccounts.filter(({ role }) => role === "teacher").length,
      students: demoAccounts.filter(({ role }) => role === "student").length,
      classrooms: cohort.classrooms.length, memberships: cohort.memberships.length,
      studyAttempts: studyProgress.length + cohort.studyAttempts.length,
      assignments: cohort.assignments.length, gradedClassAttempts: cohort.grades.length,
      memorizedOrgans: cohort.remembered.length, flashcardReviews: cohort.flashReviews.length,
      authAccounts: demoAccounts.length,
    },
  }, null, 2));
}
