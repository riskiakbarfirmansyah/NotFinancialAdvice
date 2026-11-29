const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("nfa_token");
}

export function setToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) {
    localStorage.setItem("nfa_token", token);
  } else {
    localStorage.removeItem("nfa_token");
  }
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  if (res.status === 401 && typeof window !== "undefined") {
    const pathname = window.location.pathname;
    if (pathname !== "/login" && pathname !== "/register") {
      setToken(null);
      window.location.href = "/login";
    }
  }

  const text = await res.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: text };
  }

  if (!res.ok) {
    throw new Error(data?.error || data?.message || "Terjadi kesalahan pada server");
  }
  return data as T;
}

export async function apiUpload(file: File): Promise<{ url: string; filename: string }> {
  const form = new FormData();
  form.append("file", file);
  return apiFetch<{ url: string; filename: string }>("/api/uploads", {
    method: "POST",
    body: form,
  });
}

export function buildExportUrl(
  format: "pdf" | "excel",
  params: Record<string, string>
): string {
  const token = getToken() || "";
  const search = new URLSearchParams({ ...params, token });
  return `${API_BASE}/api/reports/export/${format}?${search.toString()}`;
}
