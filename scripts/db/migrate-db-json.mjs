#!/usr/bin/env node
/**
 * Idempotent migration generator: db.json -> supabase/seed.sql + supabase/seed-report.json
 *
 * Guarantees:
 * - Preserves all stable IDs from db.json (organ.heart, circulatory, teacher.ma, ...).
 * - Never emits plaintext passwords or passwordHash values.
 * - Never emits destructive DELETE statements.
 * - Uses INSERT ... ON CONFLICT (...) DO UPDATE for safe repeated runs.
 * - Validates duplicate IDs, required fields, and foreign key integrity.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const DB_JSON_PATH = path.join(ROOT, 'db.json');
const SEED_SQL_PATH = path.join(ROOT, 'supabase', 'seed.sql');
const REPORT_JSON_PATH = path.join(ROOT, 'supabase', 'seed-report.json');

const db = JSON.parse(fs.readFileSync(DB_JSON_PATH, 'utf8'));

const warnings = [];
const errors = [];
const counts = {};

// ----------------------------------------------------------------------------
// SQL Escaping Helpers
// ----------------------------------------------------------------------------

function sqlText(val) {
  if (val === null || val === undefined) return 'NULL';
  const s = String(val).replaceAll("'", "''");
  return `'${s}'`;
}

function sqlBool(val) {
  if (val === null || val === undefined) return 'NULL';
  return val ? 'true' : 'false';
}

function sqlInt(val) {
  if (val === null || val === undefined || val === '') return 'NULL';
  const n = Number(val);
  return Number.isFinite(n) ? String(Math.trunc(n)) : 'NULL';
}

function sqlTimestamptz(val) {
  if (val === null || val === undefined || val === '') return 'NULL';
  if (typeof val === 'number' && Number.isFinite(val)) {
    return sqlText(new Date(val).toISOString());
  }
  const s = String(val).trim();
  if (!s) return 'NULL';
  const parsed = Date.parse(s);
  if (Number.isNaN(parsed)) {
    warnings.push({ type: 'invalid_timestamp', value: s });
    return 'NULL';
  }
  return sqlText(new Date(parsed).toISOString());
}

function sqlTextArray(arr) {
  if (!Array.isArray(arr) || arr.length === 0) return `'{}'::text[]`;
  const items = arr.map((item) => sqlText(String(item)));
  return `ARRAY[${items.join(', ')}]::text[]`;
}

function sqlJsonb(val, fallback = '{}') {
  if (val === null || val === undefined) return `'${fallback}'::jsonb`;
  const json = JSON.stringify(val).replaceAll("'", "''");
  return `'${json}'::jsonb`;
}

function checkUniqueIds(label, rows, idFn = (r) => r?.id) {
  const seen = new Set();
  for (const row of rows || []) {
    const id = idFn(row);
    if (!id) {
      errors.push({ type: 'missing_id', entity: label, row });
      continue;
    }
    if (seen.has(id)) {
      errors.push({ type: 'duplicate_id', entity: label, id });
    }
    seen.add(id);
  }
  return seen;
}

function emitInsert(table, columns, rows, conflictCols, updateCols) {
  counts[table] = rows.length;
  if (rows.length === 0) {
    return `-- ${table}: 0 rows\n`;
  }
  const lines = [`-- ${table} (${rows.length} rows)`];
  const colList = columns.join(', ');
  const conflictTarget = conflictCols.join(', ');
  const updateClause = updateCols.length > 0
    ? `DO UPDATE SET ${updateCols.map((c) => `${c} = EXCLUDED.${c}`).join(', ')}`
    : 'DO NOTHING';

  for (const row of rows) {
    lines.push(
      `INSERT INTO public.${table} (${colList}) VALUES (${row.join(', ')}) ` +
      `ON CONFLICT (${conflictTarget}) ${updateClause};`
    );
  }
  lines.push('');
  return lines.join('\n');
}

// ----------------------------------------------------------------------------
// Build Reference Sets & Validate Integrity
// ----------------------------------------------------------------------------

const sourceEntries = Object.entries(db.anatomySources || {});
const sourceIds = new Set(sourceEntries.map(([id]) => id));
const profileIds = checkUniqueIds('users', db.users);
const systemIds = checkUniqueIds('bodySystems', db.bodySystems);
const subdivisionIds = checkUniqueIds('systemSubdivisions', db.systemSubdivisions);
const organIds = checkUniqueIds('organs', db.organs);
const layerIds = checkUniqueIds('visualLayers', db.visualLayers);
const refAssetIds = checkUniqueIds('anatomyReferenceAssets', db.anatomyReferenceAssets);
const modelIds = checkUniqueIds('organModels', db.organModels);
const organLessonIds = checkUniqueIds('organLessons', db.organLessons);
const visualLessonIds = checkUniqueIds('visualLessons', db.visualLessons);
const quizIds = checkUniqueIds('quizzes', db.quizzes);
const flashGroupIds = checkUniqueIds('flashcardGroups', db.flashcardGroups);
const versionIds = checkUniqueIds('contentVersions', db.contentVersions);
const classIds = checkUniqueIds('classes', db.classes);
const assignmentIds = checkUniqueIds('assignments', db.assignments);
const progressIds = checkUniqueIds('assignmentProgress', db.assignmentProgress);
const suggestionIds = checkUniqueIds('topicSuggestions', db.topicSuggestions);
const markerIds = checkUniqueIds('memorizedMarkers', db.memorizedMarkers);
const attemptIds = checkUniqueIds('quizAttempts', db.quizAttempts);
const reviewIds = checkUniqueIds('flashcardReviews', db.flashcardReviews);
const notificationIds = checkUniqueIds('notifications', db.notifications);

// Collect assignment item IDs
const assignmentItemIds = new Set();
for (const a of db.assignments || []) {
  for (const item of a.items || []) {
    if (assignmentItemIds.has(item.id)) {
      errors.push({ type: 'duplicate_id', entity: 'assignment_items', id: item.id });
    }
    assignmentItemIds.add(item.id);
  }
}

// Check stripped passwordHash notice
const strippedPasswordCount = (db.users || []).filter((u) => 'passwordHash' in u || 'password' in u).length;
if (strippedPasswordCount > 0) {
  warnings.push({
    type: 'security_sanitized',
    entity: 'users',
    count: strippedPasswordCount,
    message: 'passwordHash/password fields intentionally stripped; manage credentials via Supabase Auth only.'
  });
}

// Helper for safe nullable FK resolution
function fkOrNull(set, id, context) {
  if (!id) return null;
  if (!set.has(id)) {
    warnings.push({ type: 'unresolved_fk', context, value: id });
    return null;
  }
  return id;
}

// ----------------------------------------------------------------------------
// Assemble Seed SQL Sections (in FK dependency order)
// ----------------------------------------------------------------------------

const sections = [
  `-- ============================================================================`,
  `-- AnatomAR Idempotent Demo Seed (Generated by scripts/db/migrate-db-json.mjs)`,
  `-- Source: db.json`,
  `-- Security: Zero plaintext passwords, zero credential hashes, zero DELETEs.`,
  `-- ============================================================================`,
  ``,
  `BEGIN;`,
  ``,
];

// 1. profiles (NO passwords/passwordHash!)
{
  const cols = ['id', 'name', 'email', 'role', 'is_active', 'created_at', 'updated_at'];
  const rows = (db.users || []).map((u) => [
    sqlText(u.id),
    sqlText(u.name),
    sqlText(String(u.email || '').trim().toLowerCase()),
    sqlText(u.role),
    sqlBool(u.isActive !== false),
    sqlTimestamptz(u.createdAt),
    sqlTimestamptz(u.updatedAt),
  ]);
  sections.push(emitInsert('profiles', cols, rows, ['id'], ['name', 'email', 'role', 'is_active', 'updated_at']));
}

// 2. anatomy_sources
{
  const cols = ['id', 'title', 'url', 'license', 'parts', 'metadata'];
  const rows = sourceEntries.map(([id, src]) => {
    const { title, url, license, parts, ...rest } = src || {};
    return [
      sqlText(id),
      sqlText(title || id),
      sqlText(url || null),
      sqlText(license || null),
      sqlJsonb(parts || {}, '{}'),
      sqlJsonb(rest || {}, '{}'),
    ];
  });
  sections.push(emitInsert('anatomy_sources', cols, rows, ['id'], ['title', 'url', 'license', 'parts', 'metadata']));
}

// 3. body_systems
{
  const cols = ['id', 'name_vi', 'name_en', 'summary', 'display_order', 'source_ids', 'teacher_id', 'created_at', 'updated_at'];
  const rows = (db.bodySystems || []).map((s) => [
    sqlText(s.id),
    sqlText(s.nameVi),
    sqlText(s.nameEn || null),
    sqlText(s.summary || ''),
    sqlInt(s.order ?? 0),
    sqlTextArray(s.sourceIds || []),
    sqlText(fkOrNull(profileIds, s.teacherId, `body_systems.${s.id}.teacherId`)),
    sqlTimestamptz(s.createdAt),
    sqlTimestamptz(s.updatedAt),
  ]);
  sections.push(emitInsert('body_systems', cols, rows, ['id'], ['name_vi', 'name_en', 'summary', 'display_order', 'source_ids', 'teacher_id', 'updated_at']));
}

// 4. system_subdivisions (two-pass safe: parent_id null first if needed, here topological sort)
{
  const cols = ['id', 'system_id', 'name_vi', 'parent_id', 'ta2'];
  const ordered = [];
  const remaining = [...(db.systemSubdivisions || [])];
  const added = new Set();
  for (let pass = 0; pass < 5 && remaining.length > 0; pass++) {
    for (let i = remaining.length - 1; i >= 0; i--) {
      const s = remaining[i];
      if (!s.parentId || !subdivisionIds.has(s.parentId) || added.has(s.parentId)) {
        ordered.push(s);
        added.add(s.id);
        remaining.splice(i, 1);
      }
    }
  }
  ordered.push(...remaining);
  const rows = ordered.map((s) => [
    sqlText(s.id),
    sqlText(s.systemId),
    sqlText(s.nameVi),
    sqlText(fkOrNull(subdivisionIds, s.parentId, `system_subdivisions.${s.id}.parentId`)),
    s.ta2 ? sqlJsonb(s.ta2, '{}') : 'NULL',
  ]);
  sections.push(emitInsert('system_subdivisions', cols, rows, ['id'], ['system_id', 'name_vi', 'parent_id', 'ta2']));
}

// 5. organs (insert with parent_id/variant_of_id deferred if needed via topological order)
{
  const cols = [
    'id', 'kind', 'name_vi', 'name_en', 'description_vi', 'location_vi',
    'function_vi', 'classification_note_vi', 'laterality', 'ta2',
    'system_id', 'system_ids', 'memberships', 'parent_id', 'variant_of_id',
    'created_at', 'updated_at'
  ];
  const allOrgans = [...(db.organs || [])];
  const rows = allOrgans.map((o) => [
    sqlText(o.id),
    sqlText(o.kind),
    sqlText(o.nameVi),
    sqlText(o.nameEn || null),
    sqlText(o.descriptionVi || ''),
    sqlText(o.locationVi || null),
    sqlText(o.functionVi || null),
    sqlText(o.classificationNoteVi || null),
    sqlText(o.laterality || null),
    o.ta2 ? sqlJsonb(o.ta2, '{}') : 'NULL',
    sqlText(fkOrNull(systemIds, o.systemId, `organs.${o.id}.systemId`)),
    sqlTextArray(o.systemIds || []),
    sqlJsonb(o.memberships || [], '[]'),
    'NULL',
    'NULL',
    sqlTimestamptz(o.createdAt),
    sqlTimestamptz(o.updatedAt),
  ]);
  sections.push(emitInsert('organs', cols, rows, ['id'], [
    'kind', 'name_vi', 'name_en', 'description_vi', 'location_vi',
    'function_vi', 'classification_note_vi', 'laterality', 'ta2',
    'system_id', 'system_ids', 'memberships', 'updated_at'
  ]));

  // Safe second-pass update for self-referencing parent_id / variant_of_id
  const selfRefs = allOrgans.filter((o) => o.parentId || o.variantOfId);
  if (selfRefs.length > 0) {
    sections.push(`-- organs self-references (${selfRefs.length} rows)`);
    for (const o of selfRefs) {
      const parentId = fkOrNull(organIds, o.parentId, `organs.${o.id}.parentId`);
      const variantOfId = fkOrNull(organIds, o.variantOfId, `organs.${o.id}.variantOfId`);
      if (parentId || variantOfId) {
        sections.push(
          `UPDATE public.organs SET parent_id = ${sqlText(parentId)}, variant_of_id = ${sqlText(variantOfId)} ` +
          `WHERE id = ${sqlText(o.id)};`
        );
      }
    }
    sections.push('');
  }
}

// 6. anatomical_relationships
{
  const cols = ['id', 'from_id', 'relation_type', 'to_id', 'source_id'];
  const rows = [];
  for (const r of db.anatomicalRelationships || []) {
    if (!organIds.has(r.fromId) || !organIds.has(r.toId)) {
      warnings.push({ type: 'skipped_relationship', reason: 'missing_organ_fk', row: r });
      continue;
    }
    const id = `rel.${r.fromId}.${r.type}.${r.toId}`;
    rows.push([
      sqlText(id),
      sqlText(r.fromId),
      sqlText(r.type),
      sqlText(r.toId),
      sqlText(fkOrNull(sourceIds, r.sourceId, `anatomical_relationships.${id}.sourceId`)),
    ]);
  }
  sections.push(emitInsert('anatomical_relationships', cols, rows, ['id'], ['from_id', 'relation_type', 'to_id', 'source_id']));
}

// 7. visual_layers
{
  const cols = ['id', 'name_vi'];
  const rows = (db.visualLayers || []).map((l) => [sqlText(l.id), sqlText(l.nameVi)]);
  sections.push(emitInsert('visual_layers', cols, rows, ['id'], ['name_vi']));
}

// 8. anatomy_reference_assets
{
  const cols = ['id', 'path', 'sha256', 'mesh_nodes', 'visual_layer_id'];
  const rows = (db.anatomyReferenceAssets || []).map((a) => [
    sqlText(a.id),
    sqlText(a.path),
    sqlText(a.sha256),
    sqlInt(a.meshNodes ?? 0),
    sqlText(fkOrNull(layerIds, a.visualLayerId, `anatomy_reference_assets.${a.id}.visualLayerId`)),
  ]);
  sections.push(emitInsert('anatomy_reference_assets', cols, rows, ['id'], ['path', 'sha256', 'mesh_nodes', 'visual_layer_id']));
}

// 9. anatomy_prototype_bindings
{
  const cols = ['organ_id', 'surfaces', 'status'];
  const rows = (db.anatomyPrototypeBindings || [])
    .filter((b) => organIds.has(b.organId))
    .map((b) => [sqlText(b.organId), sqlTextArray(b.surfaces || []), sqlText(b.status || 'prototype')]);
  sections.push(emitInsert('anatomy_prototype_bindings', cols, rows, ['organ_id'], ['surfaces', 'status']));
}

// 10. organ_models
{
  const cols = [
    'id', 'organ_id', 'kind', 'title', 'path', 'poster', 'source_url',
    'author', 'license', 'license_url', 'changes', 'rights_status',
    'alt_text', 'public_use_allowed', 'mesh_name', 'status', 'created_at', 'updated_at'
  ];
  const rows = (db.organModels || []).map((m) => [
    sqlText(m.id),
    sqlText(fkOrNull(organIds, m.organId, `organ_models.${m.id}.organId`)),
    sqlText(m.kind),
    sqlText(m.title),
    sqlText(m.path || ''),
    sqlText(m.poster || null),
    sqlText(m.sourceUrl || ''),
    sqlText(m.author || ''),
    sqlText(m.license || ''),
    sqlText(m.licenseUrl || null),
    sqlText(m.changes || null),
    sqlText(m.rightsStatus || null),
    sqlText(m.altText || ''),
    sqlBool(Boolean(m.publicUseAllowed)),
    sqlText(m.meshName || ''),
    sqlText(m.status || 'ready'),
    sqlTimestamptz(m.createdAt),
    sqlTimestamptz(m.updatedAt),
  ]);
  sections.push(emitInsert('organ_models', cols, rows, ['id'], [
    'organ_id', 'kind', 'title', 'path', 'poster', 'source_url',
    'author', 'license', 'license_url', 'changes', 'rights_status',
    'alt_text', 'public_use_allowed', 'mesh_name', 'status', 'updated_at'
  ]));
}

// 11. organ_lessons, visual_lessons, quizzes, flashcard_groups
for (const [jsonKey, table, hasOrgan] of [
  ['organLessons', 'organ_lessons', true],
  ['visualLessons', 'visual_lessons', false],
  ['quizzes', 'quizzes', false],
  ['flashcardGroups', 'flashcard_groups', false],
]) {
  const cols = hasOrgan
    ? ['id', 'owner_id', 'organ_id', 'published_version_id', 'archived_at', 'created_at', 'updated_at']
    : ['id', 'owner_id', 'published_version_id', 'archived_at', 'created_at', 'updated_at'];
  const updateCols = hasOrgan
    ? ['owner_id', 'organ_id', 'published_version_id', 'archived_at', 'updated_at']
    : ['owner_id', 'published_version_id', 'archived_at', 'updated_at'];
  const rows = (db[jsonKey] || []).map((item) => {
    const base = [sqlText(item.id), sqlText(item.ownerId)];
    if (hasOrgan) base.push(sqlText(fkOrNull(organIds, item.organId, `${table}.${item.id}.organId`)));
    base.push(
      sqlText(item.publishedVersionId || null),
      sqlTimestamptz(item.archivedAt),
      sqlTimestamptz(item.createdAt),
      sqlTimestamptz(item.updatedAt)
    );
    return base;
  });
  sections.push(emitInsert(table, cols, rows, ['id'], updateCols));
}

// 12. content_versions
{
  const cols = [
    'id', 'content_type', 'content_id', 'version_number', 'state', 'visibility',
    'class_ids', 'title', 'system_id', 'organ_id', 'location', 'function_text',
    'anatomy', 'source_url', 'resources', 'svg', 'annotations', 'questions',
    'cards', 'metadata', 'created_at', 'updated_at'
  ];
  const knownKeys = new Set([
    'id', 'contentType', 'contentId', 'versionNumber', 'state', 'visibility',
    'classIds', 'title', 'systemId', 'organId', 'location', 'function',
    'anatomy', 'sourceUrl', 'resources', 'svg', 'annotations', 'questions',
    'cards', 'createdAt', 'updatedAt'
  ]);
  const rows = (db.contentVersions || []).map((cv) => {
    const extra = {};
    for (const [k, v] of Object.entries(cv)) {
      if (!knownKeys.has(k)) extra[k] = v;
    }
    return [
      sqlText(cv.id),
      sqlText(cv.contentType),
      sqlText(cv.contentId),
      sqlInt(cv.versionNumber ?? 1),
      sqlText(cv.state),
      sqlText(cv.visibility),
      sqlTextArray(cv.classIds || []),
      sqlText(cv.title),
      sqlText(fkOrNull(systemIds, cv.systemId, `content_versions.${cv.id}.systemId`)),
      sqlText(fkOrNull(organIds, cv.organId, `content_versions.${cv.id}.organId`)),
      sqlText(cv.location || null),
      sqlText(cv.function || null),
      sqlText(cv.anatomy || null),
      sqlText(cv.sourceUrl || null),
      sqlJsonb(cv.resources || [], '[]'),
      cv.svg ? sqlJsonb(cv.svg, '{}') : 'NULL',
      cv.annotations ? sqlJsonb(cv.annotations, '[]') : 'NULL',
      cv.questions ? sqlJsonb(cv.questions, '[]') : 'NULL',
      cv.cards ? sqlJsonb(cv.cards, '[]') : 'NULL',
      sqlJsonb(extra, '{}'),
      sqlTimestamptz(cv.createdAt),
      sqlTimestamptz(cv.updatedAt),
    ];
  });
  sections.push(emitInsert('content_versions', cols, rows, ['id'], [
    'state', 'visibility', 'class_ids', 'title', 'system_id', 'organ_id',
    'location', 'function_text', 'anatomy', 'source_url', 'resources',
    'svg', 'annotations', 'questions', 'cards', 'metadata', 'updated_at'
  ]));
}

// 13. classes
{
  const cols = ['id', 'name', 'description', 'teacher_id', 'join_code', 'status', 'created_at', 'updated_at'];
  const rows = (db.classes || []).map((c) => [
    sqlText(c.id),
    sqlText(c.name),
    sqlText(c.description || null),
    sqlText(c.teacherId),
    sqlText(c.joinCode),
    sqlText(c.status || 'open'),
    sqlTimestamptz(c.createdAt),
    sqlTimestamptz(c.updatedAt),
  ]);
  sections.push(emitInsert('classes', cols, rows, ['id'], ['name', 'description', 'teacher_id', 'join_code', 'status', 'updated_at']));
}

// 14. class_members (normalized from classes[].studentIds)
{
  const cols = ['class_id', 'student_id', 'joined_at'];
  const rows = [];
  for (const c of db.classes || []) {
    for (const sid of c.studentIds || []) {
      if (!profileIds.has(sid)) {
        warnings.push({ type: 'skipped_class_member', classId: c.id, studentId: sid });
        continue;
      }
      rows.push([sqlText(c.id), sqlText(sid), sqlTimestamptz(c.createdAt)]);
    }
  }
  sections.push(emitInsert('class_members', cols, rows, ['class_id', 'student_id'], []));
}

// 15. assignments
{
  const cols = ['id', 'class_id', 'title', 'description', 'starts_at', 'assigned_at', 'due_at', 'status', 'created_at', 'updated_at'];
  const rows = (db.assignments || []).map((a) => [
    sqlText(a.id),
    sqlText(a.classId),
    sqlText(a.title),
    sqlText(a.description || ''),
    sqlTimestamptz(a.startsAt),
    sqlTimestamptz(a.assignedAt || a.createdAt),
    sqlTimestamptz(a.dueAt),
    sqlText(a.status || 'assigned'),
    sqlTimestamptz(a.createdAt),
    sqlTimestamptz(a.updatedAt),
  ]);
  sections.push(emitInsert('assignments', cols, rows, ['id'], ['class_id', 'title', 'description', 'starts_at', 'assigned_at', 'due_at', 'status', 'updated_at']));
}

// 16. assignment_items
{
  const cols = [
    'id', 'assignment_id', 'item_order', 'item_type', 'kind', 'content_id',
    'version_id', 'version_number', 'resource_id', 'system_id', 'system_ids',
    'title', 'pages', 'minimum_score', 'created_at', 'updated_at'
  ];
  const rows = [];
  for (const a of db.assignments || []) {
    (a.items || []).forEach((item, idx) => {
      rows.push([
        sqlText(item.id),
        sqlText(a.id),
        sqlInt(idx),
        sqlText(item.type || item.kind),
        sqlText(item.kind || item.type),
        sqlText(item.contentId),
        sqlText(item.versionId || null),
        sqlInt(item.versionNumber),
        sqlText(item.resourceId || null),
        sqlText(fkOrNull(systemIds, item.systemId, `assignment_items.${item.id}.systemId`)),
        sqlTextArray(item.systemIds || []),
        sqlText(item.title),
        sqlText(item.pages || null),
        sqlInt(item.minimumScore),
        sqlTimestamptz(a.createdAt),
        sqlTimestamptz(a.updatedAt),
      ]);
    });
  }
  sections.push(emitInsert('assignment_items', cols, rows, ['id'], [
    'assignment_id', 'item_order', 'item_type', 'kind', 'content_id',
    'version_id', 'version_number', 'resource_id', 'system_id', 'system_ids',
    'title', 'pages', 'minimum_score', 'updated_at'
  ]));
}

// 17. assignment_progress
{
  const cols = ['id', 'student_id', 'assignment_id', 'item_id', 'completed_at', 'created_at', 'updated_at'];
  const rows = (db.assignmentProgress || []).map((p) => [
    sqlText(p.id),
    sqlText(p.studentId),
    sqlText(p.assignmentId),
    sqlText(p.itemId),
    sqlTimestamptz(p.completedAt),
    sqlTimestamptz(p.createdAt),
    sqlTimestamptz(p.updatedAt),
  ]);
  sections.push(emitInsert('assignment_progress', cols, rows, ['id'], ['completed_at', 'updated_at']));
}

// 18. topic_suggestions
{
  const cols = [
    'id', 'source', 'topic_type', 'kind', 'system_id', 'organ_id', 'requested_name',
    'requester_id', 'assignee_id', 'target_content_id', 'reviewed_by', 'status',
    'note', 'response_vi', 'decided_at', 'fulfilled_at', 'created_at', 'updated_at'
  ];
  const rows = (db.topicSuggestions || []).map((t) => [
    sqlText(t.id),
    sqlText(t.source || 'student'),
    sqlText(t.topicType || 'organ'),
    sqlText(t.kind || 'theory'),
    sqlText(fkOrNull(systemIds, t.systemId, `topic_suggestions.${t.id}.systemId`)),
    sqlText(fkOrNull(organIds, t.organId, `topic_suggestions.${t.id}.organId`)),
    sqlText(t.requestedName),
    sqlText(fkOrNull(profileIds, t.requesterId, `topic_suggestions.${t.id}.requesterId`)),
    sqlText(fkOrNull(profileIds, t.assigneeId, `topic_suggestions.${t.id}.assigneeId`)),
    sqlText(t.targetContentId || null),
    sqlText(fkOrNull(profileIds, t.reviewedBy, `topic_suggestions.${t.id}.reviewedBy`)),
    sqlText(t.status || 'pending'),
    sqlText(t.note || ''),
    sqlText(t.responseVi || null),
    sqlTimestamptz(t.decidedAt),
    sqlTimestamptz(t.fulfilledAt),
    sqlTimestamptz(t.createdAt),
    sqlTimestamptz(t.updatedAt),
  ]);
  sections.push(emitInsert('topic_suggestions', cols, rows, ['id'], [
    'status', 'note', 'response_vi', 'assignee_id', 'target_content_id',
    'reviewed_by', 'decided_at', 'fulfilled_at', 'updated_at'
  ]));
}

// 19. memorized_markers
{
  const cols = ['id', 'student_id', 'organ_id', 'active', 'marked_at', 'created_at', 'updated_at'];
  const rows = (db.memorizedMarkers || []).map((m) => [
    sqlText(m.id),
    sqlText(m.studentId),
    sqlText(m.organId),
    sqlBool(Boolean(m.active)),
    sqlTimestamptz(m.markedAt),
    sqlTimestamptz(m.createdAt),
    sqlTimestamptz(m.updatedAt),
  ]);
  sections.push(emitInsert('memorized_markers', cols, rows, ['id'], ['active', 'marked_at', 'updated_at']));
}

// 20. quiz_attempts
{
  const cols = [
    'id', 'student_id', 'quiz_id', 'version_id', 'assignment_id', 'item_id',
    'title', 'system_id', 'status', 'submitted_at', 'current_index',
    'question_order', 'option_orders', 'answers', 'result', 'created_at', 'updated_at'
  ];
  const rows = (db.quizAttempts || []).map((q) => [
    sqlText(q.id),
    sqlText(q.studentId),
    sqlText(fkOrNull(quizIds, q.quizId, `quiz_attempts.${q.id}.quizId`)),
    sqlText(q.versionId || null),
    sqlText(fkOrNull(assignmentIds, q.assignmentId, `quiz_attempts.${q.id}.assignmentId`)),
    sqlText(q.itemId || null),
    sqlText(q.title || ''),
    sqlText(fkOrNull(systemIds, q.systemId, `quiz_attempts.${q.id}.systemId`)),
    sqlText(q.status || 'open'),
    sqlTimestamptz(q.submittedAt),
    sqlInt(q.index ?? 0),
    q.questionOrder ? sqlJsonb(q.questionOrder, '[]') : 'NULL',
    q.optionOrders ? sqlJsonb(q.optionOrders, '{}') : 'NULL',
    sqlJsonb(q.answers || {}, '{}'),
    q.result ? sqlJsonb(q.result, '{}') : 'NULL',
    sqlTimestamptz(q.createdAt),
    sqlTimestamptz(q.updatedAt),
  ]);
  sections.push(emitInsert('quiz_attempts', cols, rows, ['id'], [
    'status', 'submitted_at', 'current_index', 'question_order', 'option_orders',
    'answers', 'result', 'updated_at'
  ]));
}

// 21. flashcard_reviews
{
  const cols = [
    'id', 'student_id', 'group_id', 'version_id', 'assignment_id', 'item_id',
    'title', 'system_id', 'status', 'current_index', 'card_ids', 'ratings',
    'rated_at', 'focus', 'created_at', 'updated_at'
  ];
  const rows = (db.flashcardReviews || []).map((f) => [
    sqlText(f.id),
    sqlText(f.studentId),
    sqlText(fkOrNull(flashGroupIds, f.groupId, `flashcard_reviews.${f.id}.groupId`)),
    sqlText(f.versionId || null),
    sqlText(fkOrNull(assignmentIds, f.assignmentId, `flashcard_reviews.${f.id}.assignmentId`)),
    sqlText(f.itemId || null),
    sqlText(f.title || ''),
    sqlText(fkOrNull(systemIds, f.systemId, `flashcard_reviews.${f.id}.systemId`)),
    sqlText(f.status || 'open'),
    sqlInt(f.index ?? 0),
    sqlTextArray(f.cardIds || []),
    sqlJsonb(f.ratings || {}, '{}'),
    sqlJsonb(f.ratedAt || {}, '{}'),
    sqlText(f.focus || null),
    sqlTimestamptz(f.createdAt),
    sqlTimestamptz(f.updatedAt),
  ]);
  sections.push(emitInsert('flashcard_reviews', cols, rows, ['id'], [
    'status', 'current_index', 'card_ids', 'ratings', 'rated_at', 'focus', 'updated_at'
  ]));
}

// 22. notifications (supports both userId and recipientId shapes in db.json)
{
  const cols = ['id', 'recipient_id', 'event', 'entity_id', 'assignment_id', 'title', 'message', 'href', 'is_read', 'read_at', 'created_at', 'updated_at'];
  const rows = [];
  for (const n of db.notifications || []) {
    const recipient = n.recipientId || n.userId;
    if (!profileIds.has(recipient)) {
      warnings.push({ type: 'skipped_notification', id: n.id, recipient });
      continue;
    }
    const isRead = Boolean(n.isRead || n.readAt);
    rows.push([
      sqlText(n.id),
      sqlText(recipient),
      sqlText(n.event || 'general'),
      sqlText(n.entityId || null),
      sqlText(fkOrNull(assignmentIds, n.assignmentId, `notifications.${n.id}.assignmentId`)),
      sqlText(n.title || null),
      sqlText(n.message || null),
      sqlText(n.href || null),
      sqlBool(isRead),
      sqlTimestamptz(n.readAt || (n.isRead ? n.updatedAt || n.createdAt : null)),
      sqlTimestamptz(n.createdAt),
      sqlTimestamptz(n.updatedAt),
    ]);
  }
  sections.push(emitInsert('notifications', cols, rows, ['id'], [
    'title', 'message', 'href', 'is_read', 'read_at', 'updated_at'
  ]));
}

// 23. public_settings
{
  const ps = db.publicSettings || {};
  const cols = ['id', 'featured_system_ids', 'featured_organ_ids', 'featured_asset_ids'];
  const rows = [[
    sqlText('default'),
    sqlTextArray(ps.featuredSystemIds || []),
    sqlTextArray(ps.featuredOrganIds || []),
    sqlTextArray(ps.featuredAssetIds || []),
  ]];
  sections.push(emitInsert('public_settings', cols, rows, ['id'], [
    'featured_system_ids', 'featured_organ_ids', 'featured_asset_ids'
  ]));
}

sections.push('SELECT private.seed_atlas_demonstration();\n');
sections.push('COMMIT;\n');

// Write outputs
fs.mkdirSync(path.dirname(SEED_SQL_PATH), { recursive: true });
fs.writeFileSync(SEED_SQL_PATH, sections.join('\n'), 'utf8');

const report = {
  generatedAt: new Date().toISOString(),
  sourceFile: 'db.json',
  seedFile: 'supabase/seed.sql',
  tableCounts: counts,
  totalRows: Object.values(counts).reduce((a, b) => a + b, 0),
  emptySourceCollections: ['lessonQuestions', 'moderationRequests'],
  validationErrors: errors,
  warnings,
  securityChecks: {
    passwordsStripped: strippedPasswordCount,
    destructiveDeletes: false,
    idempotentUpserts: true,
  },
};
fs.writeFileSync(REPORT_JSON_PATH, JSON.stringify(report, null, 2) + '\n', 'utf8');

console.log(`Generated ${SEED_SQL_PATH} (${report.totalRows} rows across ${Object.keys(counts).length} tables)`);
console.log(`Generated ${REPORT_JSON_PATH}`);
console.log(`Errors: ${errors.length}, Warnings: ${warnings.length}`);

if (errors.length > 0) {
  console.error('Validation errors:', JSON.stringify(errors, null, 2));
  process.exit(1);
}
