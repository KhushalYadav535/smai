export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1";
export const BACKEND_ORIGIN =
  (process.env.NEXT_PUBLIC_BACKEND_ORIGIN ||
    API_BASE_URL.replace(/\/api\/v1\/?$/, "") ||
    "http://localhost:5000").replace(/\/+$/, "");

export class ApiError extends Error {
  code: string;
  status: number;
  details: Array<{ path?: string; message?: string }>;
  correlationId?: string;

  constructor(
    message: string,
    status = 500,
    code = "API_ERROR",
    details: Array<{ path?: string; message?: string }> = [],
    correlationId?: string
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    this.correlationId = correlationId;
  }
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("smm_token");
}

export function setStoredToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) {
    localStorage.setItem("smm_token", token);
  } else {
    localStorage.removeItem("smm_token");
  }
}

export function resolveAssetUrl(signedPath: string): string {
  if (!signedPath) return "";
  if (signedPath.startsWith("http") || signedPath.startsWith("data:")) return signedPath;
  return `${BACKEND_ORIGIN}${signedPath.startsWith("/") ? "" : "/"}${signedPath}`;
}

export function resolveAssetPreviewSrc(asset: {
  signedUrl: string;
  mimeType?: string;
  aiMetadata?: Record<string, any> | null;
}): string {
  if (asset?.mimeType === "image/svg+xml" && asset?.aiMetadata?.svgContent) {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(asset.aiMetadata.svgContent)}`;
  }
  return resolveAssetUrl(asset?.signedUrl || "");
}

export async function apiRequest<T = any>(
  path: string,
  options: {
    method?: string;
    body?: any;
    isFormData?: boolean;
    headers?: Record<string, string>;
    timeoutMs?: number;
  } = {}
): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const method = String(options.method || "GET").toUpperCase();
  if (!options.isFormData && options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  // §2.6: Automatically attach Idempotency-Key header on mutating API calls when not supplied
  if (["POST", "PATCH", "PUT", "DELETE"].includes(method) && !headers["Idempotency-Key"] && !headers["idempotency-key"]) {
    headers["Idempotency-Key"] =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }

  const timeoutMs = options.timeoutMs ?? 45000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      cache: "no-store",
      headers,
      signal: controller.signal,
      body: options.isFormData
        ? options.body
        : options.body !== undefined
        ? JSON.stringify(options.body)
        : undefined,
    });
  } catch (err: any) {
    if (err?.name === "AbortError") {
      throw new ApiError("Request timed out while waiting for the server. Please try again.", 408, "TIMEOUT");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errObj = data?.error;
    throw new ApiError(
      errObj?.message || `Request failed with status ${res.status}`,
      res.status,
      errObj?.code || "HTTP_ERROR",
      errObj?.details || [],
      errObj?.correlation_id
    );
  }

  return data as T;
}
