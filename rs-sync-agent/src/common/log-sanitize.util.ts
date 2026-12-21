/**
 * Sanitasi pesan error/log agar tidak membocorkan path absolut server,
 * cuplikan kode, atau nama constraint DB ke UI.
 */

const WINDOWS_ABS_PATH = /[A-Za-z]:\\[^\s"']+/g;
const UNIX_ABS_PATH = /\/(?:home|root|usr|opt|var|tmp|app|srv|data|etc)\/[^\s"']+/g;
const CODE_SNIPPET = /at\s+\S+\s*\(\S+:\d+:\d+\)/g;
const SQL_CONSTRAINT = /(?:constraint|violates|foreign key|primary key|unique|NOT NULL|check constraint)\s*"?[A-Za-z0-9_]+"?/gi;
const STACK_TRACE = /Error:\s*\n\s*at\s.*/gs;

export function sanitizeMessage(raw: string, maxLen = 500): string {
  if (!raw) return '';

  let msg = raw;

  msg = msg.replace(STACK_TRACE, '');
  msg = msg.replace(CODE_SNIPPET, '');
  msg = msg.replace(WINDOWS_ABS_PATH, '[path]');
  msg = msg.replace(UNIX_ABS_PATH, '[path]');

  msg = msg.replace(SQL_CONSTRAINT, (m) => {
    if (/foreign key/i.test(m)) return 'foreign key constraint';
    if (/unique/i.test(m)) return 'unique constraint';
    if (/primary key/i.test(m)) return 'primary key constraint';
    if (/not null/i.test(m)) return 'not null constraint';
    if (/check constraint/i.test(m)) return 'check constraint';
    return 'constraint';
  });

  msg = msg.replace(/\s+/g, ' ').trim();

  if (msg.length > maxLen) {
    msg = msg.slice(0, maxLen) + '...';
  }

  return msg;
}