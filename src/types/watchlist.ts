export type WatchStatus = 'On Going' | 'Watchlist' | 'Finish';

export interface WatchItem {
  id: string;
  title: string;
  status: WatchStatus;
  statusColor?: string;
  episode: string;
  icon?: string | null;
  cover?: string | null;
  lastEditedTime: string;
  notionUrl: string;
}

export interface WatchlistStats {
  total: number;
  onGoing: number;
  watchlist: number;
  finish: number;
}

export interface NotionDatabaseOption {
  id: string;
  title: string;
  url: string;
  icon: string | null;
}

export interface NotionCredentials {
  token: string;
  databaseId: string;
  databaseTitle?: string;
  databaseUrl?: string;
}
