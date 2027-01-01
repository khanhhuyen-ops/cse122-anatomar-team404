import { request, restGet, restUpsert } from './http-client.js';

const rpc = (name, body = {}) => request('/rest/v1/rpc/' + name, { method: 'POST', body });

export const teacherMaterials = () => rpc('cloud_teacher_materials');
export async function publishedAtlasLessons(kind, system, organ = null) {
  try {
    const lessons = await rpc('cloud_published_atlas_lessons', { p_kind: kind, p_system: system, p_organ: organ });
    return Array.isArray(lessons) ? { lessons, unavailable: false } : { lessons: [], unavailable: true };
  } catch (error) {
    if (error.status === 401 || error.status === 403) throw error;
    return { lessons: [], unavailable: true };
  }
}
export const saveAtlasLesson = (kind, id, revision, fields, send) => rpc('cloud_save_atlas_lesson', {
  p_kind: kind, p_id: id, p_previous: revision ?? null, p_fields: fields, p_send: send,
});
export const changeMaterial = (entry, action, copy = null) => rpc('cloud_material_action', {
  p_kind: entry.kind, p_id: entry.id, p_version: entry.version.id, p_previous: entry.version.updated_at,
  p_action: action, p_copy: copy,
});
export const organCopyTargets = (entry) => rpc('cloud_organ_copy_targets', {
  p_id: entry.id, p_version: entry.version.id,
});
export const copyOrganLesson = (entry, target, copy) => rpc('cloud_copy_organ_lesson', {
  p_id: entry.id, p_version: entry.version.id, p_previous: entry.version.updated_at,
  p_target: target, p_copy: copy,
});

export async function teachingViewPreset(teacher, lesson) {
  const [entry] = await restGet("teaching_view_presets", {
    select: "preset", eq: { teacher_id: teacher, lesson_key: lesson }, limit: 1,
  }, { useCache: false });
  return entry?.preset;
}

export function saveTeachingView(teacher, lesson, preset) {
  return restUpsert("teaching_view_presets", {
    teacher_id: teacher, lesson_key: lesson, preset,
  }, "teacher_id,lesson_key", { prefer: "resolution=merge-duplicates,return=minimal" });
}
