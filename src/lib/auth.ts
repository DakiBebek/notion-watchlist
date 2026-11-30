export interface RequestNotionCredentials {
  token: string;
  databaseId: string;
}

/**
 * Extracts and normalizes a Notion Database UUID from a raw ID or full Notion URL.
 * Strips query parameters (?v=...) first so the view ID is never confused with the database ID.
 */
export function extractNotionDatabaseId(raw: string | null | undefined): string {
  if (!raw) return '';
  let cleaned = raw.trim();
  if (!cleaned) return '';

  // Remove query string and hash fragment (e.g. ?v=... is a view ID, not database ID)
  cleaned = cleaned.split('?')[0].split('#')[0];

  // Match UUID with dashes
  const uuidMatch = cleaned.match(
    /([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})/
  );
  if (uuidMatch) {
    return uuidMatch[1].toLowerCase();
  }

  // Match 32-char hex ID (usually at the end of a Notion URL slug or raw string)
  const hexMatches = cleaned.match(/([0-9a-fA-F]{32})/g);
  if (hexMatches && hexMatches.length > 0) {
    const hex = hexMatches[hexMatches.length - 1].toLowerCase();
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  return cleaned;
}

export function getNotionCredentials(
  request: Request,
  options: { requireDatabase?: boolean } = { requireDatabase: true }
): RequestNotionCredentials | null {
  const token = (request.headers.get('x-notion-token') || '').trim();
  const rawDbId = request.headers.get('x-notion-database-id') || '';
  const databaseId = extractNotionDatabaseId(rawDbId);

  if (!token) {
    return null;
  }

  if (options.requireDatabase !== false && !databaseId) {
    return null;
  }

  return { token, databaseId };
}
