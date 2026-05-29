'use client';

import { useEffect, useRef, useState, useCallback } from 'react';

/**
 * useBuildStream
 * --------------
 * Subscribes to the /api/builds/stream Server-Sent Events endpoint for
 * near-real-time build updates (Nielsen #1). Falls back to polling if SSE is
 * unavailable (older proxies, etc.). Returns the latest builds array plus a
 * connection state for the UI to surface ("live" vs "reconnecting").
 */
export type StreamState = 'connecting' | 'live' | 'polling' | 'error';

export function useBuildStream(projectId?: string | null) {
  const [builds, setBuilds] = useState<any[]>([]);
  const [state, setState] = useState<StreamState>('connecting');
  const [lastUpdate, setLastUpdate] = useState<number>(0);
  const esRef = useRef<EventSource | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const reconnectRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const qs = projectId ? `?projectId=${encodeURIComponent(projectId)}` : '';

  const startPolling = useCallback(() => {
    if (pollRef.current) return;
    setState('polling');
    const poll = async () => {
      try {
        const res = await fetch(`/api/builds${qs}`);
        if (res.ok) {
          const data = await res.json();
          setBuilds(data ?? []);
          setLastUpdate(Date.now());
        }
      } catch {
        /* ignore */
      }
    };
    poll();
    pollRef.current = setInterval(poll, 5000);
  }, [qs]);

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const connect = useCallback(() => {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
      startPolling();
      return;
    }
    setState('connecting');
    const es = new EventSource(`/api/builds/stream${qs}`);
    esRef.current = es;

    es.addEventListener('builds', (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data);
        setBuilds(data ?? []);
        setLastUpdate(Date.now());
        setState('live');
        stopPolling();
      } catch {
        /* ignore */
      }
    });

    es.addEventListener('ping', () => {
      setState('live');
    });

    es.onopen = () => setState('live');

    es.onerror = () => {
      es.close();
      esRef.current = null;
      setState('error');
      // fall back to polling, and attempt to re-establish SSE shortly
      startPolling();
      if (reconnectRef.current) clearTimeout(reconnectRef.current);
      reconnectRef.current = setTimeout(connect, 10000);
    };
  }, [qs, startPolling, stopPolling]);

  useEffect(() => {
    connect();
    return () => {
      esRef.current?.close();
      esRef.current = null;
      stopPolling();
      if (reconnectRef.current) clearTimeout(reconnectRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qs]);

  return { builds, state, lastUpdate };
}
