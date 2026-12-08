'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef, useDeferredValue } from 'react';
import Navbar from '@/components/Navbar';
import StatsCards from '@/components/StatsCards';
import WatchlistCard from '@/components/WatchlistCard';
import AddItemModal from '@/components/AddItemModal';
import EditItemModal from '@/components/EditItemModal';
import ImageLightbox from '@/components/ImageLightbox';
import ConnectScreen from '@/components/ConnectScreen';
import SettingsModal from '@/components/SettingsModal';
import SkeletonGrid from '@/components/SkeletonGrid';
import ToastContainer, { ToastMessage } from '@/components/Toast';
import { NotionCredentials, WatchItem, WatchStatus, WatchlistStats } from '@/types/watchlist';
import { Search, Film, AlertCircle, ArrowUpDown, ArrowUp, X, Plus, RotateCcw, KeyRound, ChevronDown } from 'lucide-react';

const STORAGE_KEYS = {
  TOKEN: 'wl_notion_token',
  DATABASE_ID: 'wl_notion_database_id',
  DB_TITLE: 'wl_notion_db_title',
  DB_URL: 'wl_notion_db_url',
  SORT_BY: 'wl_sort_by',
};

export default function HomePage() {
  const [items, setItems] = useState<WatchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);

  // User-provided Notion credentials (undefined = initializing, null = not connected)
  const [credentials, setCredentials] = useState<NotionCredentials | null | undefined>(undefined);

  // Filters, Search & Sorting
  const [activeFilter, setActiveFilter] = useState<WatchStatus | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);
  const [formatFilter, setFormatFilter] = useState<'all' | 'movie' | 'series'>('all');
  const [sortBy, setSortBy] = useState<
    'updatedDesc' | 'updatedAsc' | 'titleAsc' | 'titleDesc' | 'episodeDesc' | 'episodeAsc'
  >('updatedDesc');

  // Modals & Toasts
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<WatchItem | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; title: string } | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((type: ToastMessage['type'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((curr) => [...curr.slice(-3), { id, type, message }]);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((curr) => curr.filter((t) => t.id !== id));
  }, []);

  const getAuthHeaders = (creds: NotionCredentials | null | undefined = credentials): Record<string, string> => {
    if (!creds) return {};
    return {
      'x-notion-token': creds.token,
      'x-notion-database-id': creds.databaseId,
    };
  };

  const persistCredentials = (creds: NotionCredentials) => {
    localStorage.setItem(STORAGE_KEYS.TOKEN, creds.token);
    localStorage.setItem(STORAGE_KEYS.DATABASE_ID, creds.databaseId);
    if (creds.databaseTitle) {
      localStorage.setItem(STORAGE_KEYS.DB_TITLE, creds.databaseTitle);
    }
    if (creds.databaseUrl) {
      localStorage.setItem(STORAGE_KEYS.DB_URL, creds.databaseUrl);
    }
  };

  const clearPersistedCredentials = () => {
    localStorage.removeItem(STORAGE_KEYS.TOKEN);
    localStorage.removeItem(STORAGE_KEYS.DATABASE_ID);
    localStorage.removeItem(STORAGE_KEYS.DB_TITLE);
    localStorage.removeItem(STORAGE_KEYS.DB_URL);
    // Clean up legacy PIN storage if any
    localStorage.removeItem('wl_auth_pin');
    document.cookie = 'wl_pin=; path=/; max-age=0; SameSite=Lax';
  };

  // Fetch watchlist from Next.js API
  const fetchWatchlist = async (
    activeCreds: NotionCredentials | null | undefined = credentials,
    isManual = false
  ) => {
    if (!activeCreds) return;
    if (isManual) setIsRefreshing(true);
    setError(null);

    try {
      const res = await fetch('/api/watchlist', {
        headers: getAuthHeaders(activeCreds),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        if (res.status === 401) {
          setConnectError(json.error || 'Notion API Key tidak valid. Silakan masukkan kembali.');
          handleDisconnect();
          return;
        }
        throw new Error(json.error || 'Gagal mengambil data dari Notion');
      }

      setItems(json.data || []);
      if (json.meta) {
        const updatedCreds: NotionCredentials = {
          ...activeCreds,
          databaseTitle: json.meta.databaseTitle || activeCreds.databaseTitle,
          databaseUrl: json.meta.databaseUrl || activeCreds.databaseUrl,
        };
        setCredentials(updatedCreds);
        persistCredentials(updatedCreds);
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Terjadi kesalahan saat memuat watchlist');
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    const savedSort = localStorage.getItem(STORAGE_KEYS.SORT_BY);
    if (savedSort && ['updatedDesc', 'updatedAsc', 'titleAsc', 'titleDesc', 'episodeDesc', 'episodeAsc'].includes(savedSort)) {
      setSortBy(savedSort as any);
    }

    const savedToken = localStorage.getItem(STORAGE_KEYS.TOKEN);
    const savedDbId = localStorage.getItem(STORAGE_KEYS.DATABASE_ID);

    if (savedToken && savedDbId) {
      const loadedCreds: NotionCredentials = {
        token: savedToken,
        databaseId: savedDbId,
        databaseTitle: localStorage.getItem(STORAGE_KEYS.DB_TITLE) || undefined,
        databaseUrl: localStorage.getItem(STORAGE_KEYS.DB_URL) || undefined,
      };
      setCredentials(loadedCreds);
      fetchWatchlist(loadedCreds);
    } else {
      setCredentials(null);
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleConnect = (creds: NotionCredentials, initialItems?: WatchItem[]) => {
    setConnectError(null);
    setError(null);
    persistCredentials(creds);
    setCredentials(creds);

    if (initialItems) {
      setItems(initialItems);
      setLoading(false);
    } else {
      setLoading(true);
      fetchWatchlist(creds);
    }
  };

  const handleDisconnect = () => {
    clearPersistedCredentials();
    setCredentials(null);
    setItems([]);
    setError(null);
    setLoading(false);
  };

  // Keyboard shortcut: '/' focuses search input when no modal is open
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isAddOpen || isSettingsOpen || editingItem || lightboxImage) return;
      const target = e.target as HTMLElement | null;
      const isTyping = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      if (e.key === '/' && !isTyping) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAddOpen, isSettingsOpen, editingItem, lightboxImage]);

  // Show scroll-to-top button after scrolling down
  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 400);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Compute stats
  const stats: WatchlistStats = useMemo(() => {
    return {
      total: items.length,
      onGoing: items.filter((i) => i.status === 'On Going').length,
      watchlist: items.filter((i) => i.status === 'Watchlist').length,
      finish: items.filter((i) => i.status === 'Finish').length,
    };
  }, [items]);

  // Compute format counts for badges
  const formatCounts = useMemo(() => {
    const series = items.filter((i) => i.episode !== 'Movie' && i.episode !== 'None').length;
    const movie = items.filter((i) => i.episode === 'Movie').length;
    return { series, movie };
  }, [items]);

  // Filtered & Sorted items
  const filteredItems = useMemo(() => {
    const list = items.filter((item) => {
      if (activeFilter !== 'All' && item.status !== activeFilter) {
        return false;
      }

      if (formatFilter === 'movie' && item.episode !== 'Movie') {
        return false;
      }
      if (formatFilter === 'series' && (item.episode === 'Movie' || item.episode === 'None')) {
        return false;
      }

      if (deferredSearch.trim()) {
        const query = deferredSearch.toLowerCase();
        return item.title.toLowerCase().includes(query);
      }

      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'updatedDesc') {
        return new Date(b.lastEditedTime).getTime() - new Date(a.lastEditedTime).getTime();
      }
      if (sortBy === 'updatedAsc') {
        return new Date(a.lastEditedTime).getTime() - new Date(b.lastEditedTime).getTime();
      }
      if (sortBy === 'titleAsc') {
        return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
      }
      if (sortBy === 'titleDesc') {
        return b.title.localeCompare(a.title, undefined, { sensitivity: 'base' });
      }
      if (sortBy === 'episodeDesc') {
        const numA = parseInt(a.episode, 10) || 0;
        const numB = parseInt(b.episode, 10) || 0;
        return numB - numA;
      }
      if (sortBy === 'episodeAsc') {
        const numA = parseInt(a.episode, 10) || 0;
        const numB = parseInt(b.episode, 10) || 0;
        return numA - numB;
      }
      return 0;
    });
  }, [items, activeFilter, formatFilter, deferredSearch, sortBy]);

  // Refs so card handlers stay referentially stable (lets React.memo skip re-rendering cards)
  const itemsRef = useRef<WatchItem[]>(items);
  const credsRef = useRef<NotionCredentials | null | undefined>(credentials);
  itemsRef.current = items;
  credsRef.current = credentials;

  // Update Status Handler (Optimistic)
  const handleUpdateStatus = useCallback(async (id: string, newStatus: WatchStatus) => {
    const prevItems = [...itemsRef.current];
    setItems((curr) =>
      curr.map((it) => (it.id === id ? { ...it, status: newStatus } : it))
    );

    try {
      const res = await fetch(`/api/watchlist/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders(credsRef.current) },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Gagal update status');
      }
      showToast('success', `Status diubah ke ${newStatus}`);
    } catch (err: any) {
      showToast('error', `Gagal sinkron status ke Notion: ${err.message}`);
      setItems(prevItems);
    }
  }, [showToast]);

  // Increment Episode Handler (Optimistic)
  const handleIncrementEpisode = useCallback(async (id: string, currentEp: string) => {
    const epNum = parseInt(currentEp, 10);
    const nextEp = isNaN(epNum) ? '1' : String(epNum + 1);

    const prevItems = [...itemsRef.current];
    setItems((curr) =>
      curr.map((it) => (it.id === id ? { ...it, episode: nextEp } : it))
    );

    try {
      const res = await fetch(`/api/watchlist/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders(credsRef.current) },
        body: JSON.stringify({ episode: nextEp }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Gagal update episode');
      }
      showToast('success', `Progress diperbarui ke Ep. ${nextEp}`);
    } catch (err: any) {
      showToast('error', `Gagal update episode ke Notion: ${err.message}`);
      setItems(prevItems);
    }
  }, [showToast]);

  // Decrement Episode Handler (Optimistic)
  const handleDecrementEpisode = useCallback(async (id: string, currentEp: string) => {
    const epNum = parseInt(currentEp, 10);
    if (isNaN(epNum) || epNum <= 1) return;
    const prevEp = String(epNum - 1);

    const prevItems = [...itemsRef.current];
    setItems((curr) =>
      curr.map((it) => (it.id === id ? { ...it, episode: prevEp } : it))
    );

    try {
      const res = await fetch(`/api/watchlist/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders(credsRef.current) },
        body: JSON.stringify({ episode: prevEp }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Gagal update episode');
      }
      showToast('success', `Progress dikembalikan ke Ep. ${prevEp}`);
    } catch (err: any) {
      showToast('error', `Gagal update episode ke Notion: ${err.message}`);
      setItems(prevItems);
    }
  }, [showToast]);

  // Add Item Handler
  const handleAddItem = async (newItemData: {
    title: string;
    status: WatchStatus;
    episode: string;
    coverUrl?: string | null;
  }) => {
    const res = await fetch('/api/watchlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(newItemData),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Gagal menambahkan tontonan');
    }
    setItems((curr) => [data.data, ...curr]);
    showToast('success', `"${newItemData.title}" ditambahkan ke Notion`);
  };

  // Edit Item Handler
  const handleSaveEdit = async (
    id: string,
    data: { title: string; status: WatchStatus; episode: string; coverUrl?: string | null }
  ) => {
    const res = await fetch(`/api/watchlist/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data),
    });
    const result = await res.json();
    if (!res.ok || !result.success) {
      throw new Error(result.error || 'Gagal mengedit tontonan');
    }
    setItems((curr) =>
      curr.map((it) => (it.id === id ? result.data : it))
    );
    showToast('success', `"${data.title}" diperbarui`);
  };

  // Delete Item Handler
  const handleDeleteItem = useCallback(async (id: string) => {
    const prevItems = [...itemsRef.current];
    setItems((curr) => curr.filter((it) => it.id !== id));

    try {
      const res = await fetch(`/api/watchlist/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(credsRef.current),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Gagal menghapus item');
      }
      showToast('info', 'Tontonan dihapus dari Notion');
    } catch (err: any) {
      showToast('error', `Gagal menghapus dari Notion: ${err.message}`);
      setItems(prevItems);
    }
  }, [showToast]);

  const handleEditClick = useCallback((it: WatchItem) => setEditingItem(it), []);
  const handleImageClick = useCallback(
    (url: string, title: string) => setLightboxImage({ url, title }),
    []
  );

  // Initializing credentials state
  if (credentials === undefined) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#09090b]">
        <div className="w-7 h-7 border-2 border-white border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Not connected -> show ConnectScreen for user's own Notion API Key
  if (credentials === null) {
    return <ConnectScreen onConnect={handleConnect} initialError={connectError} />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#09090b] text-zinc-100 selection:bg-white selection:text-black">
      <Navbar
        onAddClick={() => setIsAddOpen(true)}
        onRefresh={() => fetchWatchlist(credentials, true)}
        isRefreshing={isRefreshing}
        onOpenSettings={() => setIsSettingsOpen(true)}
        databaseTitle={credentials.databaseTitle}
        databaseUrl={credentials.databaseUrl}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5">
        {/* Error banner if any */}
        {error && (
          <div className="mb-6 p-4 rounded-2xl bg-zinc-950 border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-white">Gagal tersambung ke Notion</p>
                <p className="text-xs text-zinc-400 mt-0.5">{error}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => setIsSettingsOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 transition"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Ubah API Key</span>
              </button>
              <button
                onClick={() => fetchWatchlist(credentials, true)}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-white text-black hover:bg-zinc-200 transition shadow-sm"
              >
                Coba Lagi
              </button>
            </div>
          </div>
        )}

        {/* Stats Row */}
        <StatsCards
          stats={stats}
          activeFilter={activeFilter}
          onSelectFilter={setActiveFilter}
        />

        {/* Search & Filters Controls */}
        <div className="my-4 sm:my-5 space-y-2.5">
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5 sm:gap-3">
            {/* Search Input with Clear Button */}
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Cari judul anime, film, series... (tekan /)"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setSearchQuery('');
                    e.currentTarget.blur();
                  }
                }}
                className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-zinc-950/80 border border-zinc-850 hover:border-zinc-700 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-white transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-white rounded-md transition"
                  title="Hapus pencarian"
                  aria-label="Hapus pencarian"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
              {/* Sorting Select */}
              <div className="relative flex items-center gap-1.5 pl-3 pr-7 py-2 rounded-xl bg-zinc-950/80 border border-zinc-850 hover:border-zinc-700 text-xs text-zinc-300 shrink-0 transition">
                <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 shrink-0 pointer-events-none" />
                <span className="text-zinc-500 hidden sm:inline pointer-events-none">Urutan:</span>
                <select
                  value={sortBy}
                  onChange={(e) => {
                    const val = e.target.value as any;
                    setSortBy(val);
                    localStorage.setItem(STORAGE_KEYS.SORT_BY, val);
                  }}
                  aria-label="Urutkan watchlist"
                  className="appearance-none bg-transparent text-xs text-zinc-200 font-medium focus:outline-none cursor-pointer pr-1"
                >
                  <option value="updatedDesc" className="bg-zinc-950 text-zinc-200">Update Terbaru</option>
                  <option value="updatedAsc" className="bg-zinc-950 text-zinc-200">Update Terlama</option>
                  <option value="titleAsc" className="bg-zinc-950 text-zinc-200">Judul (A → Z)</option>
                  <option value="titleDesc" className="bg-zinc-950 text-zinc-200">Judul (Z → A)</option>
                  <option value="episodeDesc" className="bg-zinc-950 text-zinc-200">Episode (Tertinggi)</option>
                  <option value="episodeAsc" className="bg-zinc-950 text-zinc-200">Episode (Terendah)</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-zinc-500 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
              </div>

              {/* Format Filter Tabs */}
              <div className="flex items-center p-1 rounded-xl bg-zinc-950/80 border border-zinc-850 text-xs shrink-0">
                <button
                  type="button"
                  onClick={() => setFormatFilter('all')}
                  className={`px-3 sm:px-3.5 py-1.5 rounded-lg transition font-medium ${
                    formatFilter === 'all'
                      ? 'bg-white text-black shadow-sm font-semibold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Semua
                </button>
                <button
                  type="button"
                  onClick={() => setFormatFilter('series')}
                  className={`px-3 sm:px-3.5 py-1.5 rounded-lg transition font-medium flex items-center gap-1.5 ${
                    formatFilter === 'series'
                      ? 'bg-white text-black shadow-sm font-semibold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <span>Series</span>
                  {formatCounts.series > 0 && (
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono tabular-nums ${
                        formatFilter === 'series'
                          ? 'bg-zinc-200 text-black'
                          : 'bg-zinc-900 text-zinc-400 border border-zinc-800'
                      }`}
                    >
                      {formatCounts.series}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setFormatFilter('movie')}
                  className={`px-3 sm:px-3.5 py-1.5 rounded-lg transition font-medium flex items-center gap-1.5 ${
                    formatFilter === 'movie'
                      ? 'bg-white text-black shadow-sm font-semibold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <span>Movie</span>
                  {formatCounts.movie > 0 && (
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono tabular-nums ${
                        formatFilter === 'movie'
                          ? 'bg-zinc-200 text-black'
                          : 'bg-zinc-900 text-zinc-400 border border-zinc-800'
                      }`}
                    >
                      {formatCounts.movie}
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Active filter summary */}
          {!loading && (activeFilter !== 'All' || formatFilter !== 'all' || searchQuery.trim() !== '') && (
            <div className="flex items-center justify-between text-xs text-zinc-400 px-1">
              <span className="font-mono tabular-nums">
                Menampilkan <strong className="text-white">{filteredItems.length}</strong> dari {items.length} tontonan
              </span>
              <button
                type="button"
                onClick={() => {
                  setActiveFilter('All');
                  setFormatFilter('all');
                  setSearchQuery('');
                }}
                className="inline-flex items-center gap-1 text-zinc-400 hover:text-white underline underline-offset-4 transition"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset filter</span>
              </button>
            </div>
          )}
        </div>

        {/* Content Grid / Skeletons */}
        {loading ? (
          <SkeletonGrid count={10} />
        ) : filteredItems.length === 0 ? (
          <div className="py-20 text-center rounded-3xl border border-dashed border-zinc-850 p-8 max-w-lg mx-auto bg-zinc-950/40">
            <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-zinc-800 mx-auto flex items-center justify-center text-zinc-400 mb-3 shadow-inner">
              <Film className="w-5 h-5 text-zinc-400" />
            </div>
            <h3 className="text-base font-semibold text-white">Tidak ada tontonan ditemukan</h3>
            <p className="text-xs text-zinc-500 mt-1.5 max-w-sm mx-auto leading-relaxed">
              {searchQuery
                ? `Tidak ada hasil yang cocok dengan kata kunci "${searchQuery}".`
                : 'Belum ada tontonan dalam filter ini.'}
            </p>
            <div className="mt-5 flex items-center justify-center gap-2">
              {searchQuery ? (
                <button
                  onClick={() => setSearchQuery('')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Pencarian</span>
                </button>
              ) : (
                <button
                  onClick={() => setIsAddOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-zinc-200 text-black shadow-md transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Tontonan</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-4 animate-fade-in">
            {filteredItems.map((item) => (
              <WatchlistCard
                key={item.id}
                item={item}
                onUpdateStatus={handleUpdateStatus}
                onIncrementEpisode={handleIncrementEpisode}
                onDecrementEpisode={handleDecrementEpisode}
                onEdit={handleEditClick}
                onDelete={handleDeleteItem}
                onImageClick={handleImageClick}
              />
            ))}
          </div>
        )}
      </main>

      {/* Settings / Switch API Key Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        currentCreds={credentials}
        onUpdateCreds={handleConnect}
        onDisconnect={handleDisconnect}
      />

      {/* Add Item Modal */}
      <AddItemModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onAdd={handleAddItem}
      />

      {/* Edit Item Modal */}
      <EditItemModal
        item={editingItem}
        isOpen={!!editingItem}
        onClose={() => setEditingItem(null)}
        onSave={handleSaveEdit}
      />

      {/* Image Fullscreen Lightbox Modal */}
      <ImageLightbox
        isOpen={!!lightboxImage}
        imageUrl={lightboxImage?.url || null}
        title={lightboxImage?.title || ''}
        onClose={() => setLightboxImage(null)}
      />

      {/* Scroll to Top Button */}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Kembali ke atas"
          title="Kembali ke atas"
          className="fixed bottom-5 left-5 z-40 p-2.5 rounded-full bg-zinc-950/90 hover:bg-white text-zinc-300 hover:text-black border border-zinc-800 hover:border-white backdrop-blur-md shadow-xl transition active:scale-95 animate-fade-in"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}

      {/* Toast Notifications */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
