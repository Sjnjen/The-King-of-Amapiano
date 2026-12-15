// In-memory limiter: fine for one instance. Swap for Upstash/Redis when running several serverless instances.
const hits = new Map<string, { n: number; t: number }>();
export function limited(key: string, max = 10, windowMs = 60_000) {
  const now = Date.now(), h = hits.get(key);
  if (!h || now - h.t > windowMs) { hits.set(key, { n: 1, t: now }); return false; }
  return ++h.n > max;
}
export const clientIp = (r: Request) => r.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
export const tooMany = () => Response.json({ error: 'Too many requests. Try again in a minute.' }, { status: 429 });
