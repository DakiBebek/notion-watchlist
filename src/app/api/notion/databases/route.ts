import { NextResponse } from 'next/server';
import { discoverNotionDatabases, NotionApiError } from '@/lib/notion';
import { getNotionCredentials } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const creds = getNotionCredentials(request, { requireDatabase: false });
  if (!creds) {
    return NextResponse.json(
      { success: false, error: 'Notion API Key wajib diisi' },
      { status: 401 }
    );
  }

  try {
    const databases = await discoverNotionDatabases(creds.token);
    return NextResponse.json({ success: true, data: databases });
  } catch (error: any) {
    console.error('Error in GET /api/notion/databases:', error);
    const status = error instanceof NotionApiError ? error.status : 500;
    return NextResponse.json(
      { success: false, error: error.message || 'Gagal memeriksa Notion API Key' },
      { status }
    );
  }
}
