let _tokenGetter: (() => Promise<string | null>) | null = null;

export function setAuthTokenGetter(getter: () => Promise<string | null>) {
  _tokenGetter = getter;
}

export async function getAuthToken(): Promise<string | null> {
  if (!_tokenGetter) return null;
  try {
    return await _tokenGetter();
  } catch {
    return null;
  }
}

export function getBaseUrl(): string {
  return `https://${process.env.EXPO_PUBLIC_DOMAIN}`;
}

export async function apiFetch(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const token = await getAuthToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((init.headers as Record<string, string>) ?? {}),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  return fetch(`${getBaseUrl()}${path}`, {
    ...init,
    headers,
    // Prevent conditional requests — React Native fetch doesn't handle 304
    // (no body) and apiJson would throw on it.
    cache: "no-store",
  } as RequestInit);
}

export async function apiJson<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const res = await apiFetch(path, init);
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(text || `API error ${res.status}`);
  }
  return res.json() as Promise<T>;
}
