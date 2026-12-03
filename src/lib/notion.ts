import { NotionDatabaseOption, WatchItem, WatchStatus } from '@/types/watchlist';

const NOTION_VERSION = '2022-06-28';

export class NotionApiError extends Error {
  status: number;

  constructor(message: string, status = 500) {
    super(message);
    this.name = 'NotionApiError';
    this.status = status;
  }
}

function notionHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    'Notion-Version': NOTION_VERSION,
    'Content-Type': 'application/json',
  };
}

function parseNotionError(status: number, errorText: string): string {
  let code = '';
  let message = errorText;

  try {
    const parsed = JSON.parse(errorText);
    code = parsed.code || '';
    message = parsed.message || errorText;
  } catch {
    // Keep raw text
  }

  if (status === 401 || code === 'unauthorized') {
    return 'Notion API Key tidak valid atau sudah dicabut. Periksa kembali token kamu.';
  }
  if (status === 404 || code === 'object_not_found') {
    return 'Database Notion tidak ditemukan atau belum dihubungkan ke Integration (klik ⋯ → Connections di halaman database Notion kamu).';
  }
  if (status === 403 || code === 'restricted_resource') {
    return 'Integration kamu tidak memiliki akses ke database Notion ini.';
  }
  if (status === 400 && code === 'validation_error') {
    return `Format Database ID atau kolom Notion tidak cocok: ${message}`;
  }

  return message || `Notion API error (${status})`;
}

interface DatabaseSchema {
  databaseTitle: string;
  databaseUrl: string;
  titleKey: string;
  statusKey: string | null;
  statusType: 'status' | 'select' | null;
  episodeKey: string | null;
  episodeType: 'select' | 'number' | 'rich_text' | null;
}

// In-memory schema cache (best-effort per server instance) to avoid an extra
// Notion round-trip on every create/update/list request.
const SCHEMA_TTL_MS = 5 * 60 * 1000;
const schemaCache = new Map<string, { schema: DatabaseSchema; expires: number }>();

export async function getDatabaseSchema(
  token: string,
  databaseId: string
): Promise<DatabaseSchema> {
  const cacheKey = `${token.slice(-12)}:${databaseId}`;
  const cached = schemaCache.get(cacheKey);
  if (cached && cached.expires > Date.now()) {
    return cached.schema;
  }
  const schema = await fetchDatabaseSchema(token, databaseId);
  if (schemaCache.size > 200) schemaCache.clear();
  schemaCache.set(cacheKey, { schema, expires: Date.now() + SCHEMA_TTL_MS });
  return schema;
}

