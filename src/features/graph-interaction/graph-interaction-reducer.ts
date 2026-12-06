import { readStringEnum, writeStringSetting } from "../../lib/persisted-setting";
import { mergeMasks, normalizeMasks } from "../graph-filters";
import {
  isLocationColorId,
  LOCATION_COLOR_PRESETS,
  normalizeLocationColorRules,
  removeLocationColorRuleByMask,
  upsertLocationColorRule,
  type LocationColorRule,
} from "../location-colors";
import type { ModuleId } from "../project/types";

import {
  DEFAULT_CONNECTIVITY_DEPTH,
  DEFAULT_FOCUS_DISPLAY_MODE,
  DEFAULT_NEIGHBORHOOD_DIRECTION,
  FOCUS_DISPLAY_MODES,
  NEIGHBORHOOD_DIRECTIONS,
  type ConnectivityDepth,
  type FocusDisplayMode,
  type FocusSource,
  type NeighborhoodDirection,
} from "./types";

const DEPTH_STORAGE_KEY = "dependency-analyser.graph.connectivityDepth";
const DIRECTION_STORAGE_KEY = "dependency-analyser.graph.neighborhoodDirection";
const FOCUS_DISPLAY_MODE_KEY = "dependency-analyser.graph.focusDisplayMode";
const BARREL_VIEW_STORAGE_KEY = "dependency-analyser.graph.barrelViewEnabled";
const SHOW_TEST_FILES_KEY = "dependency-analyser.graph.showTestFiles";
const FILTERS_KEY_PREFIX = "dependency-analyser.graph.filters.";
const LOCATION_COLORING_KEY = "dependency-analyser.graph.locationColoringEnabled";
const LOCATION_AUTO_PRESETS_KEY = "dependency-analyser.graph.locationAutoPresetsEnabled";
const LOCATION_RULES_KEY_PREFIX = "dependency-analyser.graph.locationColors.";
const DISABLED_LOCATION_PRESETS_KEY_PREFIX =
  "dependency-analyser.graph.disabledLocationPresets.";

export interface GraphInteractionState {
  focusedModuleId: ModuleId | null;
  focusSource: FocusSource;
  connectivityDepth: ConnectivityDepth;
  neighborhoodDirection: NeighborhoodDirection;
  focusDisplayMode: FocusDisplayMode;
  barrelViewEnabled: boolean;
  expandedBarrelDirectories: Set<string>;
  showTestFiles: boolean;
  projectKey: string | null;
  folderMasks: string[];
  fileMasks: string[];
  fileExceptions: string[];
  locationColoringEnabled: boolean;
  locationAutoPresetsEnabled: boolean;
  locationColorRules: LocationColorRule[];
  disabledLocationPresetIds: string[];
}

export type GraphInteractionAction =
  | { type: "FOCUS"; id: ModuleId; source?: FocusSource }
  | { type: "CLEAR" }
  | { type: "SET_DEPTH"; depth: ConnectivityDepth }
  | { type: "SET_DIRECTION"; direction: NeighborhoodDirection }
  | { type: "SET_FOCUS_DISPLAY_MODE"; mode: FocusDisplayMode }
  | { type: "SET_BARREL_VIEW"; enabled: boolean }
  | { type: "TOGGLE_BARREL_EXPAND"; directory: string }
  | { type: "EXPAND_BARREL"; directory: string }
  | { type: "SET_SHOW_TEST_FILES"; enabled: boolean }
  | { type: "ADD_FOLDER_MASKS"; masks: readonly string[] }
  | { type: "REMOVE_FOLDER_MASK"; mask: string }
  | { type: "ADD_FILE_MASKS"; masks: readonly string[] }
  | { type: "REMOVE_FILE_MASK"; mask: string }
  | { type: "ADD_FILE_EXCEPTIONS"; masks: readonly string[] }
  | { type: "REMOVE_FILE_EXCEPTION"; mask: string }
  | { type: "SET_LOCATION_COLORING"; enabled: boolean }
  | { type: "SET_LOCATION_AUTO_PRESETS"; enabled: boolean }
  | { type: "ADD_LOCATION_COLOR_RULE"; rule: LocationColorRule }
  | { type: "SET_LOCATION_COLOR_RULE"; rule: LocationColorRule }
  | { type: "REMOVE_LOCATION_COLOR_RULE"; mask: string }
  | { type: "SET_LOCATION_PRESET_ENABLED"; presetId: string; enabled: boolean }
  | { type: "RESET"; projectKey?: string | null };

