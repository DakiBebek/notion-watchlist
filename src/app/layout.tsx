import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Watchlist — Notion Tracker',
  description: 'Track film, anime, and series synced with Notion database',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className={`dark ${plusJakarta.variable} ${jetbrainsMono.variable}`}>
      <body className="antialiased min-h-screen text-zinc-100 bg-[#09090b] font-sans selection:bg-white selection:text-black">
        {children}
      </body>
    </html>
  );
}
