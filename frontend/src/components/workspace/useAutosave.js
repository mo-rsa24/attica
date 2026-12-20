import { useCallback, useEffect, useRef, useState } from 'react';

const SAVE_DELAY_MS = 500;

/**
 * Saves `value` shortly after it stops changing. One save runs at a time, and a
 * change made during a save is sent straight after it. `flush` saves now and
 * resolves to whether the latest value reached the server.
 */
export default function useAutosave(value, persist, startDirty = false, enabled = true) {
  const [status, setStatus] = useState('saved');
  const latest = useRef(value);
  const saved = useRef(startDirty ? '' : JSON.stringify(value));
  const persistRef = useRef(persist);
  const running = useRef(null);
  const timer = useRef(null);

  useEffect(() => {
    persistRef.current = persist;
  }, [persist]);

  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  const flush = useCallback(() => {
    if (!enabledRef.current) return Promise.resolve(true);
    clearTimeout(timer.current);
    if (running.current) return running.current;
    const job = (async () => {
      try {
        while (JSON.stringify(latest.current) !== saved.current) {
          const snapshot = latest.current;
          setStatus('saving');
          await persistRef.current(snapshot);
          saved.current = JSON.stringify(snapshot);
        }
        setStatus('saved');
        return true;
      } catch {
        setStatus('error');
        return false;
      }
    })();
    // Cleared after assigning, because a job with nothing to save finishes immediately.
    running.current = job;
    job.finally(() => {
      if (running.current === job) running.current = null;
    });
    return job;
  }, []);

  useEffect(() => {
    latest.current = value;
    if (!enabled) return undefined;
    if (JSON.stringify(value) === saved.current) return undefined;
    setStatus('saving');
    timer.current = setTimeout(flush, SAVE_DELAY_MS);
    return () => clearTimeout(timer.current);
  }, [value, flush, enabled]);

  useEffect(() => () => { flush(); }, [flush]);

  return { status, flush };
}
