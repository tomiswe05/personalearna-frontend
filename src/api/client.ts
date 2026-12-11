import axios, { AxiosError, type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios';
import type { AuthResponse } from '../types/user';
import { childMode } from '../auth/childMode';

// The server's address. Set VITE_API_URL in .env.local to change it.
export const API_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:8000';

// ── Token storage ───────────────────────────────────────────────────
// Kept in localStorage so a refresh or a new tab stays logged in. The
// access token lasts 15 minutes; the refresh token is swapped for a new
// pair when it runs out (the server rotates it on every use).

const STORAGE_KEY = 'personalearn.auth';

export interface StoredTokens {
  accessToken: string;
  refreshToken: string;
}

export const tokens = {
  get(): StoredTokens | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as StoredTokens) : null;
    } catch {
      return null;
    }
  },
  set(auth: Pick<AuthResponse, 'accessToken' | 'refreshToken'>) {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ accessToken: auth.accessToken, refreshToken: auth.refreshToken }),
      );
    } catch {
      // Private mode or blocked storage: this tab still works until it reloads.
    }
  },
  clear() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // nothing to clear
    }
  },
  key: STORAGE_KEY,
};

// Fired when the session can't be renewed, so the app can send the user to Log In.
export const SESSION_EXPIRED_EVENT = 'personalearn:session-expired';

// ── Axios instance ──────────────────────────────────────────────────

export const api = axios.create({ baseURL: API_URL, timeout: 60_000 });

// A bare instance for the refresh call itself, so it never loops through the interceptor.
const bare = axios.create({ baseURL: API_URL, timeout: 30_000 });

api.interceptors.request.use((config) => {
  const current = tokens.get();
  if (current && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${current.accessToken}`;
  }
  // Child mode: learning and library requests act for the chosen child.
  const child = childMode.get();
  if (child && CHILD_MODE_PATH.test(config.url ?? '')) {
    config.params = { ...config.params, childId: child.childId };
  }
  return config;
});

// Paths that understand ?childId= (the library and personalizing). Course-id
// routes don't need it: the server checks the parent owns the child's course.
const CHILD_MODE_PATH = /^\/curriculum(\/(?!create$|teacher\/)[^/]+(\/(file|pdf|enroll|user-curriculum))?)?$/;

let refreshing: Promise<string | null> | null = null;

// One refresh at a time. Refresh tokens are single-use, so two parallel
// refreshes would look like token theft and log out every device. Inside a
// tab, callers share one promise; across tabs, a Web Lock serialises them and
// a tab that waited just picks up the pair the other tab already stored.
function refreshAccessToken(staleAccessToken: string): Promise<string | null> {
  if (!refreshing) {
    const run = () => doRefresh(staleAccessToken);
    const locked = navigator.locks?.request
      ? navigator.locks.request('personalearn-refresh', run)
      : run();
    refreshing = locked.finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

async function doRefresh(staleAccessToken: string): Promise<string | null> {
  const current = tokens.get();
  if (!current) return null;
  if (current.accessToken !== staleAccessToken) return current.accessToken; // another tab refreshed

  try {
    const { data } = await bare.post<AuthResponse>('/auth/refresh', {
      refreshToken: current.refreshToken,
    });
    tokens.set(data);
    return data.accessToken;
  } catch (error) {
    const status = (error as AxiosError).response?.status;
    if (status === 401 || status === 400 || status === 422) {
      tokens.clear();
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
      return null;
    }
    throw error; // network trouble: keep the tokens and let the caller show an error
  }
}

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean };

api.interceptors.response.use(undefined, async (error: AxiosError) => {
  const config = error.config as RetriableConfig | undefined;
  const sent = config?.headers?.Authorization;
  if (error.response?.status !== 401 || !config || config._retried || typeof sent !== 'string') {
    throw error;
  }

  const fresh = await refreshAccessToken(sent.replace(/^Bearer /, ''));
  if (!fresh) throw error;

  config._retried = true;
  config.headers.Authorization = `Bearer ${fresh}`;
  return api.request(config as AxiosRequestConfig);
});

// ── Errors ──────────────────────────────────────────────────────────
// Every server error is {code, message, details?}. message is written for
// the learner, so it can be shown as-is.

export interface ApiError {
  status: number | null;
  code: string;
  message: string;
}

export function toApiError(error: unknown): ApiError {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as { code?: string; message?: string } | undefined;
    if (error.response) {
      return {
        status: error.response.status,
        code: body?.code ?? 'ERROR',
        message: body?.message ?? 'Something went wrong. Please try again.',
      };
    }
    if (error.code === 'ERR_CANCELED') {
      return { status: null, code: 'CANCELED', message: 'Cancelled.' };
    }
    return {
      status: null,
      code: 'NETWORK',
      message: "We can't reach the server right now. Check your connection and try again.",
    };
  }
  return { status: null, code: 'ERROR', message: 'Something went wrong. Please try again.' };
}

export function errorMessage(error: unknown): string {
  return toApiError(error).message;
}
