'use client';
import type { ReactNode } from 'react';
import { PlayerProvider } from './PlayerProvider';
import { Nav } from './Nav';
import { PlayerBar } from './PlayerBar';

export function Shell({ children }: { children: ReactNode }) {
  return <PlayerProvider><div id="amb" /><div className="wrap"><Nav />{children}</div><PlayerBar /></PlayerProvider>;
}
