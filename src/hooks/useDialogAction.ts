import { useRef, useState } from 'react';
import { errorMessage } from '../services/errors';

/** Runs one dialog save at a time, closing on success and showing the error otherwise. */
export function useDialogAction(isSaving: boolean) {
  const writing = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>, close: () => void) {
    if (isSaving || writing.current) return;
    writing.current = true;
    setPending(true);
    setError(null);
    try {
      await action();
      close();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      writing.current = false;
      setPending(false);
    }
  }

  return {
    busy: isSaving || pending,
    error,
    clearError: () => setError(null),
    run,
  };
}
