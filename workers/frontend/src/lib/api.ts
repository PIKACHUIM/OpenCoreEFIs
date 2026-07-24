const BASE = "";

export async function api<T = unknown>(url: string, init?: RequestInit): Promise<{ success: boolean; data?: T; error?: string }> {
  const res = await fetch(`${BASE}${url}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
    credentials: "include",
  });
  return res.json();
}

export async function apiUpload(url: string, formData: FormData): Promise<{ success: boolean; data?: unknown; error?: string }> {
  const res = await fetch(`${BASE}${url}`, {
    method: "POST",
    body: formData,
    credentials: "include",
  });
  return res.json();
}
