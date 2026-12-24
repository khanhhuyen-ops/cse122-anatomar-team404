/**
 * AnatomAR — Centralized Data Service Facade.
 * Exports all domain services plus honest Cloud / Local Demo status helpers.
 */

export {
  DATA_CONFIG_STORAGE_KEY,
  DEFAULT_DATA_CONFIG,
  getConfig,
  isCloudConfigured,
  validateSupabaseUrl,
  validatePublishableKey,
  saveLocalConfigOverride,
  clearLocalConfigOverride,
} from "./config.js";

export {
  DATA_MODES,
  DATA_MODE_LABELS,
  getDataMode,
  getDataModeInfo,
  setDataMode,
  recordUnsyncedChange,
  resetUnsyncedChanges,
  subscribeDataMode,
} from "./mode-state.js";

export {
  ApiError,
  buildPostgrestQuery,
  checkHealth,
  clearCache,
  invalidateCache,
} from "./http-client.js";

import { checkHealth } from "./http-client.js";
import { DATA_MODES, getDataModeInfo, setDataMode } from "./mode-state.js";
import { isCloudConfigured } from "./config.js";
import * as authService from "./auth-service.js";
import * as atlasService from "./atlas-service.js";
import * as learningService from "./learning-service.js";
import * as assessmentService from "./assessment-service.js";
import * as userService from "./user-service.js";

export {
  authService,
  atlasService,
  learningService,
  assessmentService,
  userService,
};

export async function checkCloudHealth(timeoutMs = 5000) {
  if (!isCloudConfigured()) {
    setDataMode(DATA_MODES.LOCAL_DEMO, { lastError: null });
    return { ok: false, configured: false, mode: DATA_MODES.LOCAL_DEMO, info: getDataModeInfo() };
  }
  const health = await checkHealth(timeoutMs);
  if (health.ok) {
    setDataMode(DATA_MODES.CLOUD, { lastError: null });
  } else {
    setDataMode(DATA_MODES.OFFLINE_FALLBACK, { lastError: health.reason || "Không kết nối được Supabase." });
  }
  return { ...health, mode: getDataModeInfo().mode, info: getDataModeInfo() };
}
