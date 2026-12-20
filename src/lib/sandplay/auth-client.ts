/** H5 摆台登录态（独立于原有身份口令登录） */
export interface SandplayAuth {
  token: string;
  user: { id: string; nickname: string; avatarUrl?: string };
}

const KEY = 'sandplay-auth-v1';

export function getSandplayAuth(): SandplayAuth | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    if (v && typeof v.token === 'string') return v as SandplayAuth;
  } catch {
    /* ignore */
  }
  return null;
}

export function setSandplayAuth(a: SandplayAuth): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(a));
  } catch {
    /* ignore */
  }
}

export function clearSandplayAuth(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function sandplayApi(path: string): string {
  return `${PROJECT_DOMAIN || ''}${path}`;
}

export async function sandplayFetch(
  path: string,
  options: RequestInit = {},
  token?: string,
): Promise<any> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(sandplayApi(path), { ...options, headers });
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    /* ignore */
  }
  if (!res.ok) {
    const msg = json?.message || json?.msg || `请求失败（${res.status}）`;
    throw new Error(String(msg));
  }
  return json;
}
