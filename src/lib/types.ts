export type Track = {
  id: string; title: string; artist: string; art: string;
  source: 'demo' | 'youtube' | 'audio'; youtubeId?: string; audioUrl?: string;
  bpm?: number; root?: number; sc?: number[];
};
