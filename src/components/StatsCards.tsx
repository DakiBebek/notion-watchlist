'use client';

import React from 'react';
import { WatchlistStats, WatchStatus } from '@/types/watchlist';
import { Layers, Play, Clock, CheckCircle2 } from 'lucide-react';

interface StatsCardsProps {
  stats: WatchlistStats;
  activeFilter: WatchStatus | 'All';
  onSelectFilter: (filter: WatchStatus | 'All') => void;
}

export default function StatsCards({ stats, activeFilter, onSelectFilter }: StatsCardsProps) {
  const cards = [
    {
      id: 'All' as const,
      label: 'Semua Tontonan',
      count: stats.total,
      icon: Layers,
    },
    {
      id: 'On Going' as const,
      label: 'Sedang Ditonton',
      count: stats.onGoing,
      icon: Play,
    },
    {
      id: 'Watchlist' as const,
      label: 'Rencana Nonton',
      count: stats.watchlist,
      icon: Clock,
    },
    {
      id: 'Finish' as const,
      label: 'Telah Selesai',
      count: stats.finish,
      icon: CheckCircle2,
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3.5 my-4 sm:my-5">
      {cards.map((c) => {
        const isActive = activeFilter === c.id;
        const Icon = c.icon;
        return (
          <button
            key={c.id}
            type="button"
            onClick={() => onSelectFilter(c.id)}
            aria-pressed={isActive}
            className={`group relative text-left p-3 sm:p-4 rounded-2xl border transition-all duration-200 cursor-pointer ${
              isActive
                ? 'bg-zinc-900 border-white text-white shadow-lg ring-1 ring-white/15'
                : 'bg-zinc-950/70 hover:bg-zinc-900/50 border-zinc-850 hover:border-zinc-700 text-zinc-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`text-[11px] font-mono uppercase tracking-wider truncate transition-colors ${
                  isActive ? 'text-white font-semibold' : 'text-zinc-400 group-hover:text-zinc-200'
                }`}
              >
                {c.label}
              </span>
              <div
                className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                  isActive
                    ? 'bg-white text-black'
                    : 'bg-zinc-900 text-zinc-500 border border-zinc-850 group-hover:text-zinc-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </div>
            </div>

            <div className="mt-2 sm:mt-2.5 flex items-baseline gap-1.5">
              <span className="text-xl sm:text-3xl font-bold tracking-tight text-white font-mono tabular-nums">
                {c.count}
              </span>
              <span className="text-[11px] sm:text-xs text-zinc-500 font-medium">judul</span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
