import { useEffect, useState } from 'react';
import { clientConfig } from '../../config/clientConfig';
import { requestJson } from './apiClient';

export interface ServerHealthPayload {
  status: string;
  service: string;
}

export type ServerConnectionState = 'connected' | 'disconnected' | 'checking';

export async function checkServerHealth(signal?: AbortSignal): Promise<boolean> {
  try {
    const { data } = await requestJson<ServerHealthPayload>('/health', {
      signal,
      skipUnauthorizedHandler: true,
    });
    return data.status === 'UP';
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    return false;
  }
}

export function useServerHealth(pollIntervalMs = clientConfig.HEALTH_POLL_INTERVAL_MS): ServerConnectionState {
  const [state, setState] = useState<ServerConnectionState>('checking');

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const probe = async () => {
      try {
        const up = await checkServerHealth(controller.signal);
        if (active) {
          setState(up ? 'connected' : 'disconnected');
        }
      } catch {
        // Ignore abort on unmount
      }
    };

    void probe();
    const timer = window.setInterval(() => {
      void probe();
    }, pollIntervalMs);

    return () => {
      active = false;
      controller.abort();
      window.clearInterval(timer);
    };
  }, [pollIntervalMs]);

  return state;
}
