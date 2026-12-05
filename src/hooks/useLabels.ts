import { createContext, useContext, useEffect, useState } from 'react';
import {
  DEFAULT_LABELS,
  parseStoredLabels,
  resolveLabels,
} from '../domain/labels';
import type { LabelOverrides, Labels } from '../domain/labels';
import {
  loadLabels,
  readLabelHint,
  saveLabels,
} from '../services/label-storage';

/** The current titles; components read them instead of hard-coded text. */
export const LabelsContext = createContext<Labels>(DEFAULT_LABELS);

export function useLabels(): Labels {
  return useContext(LabelsContext);
}

/** Loads and saves the user's renamed titles. */
export function useLabelSettings() {
  const [overrides, setOverrides] = useState<LabelOverrides>(readLabelHint);

  useEffect(() => {
    let active = true;
    loadLabels().then(
      (saved) => {
        if (active) setOverrides(saved);
      },
      () => {
        // Keep the current names; storage problems surface elsewhere.
      },
    );
    return () => {
      active = false;
    };
  }, []);

  async function save(next: LabelOverrides) {
    const clean = parseStoredLabels(next);
    await saveLabels(clean);
    setOverrides(clean);
  }

  return { labels: resolveLabels(overrides), overrides, save };
}
