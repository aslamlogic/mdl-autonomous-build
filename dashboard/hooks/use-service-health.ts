'use client';

import { useEffect, useState } from 'react';

/**
 * useServiceHealth
 * ----------------
 * Polls the three core factory services and returns their health so the UI
 * can always show system status (Nielsen #1). Shared by the app shell and the
 * Deploy panel for consistency (#4).
 */
export type Health = 'healthy' | 'degraded' | 'offline' | 'online' | 'checking';

export interface ServicesHealth {
  fastapi: Health;
  n8n: Health;
  coolify: Health;
  backend?: any;
}

export function useServiceHealth(intervalMs = 20000): ServicesHealth {
  const [health, setHealth] = useState<ServicesHealth>({
    fastapi: 'checking',
    n8n: 'checking',
    coolify: 'checking',
  });

  useEffect(() => {
    let active = true;
    const check = async () => {
      // FastAPI
      let fastapi: Health = 'offline';
      let backend: any;
      try {
        const res = await fetch('/api/factory/health');
        if (res.ok) {
          const data = await res.json();
          backend = data?.backend;
          fastapi = data?.status === 'healthy' ? 'healthy' : data?.status === 'degraded' ? 'degraded' : 'offline';
        }
      } catch {
        fastapi = 'offline';
      }

      // n8n
      let n8n: Health = 'offline';
      try {
        const res = await fetch('/api/factory/proxy?target=n8n&endpoint=/healthz');
        const data = await res.json().catch(() => ({}));
        n8n = res.ok && data?.status && data.status < 400 ? 'online' : 'offline';
      } catch {
        n8n = 'offline';
      }

      // Coolify
      let coolify: Health = 'offline';
      try {
        const res = await fetch('/api/factory/proxy?target=coolify&endpoint=/api/v1/version');
        const data = await res.json().catch(() => ({}));
        coolify = res.ok && data?.status && data.status < 400 ? 'online' : 'offline';
      } catch {
        coolify = 'offline';
      }

      if (active) setHealth({ fastapi, n8n, coolify, backend });
    };
    check();
    const id = setInterval(check, intervalMs);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [intervalMs]);

  return health;
}
