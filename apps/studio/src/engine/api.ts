// Browser uses relative URLs (Vite proxies to the gateway); headless tests set BF_API.
export const API_BASE = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.BF_API ?? "";

export const api = (path: string) => `${API_BASE}${path}`;
