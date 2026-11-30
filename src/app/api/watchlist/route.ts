import { NextResponse } from 'next/server';
import { getWatchlist, createWatchItem, NotionApiError } from '@/lib/notion';
import { getNotionCredentials } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const creds = getNotionCredentials(request, { requireDatabase: true });
  if (!creds) {
    return NextResponse.json(
      { success: false, error: 'Notion API Key dan Database ID diperlukan' },
      { status: 401 }
    );
  }

  try {
    const result = await getWatchlist(creds.token, creds.databaseId);
    return NextResponse.json({
      success: true,
      data: result.items,
      meta: {
        databaseTitle: result.databaseTitle,
        databaseUrl: result.databaseUrl,
      },
    });
  } catch (error: any) {
    console.error('Error in GET /api/watchlist:', error);
    const status = error instanceof NotionApiError ? error.status : 500;
    return NextResponse.json(
      { success: false, error: error.message || 'Gagal mengambil data dari Notion' },
      { status }
    );
  }
}

export async function POST(request: Request) {
  const creds = getNotionCredentials(request, { requireDatabase: true });
  if (!creds) {
    return NextResponse.json(
      { success: false, error: 'Notion API Key dan Database ID diperlukan' },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const { title, status, episode, coverUrl } = body;

    if (!title || typeof title !== 'string' || !title.trim()) {
      return NextResponse.json(
        { success: false, error: 'Judul tontonan wajib diisi' },
        { status: 400 }
      );
    }

    const newItem = await createWatchItem(creds.token, creds.databaseId, {
      title: title.trim(),
      status: status || 'Watchlist',
      episode: episode || 'None',
      coverUrl: coverUrl || null,
    });

    return NextResponse.json({ success: true, data: newItem }, { status: 201 });
  } catch (error: any) {
    console.error('Error in POST /api/watchlist:', error);
    const status = error instanceof NotionApiError ? error.status : 500;
    return NextResponse.json(
      { success: false, error: error.message || 'Gagal menambahkan item' },
      { status }
    );
  }
}
