import { NextResponse } from 'next/server';
import { updateWatchItem, deleteWatchItem, NotionApiError } from '@/lib/notion';
import { getNotionCredentials } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  const creds = getNotionCredentials(request, { requireDatabase: false });
  if (!creds) {
    return NextResponse.json(
      { success: false, error: 'Notion API Key diperlukan' },
      { status: 401 }
    );
  }

  try {
    const { id } = params;
    const body = await request.json();
    const { title, status, episode, coverUrl } = body;

    const updated = await updateWatchItem(
      creds.token,
      id,
      {
        title,
        status,
        episode,
        coverUrl,
      },
      creds.databaseId || undefined
    );

    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    console.error('Error in PATCH /api/watchlist/[id]:', error);
    const status = error instanceof NotionApiError ? error.status : 500;
    return NextResponse.json(
      { success: false, error: error.message || 'Gagal memperbarui item' },
      { status }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  const creds = getNotionCredentials(request, { requireDatabase: false });
  if (!creds) {
    return NextResponse.json(
      { success: false, error: 'Notion API Key diperlukan' },
      { status: 401 }
    );
  }

  try {
    const { id } = params;
    await deleteWatchItem(creds.token, id);
    return NextResponse.json({ success: true, message: 'Item archived in Notion' });
  } catch (error: any) {
    console.error('Error in DELETE /api/watchlist/[id]:', error);
    const status = error instanceof NotionApiError ? error.status : 500;
    return NextResponse.json(
      { success: false, error: error.message || 'Gagal menghapus item' },
      { status }
    );
  }
}
