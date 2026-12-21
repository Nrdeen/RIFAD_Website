/** Startup failures are logged without connection strings or secret values. */
export function redactStartupMessage(err: unknown): string {
  const message = err instanceof Error && err.message ? err.message : 'Failed to start server.';
  return message
    .replace(/postgres(?:ql)?:\/\/\S+/gi, 'postgres://[redacted]')
    .replace(/\b(password|secret|token|api[_-]?key|access[_-]?key)\s*[:=]\s*\S+/gi, '$1=[redacted]');
}
