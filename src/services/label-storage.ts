import { parseStoredLabels } from '../domain/labels';
import type { LabelOverrides } from '../domain/labels';

// A synchronous copy so renamed titles show immediately when the popup opens.
// Chrome storage stays the source of truth; both are parsed as untrusted.
const HINT_KEY = 'pocket-calendar:labels';

function hasChromeStorage(): boolean {
  return typeof chrome !== 'undefined' && !!chrome.storage?.local;
}

export function readLabelHint(): LabelOverrides {
  try {
    const text = localStorage.getItem(HINT_KEY);
    return text === null ? {} : parseStoredLabels(JSON.parse(text));
  } catch {
    return {};
  }
}

function writeLabelHint(overrides: LabelOverrides) {
  try {
    localStorage.setItem(HINT_KEY, JSON.stringify(overrides));
  } catch {
    // The hint only avoids a flash; saved names still load from storage.
  }
}

export async function loadLabels(): Promise<LabelOverrides> {
  if (!hasChromeStorage()) return readLabelHint();
  const data = await chrome.storage.local.get('labels');
  const overrides = parseStoredLabels(data.labels);
  writeLabelHint(overrides);
  return overrides;
}

export async function saveLabels(overrides: LabelOverrides): Promise<void> {
  // Re-validate at the storage boundary, whatever the caller passed.
  const clean = parseStoredLabels(overrides);
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ labels: clean });
  } else if (!import.meta.env.DEV) {
    throw new Error(
      'Chrome storage is unavailable. Your names have not been saved.',
    );
  }
  writeLabelHint(clean);
}
