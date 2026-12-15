import type { ReactNode } from 'react';
import { Shell } from '@/components/Shell';
import './globals.css';

export const metadata = {
  title: { default: 'The King of Amapiano', template: '%s | The King of Amapiano' },
  description: 'Discover. Experience. Amplify. Amapiano music, artists, videos and promotion.',
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  openGraph: { title: 'The King of Amapiano', description: 'Discover. Experience. Amplify.', type: 'website' as const },
  twitter: { card: 'summary_large_image' as const },
  icons: { icon: '/tka-crown.svg', shortcut: '/tka-crown.svg' },
};
export default function Root({ children }: { children: ReactNode }) {
  return (
    <html lang="en"><head>
      <link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&family=Inter:wght@400;500&family=JetBrains+Mono:wght@400&display=swap" rel="stylesheet" />
    </head><body><Shell>{children}</Shell></body></html>
  );
}
