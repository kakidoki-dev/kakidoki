export const GCD_API = "https://www.comics.org/api/v2/";
export const COVER_BUCKET = "comic-covers";
export const MAX_COVER_BYTES = 5 * 1024 * 1024;

export function catalogWindow(page: number) {
  const normalized = Number.isFinite(page) ? Math.floor(page) : 1;
  const current = Math.max(1, Math.min(100, normalized));
  const size = 25;
  const start = (current - 1) * size;
  // Supabase's end is inclusive: fetch one extra item to detect another page.
  return { page: current, size, start, end: start + size };
}

export const literalSearch = (value: string) => value.replace(/[\\%_]/g, "\\$&");

export function gcdApiUrl(value: string): string {
  const url = new URL(value, GCD_API);
  if (
    url.origin !== new URL(GCD_API).origin ||
    !url.pathname.startsWith("/api/v2/") ||
    url.username || url.password || url.hash
  ) throw new Error("GCD returned an unexpected pagination URL.");
  return url.href;
}

export function coverUrl(value: string, hosts: string[]): string {
  const url = new URL(value);
  if (
    url.protocol !== "https:" || url.port || url.username || url.password ||
    !hosts.includes(url.hostname)
  ) throw new Error("Cover host is not approved. Review GCD_COVER_HOSTS.");
  return url.href;
}

export type GcdSeries = { id: number; name: string; year_began: number | null };

export function seriesPage(value: unknown): { results: GcdSeries[]; next: string | null } {
  if (!value || typeof value !== "object" || !("results" in value) ||
    !Array.isArray(value.results) || !("next" in value) ||
    (value.next !== null && typeof value.next !== "string")) {
    throw new Error("Unexpected GCD series response.");
  }
  const results = value.results.map((item: unknown) => {
    if (!item || typeof item !== "object" || !("id" in item) ||
      !Number.isSafeInteger(item.id) || Number(item.id) <= 0 ||
      !("name" in item) || typeof item.name !== "string" || !item.name.trim()) {
      throw new Error("Invalid GCD series record; this page was not imported.");
    }
    const year = "year_began" in item ? item.year_began : null;
    return {
      id: Number(item.id), name: item.name.trim(),
      year_began: typeof year === "number" && Number.isInteger(year) && year >= 1 && year <= 3000 ? year : null,
    };
  });
  return { results, next: value.next ? gcdApiUrl(value.next) : null };
}

export async function coverBytes(response: Response): Promise<Uint8Array> {
  const type = response.headers.get("content-type")?.split(";")[0];
  if (!response.ok || !type || !["image/jpeg", "image/png", "image/webp", "image/avif"].includes(type)) {
    throw new Error("Cover download did not return a supported image.");
  }
  if (Number(response.headers.get("content-length")) > MAX_COVER_BYTES) {
    await response.body?.cancel();
    throw new Error("Cover exceeds the 5 MB limit.");
  }
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Cover download was empty.");
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > MAX_COVER_BYTES) throw new Error("Cover exceeds the 5 MB limit.");
      chunks.push(value);
    }
  } finally {
    await reader.cancel();
    reader.releaseLock();
  }
  if (!length) throw new Error("Cover download was empty.");
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return bytes;
}
