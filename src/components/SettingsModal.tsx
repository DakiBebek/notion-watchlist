'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  KeyRound,
  Database,
  Eye,
  EyeOff,
  Search,
  Loader2,
  Check,
  AlertCircle,
  LogOut,
  Image as ImageIcon,
} from 'lucide-react';
import { NotionCredentials, NotionDatabaseOption, WatchItem } from '@/types/watchlist';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentCreds: NotionCredentials;
  onUpdateCreds: (creds: NotionCredentials, items?: WatchItem[]) => void;
  onDisconnect: () => void;
}

export default function SettingsModal({
  isOpen,
  onClose,
  currentCreds,
  onUpdateCreds,
  onDisconnect,
}: SettingsModalProps) {
  const [token, setToken] = useState(currentCreds.token);
  const [databaseInput, setDatabaseInput] = useState(currentCreds.databaseId);
  const [imgbbKey, setImgbbKey] = useState('');
  const [showToken, setShowToken] = useState(false);

  const [databases, setDatabases] = useState<NotionDatabaseOption[]>([]);
  const [isSearchingDbs, setIsSearchingDbs] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setToken(currentCreds.token);
      setDatabaseInput(currentCreds.databaseId);
      setDatabases([]);
      setError(null);
      setInfo(null);
      if (typeof window !== 'undefined') {
        setImgbbKey(localStorage.getItem('imgbb_api_key') || '');
      }
    }
  }, [isOpen, currentCreds]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSaving, onClose]);

  if (!isOpen) return null;

  const handleDiscover = async () => {
    if (!token.trim()) {
      setError('Masukkan Notion API Key terlebih dahulu.');
      return;
    }

    setIsSearchingDbs(true);
    setError(null);
    setInfo(null);

    try {
      const res = await fetch('/api/notion/databases', {
        headers: { 'x-notion-token': token.trim() },
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Gagal mencari database');
      }

      const list: NotionDatabaseOption[] = json.data || [];
      setDatabases(list);
      if (list.length === 0) {
        setInfo('Token valid, tapi belum ada database yang dibagikan ke integration ini.');
      } else if (list.length === 1) {
        setDatabaseInput(list[0].id);
        setInfo(`Database "${list[0].title}" terpilih.`);
      }
    } catch (err: any) {
      setError(err.message || 'Gagal memeriksa API Key');
    } finally {
      setIsSearchingDbs(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (!token.trim() || !databaseInput.trim()) {
      setError('Notion API Key dan Database ID wajib diisi.');
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch('/api/watchlist', {
        headers: {
          'x-notion-token': token.trim(),
          'x-notion-database-id': databaseInput.trim(),
        },
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Koneksi gagal, periksa API Key & Database ID');
      }

      if (typeof window !== 'undefined') {
        if (imgbbKey.trim()) {
          localStorage.setItem('imgbb_api_key', imgbbKey.trim());
        } else {
          localStorage.removeItem('imgbb_api_key');
        }
      }

      const matchedDb = databases.find((d) => d.id === databaseInput.trim());
      onUpdateCreds(
        {
          token: token.trim(),
          databaseId: databaseInput.trim(),
          databaseTitle: json.meta?.databaseTitle || matchedDb?.title || 'Watchlist',
          databaseUrl: json.meta?.databaseUrl || matchedDb?.url || 'https://notion.so',
        },
        json.data || []
      );
      onClose();
    } catch (err: any) {
      setError(err.message || 'Gagal menyimpan pengaturan');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto animate-fade-in"
      onClick={() => !isSaving && onClose()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-2xl bg-zinc-950 border border-zinc-800 shadow-2xl p-6 text-zinc-100 my-8 animate-scale-in"
      >
        <div className="flex items-center justify-between pb-4 border-b border-zinc-850">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-zinc-900 border border-zinc-800 text-white flex items-center justify-center">
              <KeyRound className="w-4 h-4 stroke-[2]" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Pengaturan API Key</h2>
              <p className="text-[11px] font-mono text-zinc-500">
                Ganti akun Notion atau Database kapan saja
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-900 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {info && !error && (
          <div className="mt-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
            {info}
          </div>
        )}

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          {/* Notion Token */}
          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1.5">
              Notion API Key
            </label>
            <div className="relative">
              <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input
                type={showToken ? 'text' : 'password'}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="ntn_... atau secret_..."
                className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-white text-xs text-white focus:outline-none font-mono"
              />
              <button
                type="button"
                onClick={() => setShowToken(!showToken)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
              >
                {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <button
              type="button"
              onClick={handleDiscover}
              disabled={isSearchingDbs || !token.trim()}
              className="mt-2 w-full py-2 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs text-zinc-300 hover:text-white transition flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {isSearchingDbs ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Mencari Database...</span>
                </>
              ) : (
                <>
                  <Search className="w-3.5 h-3.5" />
                  <span>Cari Database dari API Key Ini</span>
                </>
              )}
            </button>
          </div>

          {databases.length > 0 && (
            <div className="max-h-32 overflow-y-auto space-y-1.5">
              {databases.map((db) => {
                const selected = databaseInput.trim() === db.id;
                return (
                  <button
                    type="button"
                    key={db.id}
                    onClick={() => setDatabaseInput(db.id)}
                    className={`w-full text-left px-3 py-2 rounded-xl border text-xs flex items-center justify-between transition ${
                      selected
                        ? 'bg-white text-black border-white font-semibold'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-600'
                    }`}
                  >
                    <span className="truncate">{db.title}</span>
                    <span className="text-[10px] font-mono opacity-60">{db.id.slice(0, 8)}…</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Database ID */}
          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1.5">
              Notion Database ID / URL
            </label>
            <div className="relative">
              <Database className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input
                type="text"
                value={databaseInput}
                onChange={(e) => setDatabaseInput(e.target.value)}
                placeholder="Database ID atau link Notion..."
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-white text-xs text-white focus:outline-none font-mono"
              />
            </div>
          </div>

          {/* Optional ImgBB Key */}
          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1.5 flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5" />
              ImgBB API Key (Opsional)
            </label>
            <input
              type="text"
              value={imgbbKey}
              onChange={(e) => setImgbbKey(e.target.value)}
              placeholder="Opsional, untuk upload file poster ke ImgBB..."
              className="w-full px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-white text-xs text-white placeholder-zinc-600 focus:outline-none font-mono"
            />
          </div>

          {/* Actions */}
          <div className="pt-3 flex items-center justify-between gap-2 border-t border-zinc-850">
            <button
              type="button"
              onClick={() => {
                onClose();
                onDisconnect();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 rounded-xl transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar / Hapus Key</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSaving}
                className="px-3 py-2 text-xs font-medium text-zinc-400 hover:text-white rounded-xl transition"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-black bg-white hover:bg-zinc-200 rounded-xl transition shadow-sm disabled:opacity-50"
              >
                {isSaving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                )}
                <span>{isSaving ? 'Menyimpan...' : 'Simpan & Hubungkan'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