export function parseConnectivityDepth(raw: string | null): ConnectivityDepth {
  if (raw === "all") return "all";
  if (raw === null) return DEFAULT_CONNECTIVITY_DEPTH;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 1) return DEFAULT_CONNECTIVITY_DEPTH;
  return Math.floor(value);
}

export function loadStoredConnectivityDepth(): ConnectivityDepth {
  return parseConnectivityDepth(localStorage.getItem(DEPTH_STORAGE_KEY));
}

export function persistConnectivityDepth(depth: ConnectivityDepth): void {
  writeStringSetting(DEPTH_STORAGE_KEY, String(depth));
}

export function loadStoredNeighborhoodDirection(): NeighborhoodDirection {
  return readStringEnum(
    DIRECTION_STORAGE_KEY,
    NEIGHBORHOOD_DIRECTIONS,
    DEFAULT_NEIGHBORHOOD_DIRECTION,
  );
}

export function persistNeighborhoodDirection(direction: NeighborhoodDirection): void {
  writeStringSetting(DIRECTION_STORAGE_KEY, direction);
}

export function loadStoredFocusDisplayMode(): FocusDisplayMode {
  return readStringEnum(
    FOCUS_DISPLAY_MODE_KEY,
    FOCUS_DISPLAY_MODES,
    DEFAULT_FOCUS_DISPLAY_MODE,
  );
}

export function persistFocusDisplayMode(mode: FocusDisplayMode): void {
  writeStringSetting(FOCUS_DISPLAY_MODE_KEY, mode);
}

export function loadStoredBarrelViewEnabled(): boolean {
  return localStorage.getItem(BARREL_VIEW_STORAGE_KEY) === "true";
}

export function persistBarrelViewEnabled(enabled: boolean): void {
  writeStringSetting(BARREL_VIEW_STORAGE_KEY, String(enabled));
}

export function loadStoredShowTestFiles(): boolean {
  const raw = localStorage.getItem(SHOW_TEST_FILES_KEY);
  if (raw === null) return true;
  return raw === "true";
}

export function persistShowTestFiles(enabled: boolean): void {
  writeStringSetting(SHOW_TEST_FILES_KEY, String(enabled));
}

export function loadStoredLocationColoringEnabled(): boolean {
  return localStorage.getItem(LOCATION_COLORING_KEY) === "true";
}

export function persistLocationColoringEnabled(enabled: boolean): void {
  writeStringSetting(LOCATION_COLORING_KEY, String(enabled));
}

export function loadStoredLocationAutoPresetsEnabled(): boolean {
  const raw = localStorage.getItem(LOCATION_AUTO_PRESETS_KEY);
  if (raw === null) return true;
  return raw === "true";
}

export function persistLocationAutoPresetsEnabled(enabled: boolean): void {
  writeStringSetting(LOCATION_AUTO_PRESETS_KEY, String(enabled));
}

export function loadStoredLocationColorRules(projectKey: string | null): LocationColorRule[] {
  if (!projectKey) return [];
  try {
    const raw = localStorage.getItem(locationRulesStorageKey(projectKey));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const rules: LocationColorRule[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const record = item as { mask?: unknown; colorId?: unknown };
      if (typeof record.mask !== "string") continue;
      if (typeof record.colorId !== "string" || !isLocationColorId(record.colorId)) continue;
      rules.push({ mask: record.mask, colorId: record.colorId });
    }
    return normalizeLocationColorRules(rules);
  } catch {
    return [];
  }
}

