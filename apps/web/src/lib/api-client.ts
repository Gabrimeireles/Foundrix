const API_BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

/** Access token JWT (15min) — mantido só em memória, nunca em localStorage. */
let accessToken: string | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function getAccessToken() {
  return accessToken;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public body: unknown
  ) {
    super(typeof body === "object" && body && "message" in body ? String((body as { message: unknown }).message) : `Erro ${status}`);
  }
}

type RequestOptions = Omit<RequestInit, "body"> & { body?: unknown; skipAuthRetry?: boolean };

/**
 * Wrapper de fetch com: base URL, cookie de refresh sempre enviado
 * (credentials: "include"), Authorization Bearer automático, e uma única
 * tentativa de renovar o access token via /auth/refresh em caso de 401.
 */
export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, skipAuthRetry, headers, ...rest } = options;
  const isFormData = body instanceof FormData;

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    credentials: "include",
    headers: {
      // FormData: o browser define o Content-Type (multipart + boundary) sozinho — nunca setar na mão.
      ...(body !== undefined && !isFormData ? { "Content-Type": "application/json" } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...headers
    },
    body: body === undefined ? undefined : isFormData ? (body as FormData) : JSON.stringify(body)
  });

  if (response.status === 401 && !skipAuthRetry) {
    const refreshed = await tryRefreshAccessToken();
    if (refreshed) {
      return apiFetch<T>(path, { ...options, skipAuthRetry: true });
    }
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    throw new ApiError(response.status, errorBody);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

async function tryRefreshAccessToken(): Promise<boolean> {
  try {
    const data = await apiFetch<{ accessToken: string }>("/auth/refresh", { method: "POST", skipAuthRetry: true });
    setAccessToken(data.accessToken);
    return true;
  } catch {
    setAccessToken(null);
    return false;
  }
}
