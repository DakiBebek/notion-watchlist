'use client';

import React, { useState } from 'react';
import {
  KeyRound,
  Eye,
  EyeOff,
  Database,
  AlertCircle,
  Loader2,
  Search,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  ArrowRight,
  Shield,
} from 'lucide-react';
import { NotionCredentials, NotionDatabaseOption, WatchItem } from '@/types/watchlist';

interface ConnectScreenProps {
  onConnect: (
    creds: NotionCredentials,
    initialItems?: WatchItem[]
  ) => void;
  initialError?: string | null;
}

export default function ConnectScreen({ onConnect, initialError }: ConnectScreenProps) {
  const [token, setToken] = useState('');
  const [databaseInput, setDatabaseInput] = useState('');
  const [showToken, setShowToken] = useState(false);

  const [databases, setDatabases] = useState<NotionDatabaseOption[]>([]);
  const [hasSearchedDbs, setHasSearchedDbs] = useState(false);
  const [isSearchingDbs, setIsSearchingDbs] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);

  const [error, setError] = useState<string | null>(initialError || null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(false);

  const fetchDatabases = async (apiKey: string): Promise<NotionDatabaseOption[] | null> => {
    setIsSearchingDbs(true);
    setError(null);
    setInfoMessage(null);

    try {
      const res = await fetch('/api/notion/databases', {
        headers: {
          'x-notion-token': apiKey.trim(),
        },
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Gagal memverifikasi Notion API Key');
      }

      const list: NotionDatabaseOption[] = json.data || [];
      setDatabases(list);
      setHasSearchedDbs(true);

      if (list.length === 0) {
        setInfoMessage(
          'API Key valid, tetapi belum ada database Notion yang dibagikan ke integration ini. Buka database Notion kamu → klik ⋯ → Connections → pilih integration kamu.'
        );
      } else if (list.length === 1 && !databaseInput.trim()) {
        setDatabaseInput(list[0].id);
        setInfoMessage(`Database "${list[0].title}" otomatis dipilih.`);
      }

      return list;
    } catch (err: any) {
      setError(err.message || 'Gagal mencari database Notion');
      setDatabases([]);
      return null;
    } finally {
      setIsSearchingDbs(false);
    }
  };

  const handleDiscoverClick = async () => {
    if (!token.trim()) {
      setError('Masukkan Notion API Key terlebih dahulu.');
      return;
    }
    await fetchDatabases(token);
  };

  const verifyAndConnect = async (apiKey: string, dbIdOrUrl: string) => {
    setIsConnecting(true);
    setError(null);

    try {
      const res = await fetch('/api/watchlist', {
        headers: {
          'x-notion-token': apiKey.trim(),
          'x-notion-database-id': dbIdOrUrl.trim(),
        },
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Gagal terhubung ke database Notion');
      }

      const matchedDb = databases.find((d) => d.id === dbIdOrUrl.trim());
      onConnect(
        {
          token: apiKey.trim(),
          databaseId: dbIdOrUrl.trim(),
          databaseTitle: json.meta?.databaseTitle || matchedDb?.title || 'Watchlist',
          databaseUrl: json.meta?.databaseUrl || matchedDb?.url || 'https://notion.so',
        },
        json.data || []
      );
    } catch (err: any) {
      setError(err.message || 'Gagal menghubungkan ke Notion');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    const trimmedToken = token.trim();
    if (!trimmedToken) {
      setError('Notion API Key wajib diisi.');
      return;
    }

    let targetDb = databaseInput.trim();

    // If user didn't fill Database ID yet, auto-discover first!
    if (!targetDb) {
      const found = await fetchDatabases(trimmedToken);
      if (!found) return;
      if (found.length === 1) {
        targetDb = found[0].id;
        setDatabaseInput(targetDb);
      } else if (found.length > 1) {
        setInfoMessage('Ditemukan beberapa database. Pilih salah satu database di bawah lalu klik Hubungkan.');
        return;
      } else {
        return;
      }
    }

    await verifyAndConnect(trimmedToken, targetDb);
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#09090b] text-zinc-100 p-4 relative overflow-hidden">
      {/* Ambient background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] bg-white/[0.03] rounded-full blur-3xl pointer-events-none" />

      <div className="relative w-full max-w-md rounded-3xl bg-zinc-950/85 border border-zinc-850 p-6 sm:p-8 backdrop-blur-xl shadow-2xl my-6">
        {/* Header */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-white mb-4 shadow-inner">
            <KeyRound className="w-6 h-6 stroke-[2]" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-white">Hubungkan Notion Kamu</h1>
          <p className="text-xs text-zinc-400 mt-1.5 max-w-xs leading-relaxed">
            Siapapun bisa memakai tracker ini dengan memasukkan{' '}
            <span className="text-zinc-200 font-medium">Notion API Key</span> masing-masing.
          </p>
        </div>

        {/* Error / Info Alerts */}
        {error && (
          <div className="mb-4 flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs leading-relaxed">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {infoMessage && !error && (
          <div className="mb-4 flex items-start gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs leading-relaxed">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
            <span>{infoMessage}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Notion API Key */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                Notion API Key (Token) <span className="text-zinc-500">*</span>
              </label>
              <a
                href="https://www.notion.so/my-integrations"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] text-zinc-400 hover:text-white inline-flex items-center gap-1 underline"
              >
                Buat Key <ExternalLink className="w-2.5 h-2.5" />
              </a>
            </div>
            <div className="relative">
              <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input
                type={showToken ? 'text' : 'password'}
                autoFocus
                placeholder="ntn_... atau secret_..."
                value={token}
                onChange={(e) => {
                  setToken(e.target.value);
                  if (error) setError(null);
                }}
                className="w-full pl-10 pr-10 py-3 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-white text-sm text-white placeholder-zinc-500 focus:outline-none transition font-mono"
              />
              <button
                type="button"
                onClick={() => setShowToken(!showToken)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 transition"
                title={showToken ? 'Sembunyikan' : 'Tampilkan'}
              >
                {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <button
              type="button"
              onClick={handleDiscoverClick}
              disabled={isSearchingDbs || !token.trim()}
              className="w-full py-2 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 text-xs font-medium text-zinc-300 hover:text-white transition flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {isSearchingDbs ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Mencari Database Notion...</span>
                </>
              ) : (
                <>
                  <Search className="w-3.5 h-3.5" />
                  <span>Cari Database Otomatis dari API Key</span>
                </>
              )}
            </button>
          </div>

          {/* Discovered Databases Picker */}
          {hasSearchedDbs && databases.length > 0 && (
            <div className="space-y-1.5">
              <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                Pilih Database ({databases.length} ditemukan)
              </label>
              <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                {databases.map((db) => {
                  const isSelected = databaseInput.trim() === db.id;
                  return (
                    <button
                      type="button"
                      key={db.id}
                      onClick={() => {
                        setDatabaseInput(db.id);
                        setError(null);
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded-xl border transition flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-white text-black border-white font-semibold'
                          : 'bg-zinc-900/80 border-zinc-800 text-zinc-200 hover:border-zinc-600'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm shrink-0">
                          {db.icon && !db.icon.startsWith('http') ? db.icon : '🗂️'}
                        </span>
                        <span className="text-xs truncate">{db.title}</span>
                      </div>
                      <span
                        className={`text-[10px] font-mono shrink-0 ${
                          isSelected ? 'text-zinc-700' : 'text-zinc-500'
                        }`}
                      >
                        {db.id.slice(0, 8)}…
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Database ID / URL */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
              Database ID atau Link Notion
            </label>
            <div className="relative">
              <Database className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input
                type="text"
                placeholder="Tempel link halaman database Notion atau ID..."
                value={databaseInput}
                onChange={(e) => {
                  setDatabaseInput(e.target.value);
                  if (error) setError(null);
                }}
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-white text-xs text-white placeholder-zinc-500 focus:outline-none transition font-mono"
              />
            </div>
            <p className="text-[11px] text-zinc-500">
              Kosongkan jika ingin deteksi otomatis saat klik tombol di bawah.
            </p>
          </div>

          <button
            type="submit"
            disabled={isConnecting || isSearchingDbs}
            className="w-full py-3 px-4 rounded-xl font-semibold text-sm bg-white hover:bg-zinc-200 text-black transition duration-150 active:scale-[0.98] shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isConnecting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Menghubungkan ke Notion...</span>
              </>
            ) : (
              <>
                <span>Hubungkan & Buka Watchlist</span>
                <ArrowRight className="w-4 h-4 stroke-[2.2]" />
              </>
            )}
          </button>
        </form>

        {/* Quick Setup Guide Accordion */}
        <div className="mt-5 pt-4 border-t border-zinc-850/80">
          <button
            type="button"
            onClick={() => setShowGuide(!showGuide)}
            className="w-full flex items-center justify-between text-xs font-medium text-zinc-400 hover:text-white transition"
          >
            <span>Panduan Setup Notion (Untuk Pengguna Baru)</span>
            {showGuide ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showGuide && (
            <ol className="mt-3 space-y-2 text-[11px] text-zinc-400 leading-relaxed list-decimal list-inside bg-zinc-900/60 border border-zinc-850 rounded-2xl p-3.5">
              <li>
                Buka{' '}
                <a
                  href="https://www.notion.so/my-integrations"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-white underline"
                >
                  notion.so/my-integrations
                </a>
                , buat Integration baru, lalu salin <code className="text-zinc-200">Internal Integration Secret</code> (<code className="text-zinc-200">ntn_...</code>).
              </li>
              <li>
                Buat Database di Notion dengan kolom: <strong className="text-zinc-200">Judul</strong> (Title),{' '}
                <strong className="text-zinc-200">Status</strong> (<code className="text-zinc-200">Watchlist</code>,{' '}
                <code className="text-zinc-200">On Going</code>, <code className="text-zinc-200">Finish</code>), dan{' '}
                <strong className="text-zinc-200">Episode</strong> (Select/Number).
              </li>
              <li>
                Di halaman database Notion kamu, klik menu <strong className="text-zinc-200">⋯</strong> di pojok kanan atas →{' '}
                <strong className="text-zinc-200">Connections</strong> → pilih Integration yang tadi dibuat.
              </li>
              <li>
                Masukkan API Key kamu di atas, lalu pilih database-nya. Selesai!
              </li>
            </ol>
          )}
        </div>

        {/* Footer note */}
        <div className="mt-4 pt-3 border-t border-zinc-850/60 flex items-center justify-center gap-1.5 text-[11px] font-mono text-zinc-500">
          <Shield className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          <span>API Key tersimpan lokal di browser kamu, bukan di server.</span>
        </div>
      </div>
    </div>
  );
}
