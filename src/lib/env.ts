export function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new ConfigError(name);
  return v;
}
export class ConfigError extends Error {
  constructor(public name_: string) { super(`Missing configuration: ${name_}`); }
}
export const configNeeded = (e: unknown) =>
  e instanceof ConfigError ? Response.json({ error: `This feature needs configuration (${e.name_}).` }, { status: 503 }) : null;
