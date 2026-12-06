/**
 * Resolves an API path to the appropriate backend base URL:
 * - Server-side (SSR / Route Handlers): uses Vercel's bound `BACKEND_URL` at runtime.
 * - Browser-side: defaults to same-origin `/api` (routed by Vercel rewrites), or `NEXT_PUBLIC_API_BASE_URL` if set.
 */
function resolveApiUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  if (typeof window === "undefined") {
    const boundBackendUrl = process.env.BACKEND_URL;
    if (boundBackendUrl) {
      return new URL(`/api${normalizedPath}`, boundBackendUrl).toString();
    }
    const serverBase =
      process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000/api";
    return `${serverBase.replace(/\/+$/, "")}${normalizedPath}`;
  }

  const browserBase = process.env.NEXT_PUBLIC_API_BASE_URL || "/api";
  return `${browserBase.replace(/\/+$/, "")}${normalizedPath}`;
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("ci_token");
}

export function setSession(token: string, user: unknown) {
  if (typeof window === "undefined") return;
  localStorage.setItem("ci_token", token);
  localStorage.setItem("ci_user", JSON.stringify(user));
}

export function clearSession() {
  if (typeof window === "undefined") return;
  localStorage.removeItem("ci_token");
  localStorage.removeItem("ci_user");
}

export function getStoredUser() {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem("ci_user");
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(resolveApiUrl(path), {
    ...options,
    headers,
  });

  if (res.status === 401 && typeof window !== "undefined") {
    clearSession();
    if (!window.location.pathname.includes("/login")) {
      window.location.href = "/login";
    }
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || `Request failed (${res.status})`);
  }
  return data as T;
}
