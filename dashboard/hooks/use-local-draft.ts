'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * useLocalDraft
 * -------------
 * Auto-saves form state to localStorage so users never lose work (Nielsen #6
 * recognition over recall, #3 user control). Debounced writes; SSR-safe.
 *
 *   const [form, setForm, { clear, restored }] = useLocalDraft('spec-upload', initial);
 */
export function useLocalDraft<T>(
  key: string,
  initial: T,
  debounceMs = 500
): [T, (v: T | ((prev: T) => T)) => void, { clear: () => void; restored: boolean }] {
  const storageKey = `asf-draft:${key}`;
  const [value, setValue] = useState<T>(initial);
  const [restored, setRestored] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Restore once on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        setValue(JSON.parse(raw));
        setRestored(true);
      }
    } catch {
      /* ignore corrupt drafts */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  // Debounced persist
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(value));
      } catch {
        /* quota / serialise error — ignore */
      }
    }, debounceMs);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [value, storageKey, debounceMs]);

  const clear = useCallback(() => {
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      /* ignore */
    }
    setRestored(false);
  }, [storageKey]);

  return [value, setValue, { clear, restored }];
}
