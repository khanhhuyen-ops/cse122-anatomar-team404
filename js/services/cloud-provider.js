/**
 * AnatomAR — Cloud Data Provider (Supabase PostgreSQL via PostgREST).
 * Maps live snake_case database rows <-> exact `db.json` camelCase contracts.
 * ZERO silent local fallback: network/timeout/5xx mark state `offline`;
 * 401/403/RLS errors reject cleanly without switching to Local Demo.
 */

import { getConfig } from "./config.js";
import {
  invalidateCache,
  isCloudConnectionError,
  restDelete,
  restGet,
  restPatch,
  restPost,
  restUpsert,
} from "./http-client.js";
import { markCloudOffline, markCloudVerified } from "./mode-state.js";

let publicDbCache = null;
let publicDbCacheExpiresAt = 0;
let publicDbInflight = null;

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function asObject(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function mapAnatomySources(rows) {
  const result = {};
  for (const row of asArray(rows)) {
    if (!row?.id) continue;
    result[row.id] = {
      title: row.title || "",
      ...(row.url != null ? { url: row.url } : {}),
      ...(row.license != null ? { license: row.license } : {}),
      parts: asObject(row.parts),
      ...(row.metadata && Object.keys(asObject(row.metadata)).length ? { metadata: row.metadata } : {}),
    };
  }
  return result;
}

function mapBodySystem(row) {
  return {
    id: row.id,
    nameVi: row.name_vi || "",
    nameEn: row.name_en ?? null,
    summary: row.summary || "",
    isPublic: row.is_public !== false,
    archivedAt: row.archived_at ?? null,
    order: Number.isFinite(Number(row.display_order)) ? Number(row.display_order) : 0,
    sourceIds: asArray(row.source_ids),
    teacherId: row.teacher_id ?? null,
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null,
  };
}

function mapSubdivision(row) {
  return {
    id: row.id,
    systemId: row.system_id,
    nameVi: row.name_vi || "",
    archivedAt: row.archived_at ?? null,
    parentId: row.parent_id ?? null,
    ta2: row.ta2 ?? null,
  };
}

function mapOrgan(row) {
  const systemIds = asArray(row.system_ids);
  return {
    id: row.id,
    kind: row.kind || "",
    nameVi: row.name_vi || "",
    nameEn: row.name_en ?? null,
    descriptionVi: row.description_vi || "",
    locationVi: row.location_vi ?? null,
    functionVi: row.function_vi ?? null,
    classificationNoteVi: row.classification_note_vi ?? null,
    laterality: row.laterality ?? null,
    ta2: row.ta2 ?? null,
    systemId: row.system_id ?? systemIds[0] ?? null,
    systemIds: systemIds.length ? systemIds : row.system_id ? [row.system_id] : [],
    memberships: asArray(row.memberships),
    parentId: row.parent_id ?? null,
    variantOfId: row.variant_of_id ?? null,
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null,
  };
}

function mapRelationship(row) {
  return {
    fromId: row.from_id,
    type: row.relation_type,
    toId: row.to_id,
    sourceId: row.source_id ?? null,
  };
}

function mapVisualLayer(row) {
  return {
    id: row.id,
    nameVi: row.name_vi || "",
  };
}

function mapReferenceAsset(row) {
  return {
    id: row.id,
    path: row.path || "",
    sha256: row.sha256 || "",
    meshNodes: Number.isFinite(Number(row.mesh_nodes)) ? Number(row.mesh_nodes) : 0,
    visualLayerId: row.visual_layer_id ?? null,
  };
}

function mapPrototypeBinding(row) {
  return {
    organId: row.organ_id,
    surfaces: asArray(row.surfaces),
    status: row.status || "prototype",
  };
}

function mapOrganModel(row) {
  return {
    id: row.id,
    organId: row.organ_id ?? null,
    kind: row.kind || "",
    title: row.title || "",
    path: row.path || "",
    poster: row.poster ?? null,
    sourceUrl: row.source_url || "",
    author: row.author || "",
    license: row.license || "",
    licenseUrl: row.license_url ?? null,
    changes: row.changes ?? null,
    rightsStatus: row.rights_status ?? null,
    altText: row.alt_text || "",
    publicUseAllowed: Boolean(row.public_use_allowed),
    meshName: row.mesh_name || "",
    status: row.status || "ready",
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null,
  };
}

function mapLessonContainer(row, includeOrganId = false) {
  const mapped = {
    id: row.id,
    ownerId: row.owner_id,
    publishedVersionId: row.published_version_id ?? null,
    archivedAt: row.archived_at ?? null,
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null,
  };
  if (includeOrganId) mapped.organId = row.organ_id ?? null;
  return mapped;
}

function mapContentVersion(row) {
  return {
    id: row.id,
    contentType: row.content_type,
    contentId: row.content_id,
    versionNumber: Number.isFinite(Number(row.version_number)) ? Number(row.version_number) : 1,
    state: row.state,
    visibility: row.visibility,
    classIds: asArray(row.class_ids),
    title: row.title || "",
    systemId: row.system_id ?? null,
    organId: row.organ_id ?? null,
    location: row.location ?? null,
    function: row.function_text ?? null,
    anatomy: row.anatomy ?? null,
    sourceUrl: row.source_url ?? null,
    resources: asArray(row.resources),
    svg: row.svg ?? null,
    annotations: row.annotations ?? null,
    questions: row.questions ?? null,
    cards: row.cards ?? null,
    metadata: asObject(row.metadata),
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null,
  };
}

function mapPublicSettings(rows) {
  const row = asArray(rows)[0];
  if (!row) {
    return {
      featuredSystemIds: [],
      featuredOrganIds: [],
      featuredAssetIds: [],
      updatedAt: null,
    };
  }
  return {
    featuredSystemIds: asArray(row.featured_system_ids),
    featuredOrganIds: asArray(row.featured_organ_ids),
    featuredAssetIds: asArray(row.featured_asset_ids),
    updatedAt: row.updated_at || null,
  };
}

function mapStudyNote(row) {
  return {
    id: row.id,
    userId: row.user_id,
    kind: row.kind,
    targetId: row.target_id,
    systemId: row.system_id ?? null,
    systemIds: asArray(row.system_ids),
    title: row.title || "",
    note: row.note || "",
    flagged: Boolean(row.flagged),
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null,
  };
}

function mapMockExam(row) {
  return {
    id: row.id,
    studentId: row.student_id,
    mode: row.mode || "mock",
    title: row.title || "",
    systemIds: asArray(row.system_ids),
    systemNames: asArray(row.system_names),
    requestedCount: row.requested_count ?? 10,
    durationMinutes: row.duration_minutes ?? 10,
    startedAt: row.started_at || null,
    expiresAt: row.expires_at ?? null,
    submittedAt: row.submitted_at ?? null,
    autoSubmitted: Boolean(row.auto_submitted),
    status: row.status || "open",
    index: row.current_index ?? 0,
    answers: asObject(row.answers),
    questions: asArray(row.questions),
    result: row.result ?? null,
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null,
  };
}

function mapMemorizedMarker(row) {
  return {
    id: row.id,
    studentId: row.student_id,
    organId: row.organ_id,
    active: Boolean(row.active),
    markedAt: row.marked_at ?? null,
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null,
  };
}

function mapQuizAttempt(row) {
  return {
    id: row.id,
    studentId: row.student_id,
    quizId: row.quiz_id ?? null,
    versionId: row.version_id ?? null,
    assignmentId: row.assignment_id ?? null,
    itemId: row.item_id ?? null,
    title: row.title || "",
    systemId: row.system_id ?? null,
    status: row.status || "open",
    submittedAt: row.submitted_at ?? null,
    index: row.current_index ?? 0,
    questionOrder: row.question_order ?? null,
    optionOrders: row.option_orders ?? null,
    answers: asObject(row.answers),
    result: row.result ?? null,
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null,
  };
}

function mapFlashcardReview(row) {
  return {
    id: row.id,
    studentId: row.student_id,
    groupId: row.group_id ?? null,
    versionId: row.version_id ?? null,
    assignmentId: row.assignment_id ?? null,
    itemId: row.item_id ?? null,
    title: row.title || "",
    systemId: row.system_id ?? null,
    status: row.status || "open",
    index: row.current_index ?? 0,
    cardIds: asArray(row.card_ids),
    ratings: asObject(row.ratings),
    ratedAt: asObject(row.rated_at),
    focus: row.focus ?? null,
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null,
  };
}

function mapProfile(row) {
  if (!row) return null;
  return {
    id: row.id,
    authUserId: row.auth_user_id ?? null,
    name: row.name || "",
    displayName: row.name || "",
    email: row.email || "",
    role: row.role || "student",
    isActive: Boolean(row.is_active),
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null,
  };
}

function mapPreferences(row) {
  if (!row) return null;
  return {
    userId: row.user_id,
    reduceMotion: Boolean(row.reduced_motion),
    reducedMotion: Boolean(row.reduced_motion),
    theme: row.theme || "light",
    preferredSystemId: row.preferred_system_id ?? null,
    settings: asObject(row.settings),
    updatedAt: row.updated_at || null,
  };
}

function mapNotification(row) {
  return {
    id: row.id,
    recipientId: row.recipient_id,
    userId: row.recipient_id,
    event: row.event || "general",
    entityId: row.entity_id ?? null,
    assignmentId: row.assignment_id ?? null,
    title: row.title || "",
    message: row.message || "",
    href: row.href || "",
    isRead: Boolean(row.is_read || row.read_at),
    readAt: row.read_at ?? null,
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null,
  };
}

function handleCloudError(error) {
  if (isCloudConnectionError(error)) {
    markCloudOffline(error);
  }
  throw error;
}

export function invalidatePublicCloudCache() {
  publicDbCache = null;
  publicDbCacheExpiresAt = 0;
  publicDbInflight = null;
  invalidateCache("/rest/v1/");
}

export async function loadVisitorCloudDatabase() {
  const rows = await restGet("rpc/get_visitor_catalog", {}, {
    accessToken: null,
    config: { ...getConfig(), mode: "cloud" },
    useCache: false,
  });
  return {
    publicSettings: mapPublicSettings(rows.settings ? [rows.settings] : []),
    bodySystems: asArray(rows.systems).map(mapBodySystem),
    systemSubdivisions: asArray(rows.subdivisions).map(mapSubdivision),
    organs: asArray(rows.organs).map(mapOrgan),
    organModels: asArray(rows.assets).map(mapOrganModel),
    organLessons: asArray(rows.lessons).map((row) => mapLessonContainer(row, true)),
    contentVersions: asArray(rows.versions).map(mapContentVersion),
  };
}

/**
 * Loads the complete public Atlas & published-content dataset in parallel
 * from live Supabase PostgREST, normalized into the exact `db.json` camelCase shape.
 */
export async function loadPublicCloudDatabase({ forceRefresh = false } = {}) {
  const cfg = getConfig();
  const ttlMs = cfg.cacheTtlMs;

  if (!forceRefresh && publicDbCache && publicDbCacheExpiresAt > Date.now()) {
    return publicDbCache;
  }
  if (!forceRefresh && publicDbInflight) {
    return publicDbInflight;
  }

  const fetchOpts = {
    accessToken: null,
    config: { ...cfg, mode: "cloud" },
    ...(forceRefresh ? { useCache: false } : { cacheTtlMs: ttlMs }),
  };

  const task = Promise.all([
    restGet("anatomy_sources", { select: "*" }, fetchOpts),
    restGet("body_systems", { select: "*", order: "display_order.asc" }, fetchOpts),
    restGet("system_subdivisions", { select: "*" }, fetchOpts),
    restGet("organs", { select: "*" }, fetchOpts),
    restGet("anatomical_relationships", { select: "*" }, fetchOpts),
    restGet("visual_layers", { select: "*" }, fetchOpts),
    restGet("anatomy_reference_assets", { select: "*" }, fetchOpts),
    restGet("anatomy_prototype_bindings", { select: "*" }, fetchOpts),
    restGet("organ_models", { select: "*" }, fetchOpts),
    restGet("organ_lessons", { select: "*" }, fetchOpts),
    restGet("visual_lessons", { select: "*" }, fetchOpts),
    restGet("quizzes", { select: "*" }, fetchOpts),
    restGet("flashcard_groups", { select: "*" }, fetchOpts),
    restGet("content_versions", { select: "*" }, fetchOpts),
    restGet("public_settings", { select: "*", limit: 1 }, fetchOpts),
  ])
    .then(
      ([
        sourcesRows,
        systemsRows,
        subdivisionsRows,
        organsRows,
        relationshipsRows,
        visualLayersRows,
        referenceAssetsRows,
        prototypeBindingsRows,
        organModelsRows,
        organLessonsRows,
        visualLessonsRows,
        quizzesRows,
        flashcardGroupsRows,
        contentVersionsRows,
        publicSettingsRows,
      ]) => {
        const database = {
          anatomySources: mapAnatomySources(sourcesRows),
          bodySystems: asArray(systemsRows).map(mapBodySystem),
          systemSubdivisions: asArray(subdivisionsRows).map(mapSubdivision),
          organs: asArray(organsRows).map(mapOrgan),
          anatomicalRelationships: asArray(relationshipsRows).map(mapRelationship),
          visualLayers: asArray(visualLayersRows).map(mapVisualLayer),
          anatomyReferenceAssets: asArray(referenceAssetsRows).map(mapReferenceAsset),
          anatomyPrototypeBindings: asArray(prototypeBindingsRows).map(mapPrototypeBinding),
          organModels: asArray(organModelsRows).map(mapOrganModel),
          organLessons: asArray(organLessonsRows).map((row) => mapLessonContainer(row, true)),
          visualLessons: asArray(visualLessonsRows).map((row) => mapLessonContainer(row, false)),
          quizzes: asArray(quizzesRows).map((row) => mapLessonContainer(row, false)),
          flashcardGroups: asArray(flashcardGroupsRows).map((row) => mapLessonContainer(row, false)),
          contentVersions: asArray(contentVersionsRows).map(mapContentVersion),
          publicSettings: mapPublicSettings(publicSettingsRows),
          // Protected tables are never exposed to anonymous public catalog loads.
          users: [],
          classes: [],
          assignments: [],
          assignmentProgress: [],
          lessonQuestions: [],
          topicSuggestions: [],
          memorizedMarkers: [],
          quizAttempts: [],
          flashcardReviews: [],
          moderationRequests: [],
          notifications: [],
        };

        publicDbCache = database;
        publicDbCacheExpiresAt = ttlMs > 0 ? Date.now() + ttlMs : 0;
        markCloudVerified();
        return database;
      },
    )
    .catch((error) => {
      handleCloudError(error);
    })
    .finally(() => {
      publicDbInflight = null;
    });

  publicDbInflight = task;
  return task;
}

// ============================================================================
// Authenticated Cloud CRUD Helpers (ZERO silent local fallback!)
// ============================================================================

export async function listCloudStudyNotes(userId) {
  try {
    const rows = await restGet(
      "study_notes",
      { select: "*", eq: { user_id: userId }, order: "updated_at.desc" },
      { useCache: false },
    );
    markCloudVerified();
    return asArray(rows).map(mapStudyNote);
  } catch (error) {
    handleCloudError(error);
  }
}

export async function upsertCloudStudyNote(userId, note = {}) {
  try {
    const payload = {
      ...(note.id ? { id: note.id } : {}),
      user_id: userId,
      kind: note.kind,
      target_id: note.targetId,
      system_id: note.systemId ?? null,
      system_ids: asArray(note.systemIds),
      title: note.title || "",
      note: note.note || "",
      flagged: Boolean(note.flagged),
    };
    const rows = await restUpsert("study_notes", payload, "user_id,kind,target_id");
    markCloudVerified();
    const row = Array.isArray(rows) ? rows[0] : rows;
    return row ? mapStudyNote(row) : null;
  } catch (error) {
    handleCloudError(error);
  }
}

export async function deleteCloudStudyNote(userId, noteId) {
  try {
    await restDelete("study_notes", { eq: { id: noteId, user_id: userId } });
    markCloudVerified();
    return true;
  } catch (error) {
    handleCloudError(error);
  }
}

export async function listCloudMockExams(studentId) {
  try {
    const rows = await restGet(
      "mock_exams",
      { select: "*", eq: { student_id: studentId }, order: "created_at.desc" },
      { useCache: false },
    );
    markCloudVerified();
    return asArray(rows).map(mapMockExam);
  } catch (error) {
    handleCloudError(error);
  }
}

export async function createCloudMockExam(exam = {}) {
  try {
    const payload = {
      id: exam.id,
      student_id: exam.studentId,
      mode: "mock",
      title: exam.title || "",
      system_ids: asArray(exam.systemIds),
      system_names: asArray(exam.systemNames),
      requested_count: exam.requestedCount ?? 10,
      duration_minutes: exam.durationMinutes ?? 10,
      started_at: exam.startedAt || new Date().toISOString(),
      expires_at: exam.expiresAt ?? null,
      submitted_at: exam.submittedAt ?? null,
      auto_submitted: Boolean(exam.autoSubmitted),
      status: exam.status || "open",
      current_index: exam.index ?? 0,
      answers: asObject(exam.answers),
      questions: asArray(exam.questions),
      result: exam.result ?? null,
    };
    const rows = await restPost("mock_exams", payload);
    markCloudVerified();
    const row = Array.isArray(rows) ? rows[0] : rows;
    return row ? mapMockExam(row) : null;
  } catch (error) {
    handleCloudError(error);
  }
}

export async function updateCloudMockExam(examId, patch = {}) {
  try {
    const body = {};
    if ("status" in patch) body.status = patch.status;
    if ("index" in patch) body.current_index = patch.index;
    if ("answers" in patch) body.answers = asObject(patch.answers);
    if ("result" in patch) body.result = patch.result ?? null;
    if ("submittedAt" in patch) body.submitted_at = patch.submittedAt ?? null;
    if ("autoSubmitted" in patch) body.auto_submitted = Boolean(patch.autoSubmitted);
    const rows = await restPatch("mock_exams", { eq: { id: examId } }, body);
    markCloudVerified();
    const row = Array.isArray(rows) ? rows[0] : rows;
    return row ? mapMockExam(row) : null;
  } catch (error) {
    handleCloudError(error);
  }
}

export async function listCloudMemorizedMarkers(studentId) {
  try {
    const rows = await restGet(
      "memorized_markers",
      { select: "*", eq: { student_id: studentId } },
      { useCache: false },
    );
    markCloudVerified();
    return asArray(rows).map(mapMemorizedMarker);
  } catch (error) {
    handleCloudError(error);
  }
}

export async function upsertCloudMemorizedMarker(marker = {}) {
  try {
    const payload = {
      ...(marker.id ? { id: marker.id } : {}),
      student_id: marker.studentId,
      organ_id: marker.organId,
      active: Boolean(marker.active),
      marked_at: marker.markedAt ?? new Date().toISOString(),
    };
    const rows = await restUpsert("memorized_markers", payload, "student_id,organ_id");
    markCloudVerified();
    const row = Array.isArray(rows) ? rows[0] : rows;
    return row ? mapMemorizedMarker(row) : null;
  } catch (error) {
    handleCloudError(error);
  }
}

export async function listCloudQuizAttempts(studentId) {
  try {
    const rows = await restGet(
      "quiz_attempts",
      { select: "*", eq: { student_id: studentId }, order: "updated_at.desc" },
      { useCache: false },
    );
    markCloudVerified();
    return asArray(rows).map(mapQuizAttempt);
  } catch (error) {
    handleCloudError(error);
  }
}

export async function upsertCloudQuizAttempt(attempt = {}) {
  try {
    const payload = {
      id: attempt.id,
      student_id: attempt.studentId,
      quiz_id: attempt.quizId ?? null,
      version_id: attempt.versionId ?? null,
      assignment_id: attempt.assignmentId ?? null,
      item_id: attempt.itemId ?? null,
      title: attempt.title || "",
      system_id: attempt.systemId ?? null,
      status: attempt.status || "open",
      submitted_at: attempt.submittedAt ?? null,
      current_index: attempt.index ?? 0,
      question_order: attempt.questionOrder ?? null,
      option_orders: attempt.optionOrders ?? null,
      answers: asObject(attempt.answers),
      result: attempt.result ?? null,
    };
    const rows = await restUpsert("quiz_attempts", payload, "id");
    markCloudVerified();
    const row = Array.isArray(rows) ? rows[0] : rows;
    return row ? mapQuizAttempt(row) : null;
  } catch (error) {
    handleCloudError(error);
  }
}

export async function listCloudFlashcardReviews(studentId) {
  try {
    const rows = await restGet(
      "flashcard_reviews",
      { select: "*", eq: { student_id: studentId }, order: "updated_at.desc" },
      { useCache: false },
    );
    markCloudVerified();
    return asArray(rows).map(mapFlashcardReview);
  } catch (error) {
    handleCloudError(error);
  }
}

export async function upsertCloudFlashcardReview(review = {}) {
  try {
    const payload = {
      id: review.id,
      student_id: review.studentId,
      group_id: review.groupId ?? null,
      version_id: review.versionId ?? null,
      assignment_id: review.assignmentId ?? null,
      item_id: review.itemId ?? null,
      title: review.title || "",
      system_id: review.systemId ?? null,
      status: review.status || "open",
      current_index: review.index ?? 0,
      card_ids: asArray(review.cardIds),
      ratings: asObject(review.ratings),
      rated_at: asObject(review.ratedAt),
      focus: review.focus ?? null,
    };
    const rows = await restUpsert("flashcard_reviews", payload, "id");
    markCloudVerified();
    const row = Array.isArray(rows) ? rows[0] : rows;
    return row ? mapFlashcardReview(row) : null;
  } catch (error) {
    handleCloudError(error);
  }
}

export async function getCloudProfile(userId) {
  try {
    const rows = await restGet(
      "profiles",
      { select: "*", eq: { id: userId }, limit: 1 },
      { useCache: false },
    );
    markCloudVerified();
    return mapProfile(asArray(rows)[0]);
  } catch (error) {
    handleCloudError(error);
  }
}

export async function updateCloudProfile(userId, patch = {}) {
  try {
    const body = {};
    if ("name" in patch) body.name = String(patch.name || "").trim();
    if ("isActive" in patch) body.is_active = Boolean(patch.isActive);
    const rows = await restPatch("profiles", { eq: { id: userId } }, body);
    markCloudVerified();
    return mapProfile(asArray(rows)[0]);
  } catch (error) {
    handleCloudError(error);
  }
}

export async function getCloudPreferences(userId) {
  try {
    const rows = await restGet(
      "user_preferences",
      { select: "*", eq: { user_id: userId }, limit: 1 },
      { useCache: false },
    );
    markCloudVerified();
    return mapPreferences(asArray(rows)[0]);
  } catch (error) {
    handleCloudError(error);
  }
}

export async function upsertCloudPreferences(userId, prefs = {}) {
  try {
    const payload = {
      user_id: userId,
      reduced_motion: Boolean(prefs.reduceMotion ?? prefs.reducedMotion),
      ...(prefs.theme ? { theme: prefs.theme } : {}),
      ...(prefs.preferredSystemId !== undefined ? { preferred_system_id: prefs.preferredSystemId } : {}),
      ...(prefs.settings ? { settings: asObject(prefs.settings) } : {}),
    };
    const rows = await restUpsert("user_preferences", payload, "user_id");
    markCloudVerified();
    return mapPreferences(asArray(rows)[0]);
  } catch (error) {
    handleCloudError(error);
  }
}

export async function listCloudNotifications(userId) {
  try {
    const rows = await restGet(
      "notifications",
      { select: "*", eq: { recipient_id: userId }, order: "created_at.desc" },
      { useCache: false },
    );
    markCloudVerified();
    return asArray(rows).map(mapNotification);
  } catch (error) {
    handleCloudError(error);
  }
}

export async function markCloudNotificationRead(notificationId) {
  try {
    const rows = await restPatch(
      "notifications",
      { eq: { id: notificationId } },
      { is_read: true, read_at: new Date().toISOString() },
    );
    markCloudVerified();
    return mapNotification(asArray(rows)[0]);
  } catch (error) {
    handleCloudError(error);
  }
}

export async function markAllCloudNotificationsRead(userId) {
  try {
    await restPatch(
      "notifications",
      { eq: { recipient_id: userId, is_read: false } },
      { is_read: true, read_at: new Date().toISOString() },
    );
    markCloudVerified();
    return true;
  } catch (error) {
    handleCloudError(error);
  }
}