async function fetchDatabaseSchema(
  token: string,
  databaseId: string
): Promise<DatabaseSchema> {
  const response = await fetch(`https://api.notion.com/v1/databases/${databaseId}`, {
    method: 'GET',
    headers: notionHeaders(token),
    cache: 'no-store',
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new NotionApiError(parseNotionError(response.status, errorText), response.status);
  }

  const db = await response.json();
  const props: Record<string, any> = db.properties || {};

  const databaseTitle =
    (db.title || []).map((t: any) => t.plain_text).join('').trim() || 'Watchlist Database';
  const databaseUrl = db.url || 'https://notion.so';

  // Find Title property (prefer "Judul", fallback to any title property)
  let titleKey = 'Judul';
  const titleEntry =
    Object.entries(props).find(([k, v]) => k.toLowerCase() === 'judul' && v?.type === 'title') ||
    Object.entries(props).find(([, v]) => v?.type === 'title');
  if (titleEntry) {
    titleKey = titleEntry[0];
  }

  // Find Status property (prefer "Status", fallback to any status property)
  let statusKey: string | null = null;
  let statusType: 'status' | 'select' | null = null;
  const statusEntry =
    Object.entries(props).find(
      ([k, v]) => k.toLowerCase() === 'status' && (v?.type === 'status' || v?.type === 'select')
    ) || Object.entries(props).find(([, v]) => v?.type === 'status');
  if (statusEntry) {
    statusKey = statusEntry[0];
    statusType = statusEntry[1].type;
  }

  // Find Episode property (prefer "Episode")
  let episodeKey: string | null = null;
  let episodeType: 'select' | 'number' | 'rich_text' | null = null;
  const episodeEntry = Object.entries(props).find(
    ([k, v]) =>
      k.toLowerCase() === 'episode' &&
      (v?.type === 'select' || v?.type === 'number' || v?.type === 'rich_text')
  );
  if (episodeEntry) {
    episodeKey = episodeEntry[0];
    episodeType = episodeEntry[1].type;
  }

  return {
    databaseTitle,
    databaseUrl,
    titleKey,
    statusKey,
    statusType,
    episodeKey,
    episodeType,
  };
}

export async function discoverNotionDatabases(
  token: string
): Promise<NotionDatabaseOption[]> {
  const response = await fetch('https://api.notion.com/v1/search', {
    method: 'POST',
    headers: notionHeaders(token),
    body: JSON.stringify({
      filter: {
        value: 'database',
        property: 'object',
      },
      sort: {
        direction: 'descending',
        timestamp: 'last_edited_time',
      },
      page_size: 50,
    }),
    cache: 'no-store',
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new NotionApiError(parseNotionError(response.status, errorText), response.status);
  }

  const data = await response.json();
  return (data.results || []).map((db: any) => {
    const title =
      (db.title || []).map((t: any) => t.plain_text).join('').trim() || 'Database Tanpa Nama';

    let icon: string | null = null;
    if (db.icon) {
      if (db.icon.type === 'emoji') icon = db.icon.emoji;
      else if (db.icon.type === 'external') icon = db.icon.external?.url || null;
      else if (db.icon.type === 'file') icon = db.icon.file?.url || null;
    }

    return {
      id: db.id,
      title,
      url: db.url || 'https://notion.so',
      icon,
    };
  });
}

function formatNotionPage(page: any): WatchItem {
  const props: Record<string, any> = page.properties || {};

  // Title: prefer "Judul", fallback to any title property
  const titleProp =
    props.Judul?.type === 'title'
      ? props.Judul
      : Object.values(props).find((p: any) => p?.type === 'title');
  const titleArr = titleProp?.title || [];
  const title = titleArr.map((t: any) => t.plain_text).join('') || 'Tanpa Judul';

  // Status: prefer "Status", fallback to any status property
  const statusProp =
    props.Status || Object.values(props).find((p: any) => p?.type === 'status');
  const rawStatusName =
    statusProp?.status?.name || statusProp?.select?.name || 'Watchlist';
  const statusName = (
    ['On Going', 'Watchlist', 'Finish'].includes(rawStatusName)
      ? rawStatusName
      : 'Watchlist'
  ) as WatchStatus;
  const statusColor =
    statusProp?.status?.color || statusProp?.select?.color || 'yellow';

  // Episode: support select, number, or rich_text
  const epProp = props.Episode || Object.entries(props).find(([k]) => k.toLowerCase() === 'episode')?.[1];
  let episode = 'None';
  if (epProp) {
    if (epProp.type === 'select') {
      episode = epProp.select?.name || 'None';
    } else if (epProp.type === 'number') {
      episode = epProp.number !== null && epProp.number !== undefined ? String(epProp.number) : 'None';
    } else if (epProp.type === 'rich_text') {
      episode =
        (epProp.rich_text || []).map((t: any) => t.plain_text).join('').trim() || 'None';
    }
  }

  // Icon
  let icon: string | null = null;
  if (page.icon) {
    if (page.icon.type === 'emoji') {
      icon = page.icon.emoji;
    } else if (page.icon.type === 'external') {
      icon = page.icon.external.url;
    } else if (page.icon.type === 'file') {
      icon = page.icon.file.url;
    }
  }

  // Cover
  let cover: string | null = null;
  if (page.cover) {
    if (page.cover.type === 'external') {
      cover = page.cover.external.url;
    } else if (page.cover.type === 'file') {
      cover = page.cover.file.url;
    }
  }

  return {
    id: page.id,
    title,
    status: statusName,
    statusColor,
    episode,
    icon,
    cover,
    lastEditedTime: page.last_edited_time || new Date().toISOString(),
    notionUrl: page.url,
  };
}

export async function getWatchlist(
  token: string,
  databaseId: string
): Promise<{ items: WatchItem[]; databaseTitle: string; databaseUrl: string }> {
  // Fetch schema in parallel with the first query page instead of sequentially
  const schemaPromise = getDatabaseSchema(token, databaseId);
  schemaPromise.catch(() => {}); // avoid unhandled rejection if the query below throws first
  const allResults: any[] = [];
  let cursor: string | undefined = undefined;
  let pageCount = 0;

  do {
    const body: Record<string, any> = {
      sorts: [
        {
          timestamp: 'last_edited_time',
          direction: 'descending',
        },
      ],
      page_size: 100,
    };
    if (cursor) {
      body.start_cursor = cursor;
    }

    const response = await fetch(
      `https://api.notion.com/v1/databases/${databaseId}/query`,
      {
        method: 'POST',
        headers: notionHeaders(token),
        body: JSON.stringify(body),
        cache: 'no-store',
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new NotionApiError(parseNotionError(response.status, errorText), response.status);
    }

    const data = await response.json();
    allResults.push(...(data.results || []));
    cursor = data.has_more ? data.next_cursor : undefined;
    pageCount += 1;
  } while (cursor && pageCount < 5);

  const schema = await schemaPromise;

  return {
    items: allResults.map(formatNotionPage),
    databaseTitle: schema.databaseTitle,
    databaseUrl: schema.databaseUrl,
  };
}

function buildEpisodeProperty(
  episodeType: 'select' | 'number' | 'rich_text' | null,
  episode: string
) {
  if (episodeType === 'select') {
    return { select: { name: episode } };
  }
  if (episodeType === 'number') {
    const parsed = parseInt(episode, 10);
    return { number: isNaN(parsed) ? null : parsed };
  }
  if (episodeType === 'rich_text') {
    return { rich_text: [{ text: { content: episode } }] };
  }
  return undefined;
}

export async function createWatchItem(
  token: string,
  databaseId: string,
  params: {
    title: string;
    status?: WatchStatus;
    episode?: string;
    coverUrl?: string | null;
    iconUrl?: string | null;
  }
): Promise<WatchItem> {
  const schema = await getDatabaseSchema(token, databaseId);
  const { title, status = 'Watchlist', episode = 'None', coverUrl, iconUrl } = params;
  const imageUrl = iconUrl || coverUrl;

  const properties: Record<string, any> = {
    [schema.titleKey]: {
      title: [{ text: { content: title } }],
    },
  };

  if (schema.statusKey && schema.statusType) {
    properties[schema.statusKey] =
      schema.statusType === 'status'
        ? { status: { name: status } }
        : { select: { name: status } };
  }

  if (schema.episodeKey && schema.episodeType) {
    const epValue = buildEpisodeProperty(schema.episodeType, episode);
    if (epValue !== undefined) {
      properties[schema.episodeKey] = epValue;
    }
  }

  const payload: any = {
    parent: { database_id: databaseId },
    properties,
  };

  if (imageUrl && imageUrl.startsWith('http')) {
    payload.icon = {
      type: 'external',
      external: { url: imageUrl },
    };
    payload.cover = {
      type: 'external',
      external: { url: imageUrl },
    };
  }

  const response = await fetch('https://api.notion.com/v1/pages', {
    method: 'POST',
    headers: notionHeaders(token),
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new NotionApiError(parseNotionError(response.status, errorText), response.status);
  }

  const page = await response.json();
  return formatNotionPage(page);
}

export async function updateWatchItem(
  token: string,
  pageId: string,
  params: {
    title?: string;
    status?: WatchStatus;
    episode?: string;
    coverUrl?: string | null;
    iconUrl?: string | null;
  },
  databaseId?: string
): Promise<WatchItem> {
  const schema = databaseId
    ? await getDatabaseSchema(token, databaseId)
    : {
        databaseTitle: '',
        databaseUrl: '',
        titleKey: 'Judul',
        statusKey: 'Status',
        statusType: 'status' as const,
        episodeKey: 'Episode',
        episodeType: 'select' as const,
      };

  const properties: Record<string, any> = {};

  if (params.title !== undefined) {
    properties[schema.titleKey] = {
      title: [{ text: { content: params.title } }],
    };
  }

  if (params.status !== undefined && schema.statusKey && schema.statusType) {
    properties[schema.statusKey] =
      schema.statusType === 'status'
        ? { status: { name: params.status } }
        : { select: { name: params.status } };
  }

  if (params.episode !== undefined && schema.episodeKey && schema.episodeType) {
    const epValue = buildEpisodeProperty(schema.episodeType, params.episode);
    if (epValue !== undefined) {
      properties[schema.episodeKey] = epValue;
    }
  }

  const body: any = { properties };
  const imageUrl = params.iconUrl !== undefined ? params.iconUrl : params.coverUrl;

  if (imageUrl !== undefined) {
    if (imageUrl && imageUrl.startsWith('http')) {
      body.icon = {
        type: 'external',
        external: { url: imageUrl },
      };
      body.cover = {
        type: 'external',
        external: { url: imageUrl },
      };
    } else {
      body.icon = null;
      body.cover = null;
    }
  }

  const response = await fetch(`https://api.notion.com/v1/pages/${pageId}`, {
    method: 'PATCH',
    headers: notionHeaders(token),
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new NotionApiError(parseNotionError(response.status, errorText), response.status);
  }

  const page = await response.json();
  return formatNotionPage(page);
}

export async function deleteWatchItem(token: string, pageId: string): Promise<boolean> {
  const response = await fetch(`https://api.notion.com/v1/pages/${pageId}`, {
    method: 'PATCH',
    headers: notionHeaders(token),
    body: JSON.stringify({ archived: true }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new NotionApiError(parseNotionError(response.status, errorText), response.status);
  }

  return true;
}
