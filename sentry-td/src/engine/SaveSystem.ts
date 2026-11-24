/**
 * SaveSystem — localStorage persistence for Sentry TD.
 *
 * Provides:
 *  - saveGame / loadGame / deleteSave  (localStorage keyed by save slot)
 *  - autoSave / loadAutoSave            (automatic checkpoint)
 *  - exportSaveAsJSON / importSaveFromJSON (file I/O)
 *  - listSaves                           (enumerate saved slots)
 */

import type { SaveGame } from './types';

// ── Constants ──────────────────────────────────────────────────────────────────

const SAVE_PREFIX = 'sentry-td-save-';
const AUTO_SAVE_KEY = 'sentry-td-autosave';
const MAX_SLOTS = 5;

// ── Helpers ────────────────────────────────────────────────────────────────────

function slotKey(slot: number): string {
  return `${SAVE_PREFIX}${slot}`;
}

/** Serialize a SaveGame to a JSON string, converting Sets to arrays. */
export function serializeSave(save: SaveGame): string {
  return JSON.stringify(save, (_key, value) =>
    value instanceof Set ? { __set__: true, values: [...value] } : value,
  );
}

/** Deserialize a JSON string back into a SaveGame, converting arrays back to Sets. */
export function deserializeSave(json: string): SaveGame {
  return JSON.parse(json, (_key, value) => {
    if (value && typeof value === 'object' && (value as any).__set__) {
      return new Set((value as any).values);
    }
    return value;
  });
}

// ── Manual save slots ──────────────────────────────────────────────────────────

/** Save game state to a numbered slot (1–MAX_SLOTS). */
export function saveToSlot(slot: number, save: SaveGame): boolean {
  if (slot < 1 || slot > MAX_SLOTS) return false;
  try {
    localStorage.setItem(slotKey(slot), serializeSave(save));
    return true;
  } catch {
    return false;
  }
}

/** Load game state from a numbered slot. Returns null if no save exists. */
export function loadFromSlot(slot: number): SaveGame | null {
  if (slot < 1 || slot > MAX_SLOTS) return null;
  try {
    const raw = localStorage.getItem(slotKey(slot));
    if (!raw) return null;
    return deserializeSave(raw);
  } catch {
    return null;
  }
}

/** Delete a numbered save slot. */
export function deleteSlot(slot: number): boolean {
  if (slot < 1 || slot > MAX_SLOTS) return false;
  try {
    localStorage.removeItem(slotKey(slot));
    return true;
  } catch {
    return false;
  }
}

/** List which slots have saves. Returns array of slot numbers that contain data. */
export function listSaves(): number[] {
  const slots: number[] = [];
  for (let i = 1; i <= MAX_SLOTS; i++) {
    if (localStorage.getItem(slotKey(i))) {
      slots.push(i);
    }
  }
  return slots;
}

/** Get metadata (timestamp, level) for a slot without full deserialization. */
export function getSlotMetadata(slot: number): { timestamp: number; level: number } | null {
  try {
    const raw = localStorage.getItem(slotKey(slot));
    if (!raw) return null;
    const data = JSON.parse(raw);
    return { timestamp: data.timestamp ?? 0, level: data.gameState?.level ?? 0 };
  } catch {
    return null;
  }
}

// ── Auto-save ──────────────────────────────────────────────────────────────────

/** Save the current game state as an auto-save checkpoint. */
export function saveAutoSave(save: SaveGame): boolean {
  try {
    localStorage.setItem(AUTO_SAVE_KEY, serializeSave(save));
    return true;
  } catch {
    return false;
  }
}

/** Load the auto-save checkpoint. Returns null if no auto-save exists. */
export function loadAutoSave(): SaveGame | null {
  try {
    const raw = localStorage.getItem(AUTO_SAVE_KEY);
    if (!raw) return null;
    return deserializeSave(raw);
  } catch {
    return null;
  }
}

/** Clear the auto-save checkpoint. */
export function clearAutoSave(): boolean {
  try {
    localStorage.removeItem(AUTO_SAVE_KEY);
    return true;
  } catch {
    return false;
  }
}

// ── JSON file export / import ──────────────────────────────────────────────────

/** Convert a SaveGame to a downloadable JSON blob URL. */
export function createSaveBlobURL(save: SaveGame): string {
  const json = serializeSave(save);
  const blob = new Blob([json], { type: 'application/json' });
  return URL.createObjectURL(blob);
}

/**
 * Trigger a browser download of the save as a JSON file.
 * @param save       — the save data to export
 * @param filename   — suggested filename (default: `sentry-td-save-{timestamp}.json`)
 */
export function downloadSave(save: SaveGame, filename?: string): void {
  const name = filename ?? `sentry-td-save-${Date.now()}.json`;
  const url = createSaveBlobURL(save);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Parse a JSON file (as string) into a SaveGame.
 * Returns null on parse error.
 */
export function parseSaveFromJSON(json: string): SaveGame | null {
  try {
    return deserializeSave(json);
  } catch {
    return null;
  }
}

/**
 * Read a File object (from an <input type="file">) and return a SaveGame.
 * Returns null on read/parse error.
 */
export function readSaveFromFile(file: File): Promise<SaveGame | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(parseSaveFromJSON(reader.result));
      } else {
        resolve(null);
      }
    };
    reader.onerror = () => resolve(null);
    reader.readAsText(file);
  });
}

// ── Clear all saves ────────────────────────────────────────────────────────────

/** Remove every save slot and the auto-save. */
export function clearAllSaves(): void {
  for (let i = 1; i <= MAX_SLOTS; i++) {
    localStorage.removeItem(slotKey(i));
  }
  localStorage.removeItem(AUTO_SAVE_KEY);
}
