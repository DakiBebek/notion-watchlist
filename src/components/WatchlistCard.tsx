'use client';

import React, { useState } from 'react';
import { Plus, Minus, ExternalLink, MoreVertical, Edit2, Trash2, Maximize2, ChevronDown, Loader2, Check } from 'lucide-react';
import { WatchItem, WatchStatus } from '@/types/watchlist';

interface WatchlistCardProps {
  item: WatchItem;
  onUpdateStatus: (id: string, newStatus: WatchStatus) => Promise<void>;
  onIncrementEpisode: (id: string, currentEp: string) => Promise<void>;
  onDecrementEpisode?: (id: string, currentEp: string) => Promise<void>;
  onEdit: (item: WatchItem) => void;
  onDelete: (id: string) => Promise<void>;
  onImageClick?: (url: string, title: string) => void;
}

export default React.memo(function WatchlistCard({
  item,
  onUpdateStatus,
  onIncrementEpisode,
  onDecrementEpisode,
  onEdit,
  onDelete,
  onImageClick,
}: WatchlistCardProps) {
  const [isUpdating, setIsUpdating] = useState(false);
  const [isIncrementing, setIsIncrementing] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);

  const cardImage = (!imageError && ((item.icon && item.icon.startsWith('http')) ? item.icon : item.cover)) || null;

  const handleStatusChange = async (newStatus: WatchStatus) => {
    if (newStatus === item.status || isUpdating) return;
    setIsUpdating(true);
    try {
      await onUpdateStatus(item.id, newStatus);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleNextEpisode = async () => {
    if (isUpdating || isIncrementing) return;
    setIsIncrementing(true);
    try {
      await onIncrementEpisode(item.id, item.episode);
    } finally {
      setIsIncrementing(false);
    }
  };

  const handlePrevEpisode = async () => {
    if (isUpdating || isIncrementing || !onDecrementEpisode) return;
    setIsIncrementing(true);
    try {
      await onDecrementEpisode(item.id, item.episode);
    } finally {
      setIsIncrementing(false);
    }
  };

  const closeMenu = () => {
    setShowMenu(false);
    setConfirmingDelete(false);
  };

  const parsedEp = parseInt(item.episode, 10);
  const isNumericEpisode = !isNaN(parsedEp);
  const canIncrementEpisode = isNumericEpisode && item.status !== 'Finish';
  const canDecrementEpisode = canIncrementEpisode && parsedEp > 1 && !!onDecrementEpisode;

  // Minimalist monochrome status styling
  const getStatusBadge = (status: WatchStatus) => {
    switch (status) {
      case 'On Going':
        return {
          dot: 'bg-white',
          text: 'text-white',
          border: 'border-zinc-700 hover:border-zinc-500',
          bg: 'bg-zinc-900',
        };
      case 'Finish':
        return {
          dot: 'bg-zinc-500',
          text: 'text-zinc-400',
          border: 'border-zinc-850 hover:border-zinc-700',
          bg: 'bg-zinc-950/80',
        };
      case 'Watchlist':
      default:
        return {
          dot: 'bg-zinc-400',
          text: 'text-zinc-300',
          border: 'border-zinc-800 hover:border-zinc-700',
          bg: 'bg-zinc-900/60',
        };
    }
  };

  const statusStyle = getStatusBadge(item.status);

  return (
    <div
      className={`group relative rounded-2xl bg-zinc-950/90 border border-zinc-850 hover:border-zinc-700 p-3 sm:p-3.5 transition-all duration-200 flex flex-col justify-between minimal-card ${
        isUpdating ? 'opacity-60 pointer-events-none' : ''
      }`}
    >
      <div>
        {/* Cover / Header Poster */}
        <div className="relative mb-3 w-full aspect-[2/3] max-h-80 sm:max-h-96 rounded-xl overflow-hidden bg-zinc-900 border border-zinc-850 flex items-center justify-center">
          {cardImage ? (
            <button
              type="button"
              onClick={() => onImageClick?.(cardImage, item.title)}
              className="relative w-full h-full cursor-zoom-in group/img flex items-center justify-center overflow-hidden bg-zinc-950 text-left"
              title="Klik untuk melihat ukuran penuh"
              aria-label={`Lihat poster penuh ${item.title}`}
            >
              {/* Loading shimmer until image finishes loading */}
              {!imageLoaded && (
                <div className="absolute inset-0 bg-zinc-900 animate-shimmer" />
              )}

              {/* Blurred ambient background (decorative) */}
              <img
                src={cardImage}
                alt=""
                aria-hidden="true"
                loading="lazy"
                decoding="async"
                className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-25 scale-125 pointer-events-none select-none"
              />
              {/* Uncropped full image */}
              <img
                src={cardImage}
                alt={item.title}
                loading="lazy"
                decoding="async"
                onLoad={() => setImageLoaded(true)}
                onError={() => setImageError(true)}
                className={`relative z-10 w-full h-full object-contain p-1 transition-all duration-300 drop-shadow-md group-hover/img:scale-[1.03] ${
                  imageLoaded ? 'opacity-100' : 'opacity-0'
                }`}
              />

              {/* Mobile touch zoom indicator */}
              <div className="sm:hidden absolute bottom-2 right-2 z-20 p-1.5 rounded-lg bg-black/70 backdrop-blur-sm text-white/80 border border-white/15 pointer-events-none">
                <Maximize2 className="w-3 h-3" />
              </div>

              {/* Hover Zoom Hint (desktop) */}
              <div className="hidden sm:flex absolute inset-0 z-20 bg-black/45 opacity-0 group-hover/img:opacity-100 transition-opacity duration-200 items-center justify-center pointer-events-none">
                <div className="p-1.5 px-3 rounded-lg bg-black/85 backdrop-blur-md text-white border border-white/20 shadow-lg transform scale-95 group-hover/img:scale-100 transition-transform flex items-center gap-1.5 text-xs font-medium">
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Lihat Full</span>
                </div>
              </div>
            </button>
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-zinc-900 via-zinc-900/80 to-zinc-950 flex flex-col items-center justify-center p-4 text-center">
              {item.icon ? (
                <div className="w-11 h-11 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-center text-xl shadow-inner mb-2 overflow-hidden">
                  {item.icon.startsWith('http') ? (
                    <img src={item.icon} alt="icon" className="w-full h-full object-cover" />
                  ) : (
                    item.icon
                  )}
                </div>
              ) : (
                <div className="w-10 h-10 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-center text-xs font-mono font-bold text-zinc-300 mb-2">
                  {item.title.substring(0, 2).toUpperCase()}
                </div>
              )}
              <span className="text-[11px] font-mono text-zinc-500 truncate max-w-[90%]">
                {item.title}
              </span>
            </div>
          )}
        </div>

        {/* Title & Action Menu */}
        <div className="flex items-start justify-between gap-1.5 mt-2 min-h-[2.25rem]">
          <h3
            className="font-medium text-xs sm:text-sm text-zinc-100 group-hover:text-white tracking-tight line-clamp-2 leading-snug flex-1 transition-colors"
            title={item.title}
          >
            {item.title}
          </h3>

          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowMenu(!showMenu);
                setConfirmingDelete(false);
              }}
              className="p-1.5 -mr-1.5 -mt-0.5 rounded-lg text-zinc-500 hover:text-white hover:bg-zinc-900 transition"
              title="Menu Opsi"
              aria-label={`Opsi untuk ${item.title}`}
              aria-expanded={showMenu}
            >
              <MoreVertical className="w-3.5 h-3.5" />
            </button>

            {showMenu && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={closeMenu}
                />
                <div className="absolute right-0 mt-1 w-44 rounded-xl bg-zinc-950/95 backdrop-blur-xl border border-zinc-800 shadow-2xl py-1 z-30 text-xs text-zinc-300 animate-scale-in">
                  <button
                    type="button"
                    onClick={() => {
                      closeMenu();
                      onEdit(item);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 hover:bg-zinc-900 hover:text-white text-left transition"
                  >
                    <Edit2 className="w-3.5 h-3.5 text-zinc-400" />
                    Edit Tontonan
                  </button>
                  <div className="my-1 border-t border-zinc-850" />
                  {!confirmingDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(true)}
                      className="w-full flex items-center gap-2 px-3 py-2 text-rose-400 hover:bg-rose-500/10 text-left transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Hapus / Arsip
                    </button>
                  ) : (
                    <div className="px-2.5 py-2 space-y-2">
                      <p className="text-[11px] text-zinc-400 leading-tight">
                        Yakin hapus dari Notion?
                      </p>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmingDelete(false)}
                          className="flex-1 py-1 px-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 text-[11px] font-medium transition"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            closeMenu();
                            onDelete(item.id);
                          }}
                          className="flex-1 py-1 px-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 text-[11px] font-semibold transition"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Section: Episode Progress & Status */}
      <div className="mt-2.5 pt-2.5 border-t border-zinc-850 space-y-2">
        {/* Episode Row (Above Status Selector) */}
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="hidden sm:inline text-[10px] font-mono uppercase tracking-wider text-zinc-500">Eps</span>
            <span className="px-1.5 sm:px-2 py-0.5 text-[11px] font-mono font-medium tabular-nums whitespace-nowrap rounded-md bg-zinc-900 text-zinc-200 border border-zinc-800 shadow-inner">
              {item.episode === 'None' ? 'Belum Mulai' : item.episode === 'Movie' ? 'Movie' : `Ep. ${item.episode}`}
            </span>
          </div>

          {canIncrementEpisode ? (
            <div className="flex items-center gap-1 shrink-0">
              {canDecrementEpisode && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePrevEpisode();
                  }}
                  disabled={isIncrementing}
                  title="Kurangi episode (-1)"
                  aria-label={`Kurangi episode ${item.title}`}
                  className="inline-flex items-center justify-center w-5 h-5 sm:w-6 sm:h-[22px] rounded-md bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-800 transition active:scale-90 disabled:opacity-50"
                >
                  <Minus className="w-2.5 h-2.5 sm:w-3 sm:h-3 stroke-[2.5]" />
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleNextEpisode();
                }}
                disabled={isIncrementing}
                title="Tonton episode selanjutnya (+1)"
                aria-label={`Tambah episode ${item.title}`}
                className="inline-flex items-center gap-0.5 px-2 sm:px-2.5 py-0.5 text-[11px] font-mono font-semibold tabular-nums rounded-md bg-white hover:bg-zinc-200 text-black shadow-sm transition active:scale-90 disabled:opacity-50"
              >
                {isIncrementing ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <>
                    <Plus className="w-3 h-3 stroke-[3]" />
                    <span>1</span>
                  </>
                )}
              </button>
            </div>
          ) : item.status === 'Finish' ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-mono font-medium text-zinc-400 px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 shrink-0">
              <Check className="w-3 h-3 text-zinc-400" />
              <span>Tamat</span>
            </span>
          ) : null}
        </div>

        {/* Status Selector Row */}
        <div className="flex items-center justify-between gap-1.5">
          <div className="relative flex-1">
            <div className={`flex items-center justify-between w-full rounded-lg border text-xs font-mono font-medium py-1.5 pl-2.5 pr-7 transition cursor-pointer ${statusStyle.bg} ${statusStyle.border}`}>
              <div className="flex items-center gap-1.5 truncate">
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusStyle.dot}`} />
                <span className={`truncate ${statusStyle.text}`}>{item.status}</span>
              </div>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-500" />
            </div>

            {/* Native Select Overlay */}
            <select
              value={item.status}
              onChange={(e) => handleStatusChange(e.target.value as WatchStatus)}
              disabled={isUpdating}
              aria-label={`Ubah status ${item.title}`}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer text-xs"
            >
              <option value="On Going" className="bg-zinc-950 text-white">▶ On Going</option>
              <option value="Watchlist" className="bg-zinc-950 text-zinc-300">⏱ Watchlist</option>
              <option value="Finish" className="bg-zinc-950 text-zinc-400">✓ Finish</option>
            </select>
          </div>

          <a
            href={item.notionUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Buka di Notion"
            aria-label={`Buka ${item.title} di Notion`}
            className="p-1.5 text-zinc-500 hover:text-white rounded-lg hover:bg-zinc-900 border border-transparent hover:border-zinc-800 transition shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
});