function persistLocationColorRules(
  projectKey: string | null,
  rules: readonly LocationColorRule[],
): void {
  if (!projectKey) return;
  writeStringSetting(
    locationRulesStorageKey(projectKey),
    JSON.stringify(rules),
  );
}

function locationRulesStorageKey(projectKey: string): string {
  return `${LOCATION_RULES_KEY_PREFIX}${projectKey}`;
}

const KNOWN_LOCATION_PRESET_IDS = new Set(
  LOCATION_COLOR_PRESETS.map((preset) => preset.id),
);

export function loadStoredDisabledLocationPresetIds(projectKey: string | null): string[] {
  if (!projectKey) return [];
  try {
    const raw = localStorage.getItem(disabledPresetsStorageKey(projectKey));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const ids: string[] = [];
    for (const item of parsed) {
      if (typeof item !== "string") continue;
      if (!KNOWN_LOCATION_PRESET_IDS.has(item)) continue;
      if (ids.includes(item)) continue;
      ids.push(item);
    }
    return ids;
  } catch {
    return [];
  }
}

function persistDisabledLocationPresetIds(
  projectKey: string | null,
  presetIds: readonly string[],
): void {
  if (!projectKey) return;
  writeStringSetting(
    disabledPresetsStorageKey(projectKey),
    JSON.stringify(presetIds),
  );
}

function disabledPresetsStorageKey(projectKey: string): string {
  return `${DISABLED_LOCATION_PRESETS_KEY_PREFIX}${projectKey}`;
}

function setLocationPresetEnabled(
  current: readonly string[],
  presetId: string,
  enabled: boolean,
): string[] {
  if (!KNOWN_LOCATION_PRESET_IDS.has(presetId)) return [...current];
  const has = current.includes(presetId);
  if (enabled) {
    if (!has) return [...current];
    return current.filter((id) => id !== presetId);
  }
  if (has) return [...current];
  return [...current, presetId];
}

interface StoredGraphFilters {
  folderMasks: string[];
  fileMasks: string[];
  fileExceptions: string[];
}

const EMPTY_GRAPH_FILTERS: StoredGraphFilters = {
  folderMasks: [],
  fileMasks: [],
  fileExceptions: [],
};

export function loadStoredGraphFilters(projectKey: string | null): StoredGraphFilters {
  if (!projectKey) return EMPTY_GRAPH_FILTERS;
  try {
    const raw = localStorage.getItem(filtersStorageKey(projectKey));
    if (!raw) return EMPTY_GRAPH_FILTERS;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return EMPTY_GRAPH_FILTERS;
    const record = parsed as {
      folderMasks?: unknown;
      fileMasks?: unknown;
      fileExceptions?: unknown;
    };
    return {
      folderMasks: normalizeMasks(stringList(record.folderMasks)),
      fileMasks: normalizeMasks(stringList(record.fileMasks)),
      fileExceptions: normalizeMasks(stringList(record.fileExceptions)),
    };
  } catch {
    return EMPTY_GRAPH_FILTERS;
  }
}

function persistGraphFilters(projectKey: string | null, filters: StoredGraphFilters): void {
  if (!projectKey) return;
  writeStringSetting(filtersStorageKey(projectKey), JSON.stringify(filters));
}

function storedFilters(
  state: GraphInteractionState,
  patch: Partial<StoredGraphFilters>,
): StoredGraphFilters {
  return {
    folderMasks: patch.folderMasks ?? state.folderMasks,
    fileMasks: patch.fileMasks ?? state.fileMasks,
    fileExceptions: patch.fileExceptions ?? state.fileExceptions,
  };
}

function filtersStorageKey(projectKey: string): string {
  return `${FILTERS_KEY_PREFIX}${projectKey}`;
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function sameMasks(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((mask, index) => mask === right[index]);
}

function sameLocationRules(
  left: readonly LocationColorRule[],
  right: readonly LocationColorRule[],
): boolean {
  if (left.length !== right.length) return false;
  return left.every(
    (rule, index) =>
      rule.mask === right[index]!.mask && rule.colorId === right[index]!.colorId,
  );
}

export function graphInteractionReducer(
  state: GraphInteractionState,
  action: GraphInteractionAction,
): GraphInteractionState {
  switch (action.type) {
    case "FOCUS": {
      const source = action.source ?? "user";
      if (state.focusedModuleId === action.id && state.focusSource === source) return state;
      return { ...state, focusedModuleId: action.id, focusSource: source };
    }
    case "CLEAR":
      if (state.focusedModuleId === null && state.focusSource === "user") return state;
      return { ...state, focusedModuleId: null, focusSource: "user" };
    case "SET_DEPTH":
      if (state.connectivityDepth === action.depth) return state;
      persistConnectivityDepth(action.depth);
      return { ...state, connectivityDepth: action.depth };
    case "SET_DIRECTION":
      if (state.neighborhoodDirection === action.direction) return state;
      persistNeighborhoodDirection(action.direction);
      return { ...state, neighborhoodDirection: action.direction };
    case "SET_FOCUS_DISPLAY_MODE":
      if (state.focusDisplayMode === action.mode) return state;
      persistFocusDisplayMode(action.mode);
      return { ...state, focusDisplayMode: action.mode };
    case "SET_BARREL_VIEW":
      if (state.barrelViewEnabled === action.enabled) return state;
      persistBarrelViewEnabled(action.enabled);
      return {
        ...state,
        barrelViewEnabled: action.enabled,
        expandedBarrelDirectories: new Set(),
      };
    case "TOGGLE_BARREL_EXPAND": {
      const next = new Set(state.expandedBarrelDirectories);
      if (next.has(action.directory)) next.delete(action.directory);
      else next.add(action.directory);
      return { ...state, expandedBarrelDirectories: next };
    }
    case "EXPAND_BARREL": {
      if (state.expandedBarrelDirectories.has(action.directory)) return state;
      const next = new Set(state.expandedBarrelDirectories);
      next.add(action.directory);
      return { ...state, expandedBarrelDirectories: next };
    }
    case "SET_SHOW_TEST_FILES":
      if (state.showTestFiles === action.enabled) return state;
      persistShowTestFiles(action.enabled);
      return { ...state, showTestFiles: action.enabled };
    case "ADD_FOLDER_MASKS": {
      const folderMasks = mergeMasks(state.folderMasks, action.masks);
      if (sameMasks(state.folderMasks, folderMasks)) return state;
      persistGraphFilters(state.projectKey, storedFilters(state, { folderMasks }));
      return { ...state, folderMasks };
    }
    case "REMOVE_FOLDER_MASK": {
      if (!state.folderMasks.includes(action.mask)) return state;
      const folderMasks = state.folderMasks.filter((mask) => mask !== action.mask);
      persistGraphFilters(state.projectKey, storedFilters(state, { folderMasks }));
      return { ...state, folderMasks };
    }
    case "ADD_FILE_MASKS": {
      const fileMasks = mergeMasks(state.fileMasks, action.masks);
      if (sameMasks(state.fileMasks, fileMasks)) return state;
      persistGraphFilters(state.projectKey, storedFilters(state, { fileMasks }));
      return { ...state, fileMasks };
    }
    case "REMOVE_FILE_MASK": {
      if (!state.fileMasks.includes(action.mask)) return state;
      const fileMasks = state.fileMasks.filter((mask) => mask !== action.mask);
      persistGraphFilters(state.projectKey, storedFilters(state, { fileMasks }));
      return { ...state, fileMasks };
    }
    case "ADD_FILE_EXCEPTIONS": {
      const fileExceptions = mergeMasks(state.fileExceptions, action.masks);
      if (sameMasks(state.fileExceptions, fileExceptions)) return state;
      persistGraphFilters(state.projectKey, storedFilters(state, { fileExceptions }));
      return { ...state, fileExceptions };
    }
    case "REMOVE_FILE_EXCEPTION": {
      if (!state.fileExceptions.includes(action.mask)) return state;
      const fileExceptions = state.fileExceptions.filter((mask) => mask !== action.mask);
      persistGraphFilters(state.projectKey, storedFilters(state, { fileExceptions }));
      return { ...state, fileExceptions };
    }
    case "SET_LOCATION_COLORING":
      if (state.locationColoringEnabled === action.enabled) return state;
      persistLocationColoringEnabled(action.enabled);
      return { ...state, locationColoringEnabled: action.enabled };
    case "SET_LOCATION_AUTO_PRESETS":
      if (state.locationAutoPresetsEnabled === action.enabled) return state;
      persistLocationAutoPresetsEnabled(action.enabled);
      return { ...state, locationAutoPresetsEnabled: action.enabled };
    case "ADD_LOCATION_COLOR_RULE":
    case "SET_LOCATION_COLOR_RULE": {
      const locationColorRules = upsertLocationColorRule(
        state.locationColorRules,
        action.rule,
      );
      if (sameLocationRules(state.locationColorRules, locationColorRules)) return state;
      persistLocationColorRules(state.projectKey, locationColorRules);
      return { ...state, locationColorRules };
    }
    case "REMOVE_LOCATION_COLOR_RULE": {
      const locationColorRules = removeLocationColorRuleByMask(
        state.locationColorRules,
        action.mask,
      );
      if (sameLocationRules(state.locationColorRules, locationColorRules)) return state;
      persistLocationColorRules(state.projectKey, locationColorRules);
      return { ...state, locationColorRules };
    }
    case "SET_LOCATION_PRESET_ENABLED": {
      const disabledLocationPresetIds = setLocationPresetEnabled(
        state.disabledLocationPresetIds,
        action.presetId,
        action.enabled,
      );
      if (sameStringList(state.disabledLocationPresetIds, disabledLocationPresetIds)) {
        return state;
      }
      persistDisabledLocationPresetIds(state.projectKey, disabledLocationPresetIds);
      return { ...state, disabledLocationPresetIds };
    }
    case "RESET": {
      const projectKey = action.projectKey ?? null;
      const filters = loadStoredGraphFilters(projectKey);
      const locationColorRules = loadStoredLocationColorRules(projectKey);
      const disabledLocationPresetIds = loadStoredDisabledLocationPresetIds(projectKey);
      return {
        focusedModuleId: null,
        focusSource: "user",
        connectivityDepth: state.connectivityDepth,
        neighborhoodDirection: state.neighborhoodDirection,
        focusDisplayMode: state.focusDisplayMode,
        barrelViewEnabled: state.barrelViewEnabled,
        expandedBarrelDirectories: new Set(),
        showTestFiles: state.showTestFiles,
        projectKey,
        folderMasks: filters.folderMasks,
        fileMasks: filters.fileMasks,
        fileExceptions: filters.fileExceptions,
        locationColoringEnabled: state.locationColoringEnabled,
        locationAutoPresetsEnabled: state.locationAutoPresetsEnabled,
        locationColorRules,
        disabledLocationPresetIds,
      };
    }
    default:
      return state;
  }
}

function sameStringList(left: readonly string[], right: readonly string[]): boolean {
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) return false;
  }
  return true;
}

export function createInitialGraphInteractionState(): GraphInteractionState {
  return {
    focusedModuleId: null,
    focusSource: "user",
    connectivityDepth: loadStoredConnectivityDepth(),
    neighborhoodDirection: loadStoredNeighborhoodDirection(),
    focusDisplayMode: loadStoredFocusDisplayMode(),
    barrelViewEnabled: loadStoredBarrelViewEnabled(),
    expandedBarrelDirectories: new Set(),
    showTestFiles: loadStoredShowTestFiles(),
    projectKey: null,
    folderMasks: [],
    fileMasks: [],
    fileExceptions: [],
    locationColoringEnabled: loadStoredLocationColoringEnabled(),
    locationAutoPresetsEnabled: loadStoredLocationAutoPresetsEnabled(),
    locationColorRules: [],
    disabledLocationPresetIds: [],
  };
}