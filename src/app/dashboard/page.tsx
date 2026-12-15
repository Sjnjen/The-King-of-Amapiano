'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, supabase } from '@/lib/supabase-browser';
import { useSession } from '@/lib/use-session';

type Sub = { id: string; song_title: string; status: string; created_at: string; promotion_packages: { name: string } | null;
  promotion_orders: { status: string; amount_cents: number; currency: string }[]; promotion_status_history: { to_status: string; created_at: string }[] };
type Note = { id: string; title: string; body: string | null; read: boolean };
const label = (s: string) => s.replaceAll('_', ' ');

export default function Dashboard() {
  const { session, ready } = useSession(), [subs, setSubs] = useState<Sub[] | null>(null), [notes, setNotes] = useState<Note[]>([]), [err, setErr] = useState('');
  useEffect(() => {
    if (!supabase || !session) return;
    supabase.from('music_submissions').select('id,song_title,status,created_at,promotion_packages(name),promotion_orders(status,amount_cents,currency),promotion_status_history(to_status,created_at)').order('created_at', { ascending: false })
      .then(({ data }) => setSubs((data ?? []) as unknown as Sub[]));
    supabase.from('notifications').select('id,title,body,read').order('created_at', { ascending: false }).limit(10).then(({ data }) => setNotes((data ?? []) as Note[]));
  }, [session]);
  async function pay(id: string) {
    setErr(''); const r = await api<{ authorizationUrl?: string; error?: string }>('/api/paystack/initialize', { method: 'POST', body: JSON.stringify({ submissionId: id }) });
    if (r.ok && r.data.authorizationUrl) location.href = r.data.authorizationUrl; else setErr(r.data.error ?? 'Could not start the payment.');
  }
  if (!ready) return <main className="page"><p className="muted">Loading...</p></main>;
  if (!supabase) return <main className="page"><h1>Dashboard</h1><p className="muted">This feature needs configuration (Supabase keys).</p></main>;
  if (!session) return <main className="page"><h1>Dashboard</h1><p>Sign in to see your submissions. <Link href="/login" className="chip">Sign in</Link></p></main>;
  return (
    <main className="page">
      <h1>Your promotion dashboard</h1>
      {err && <p className="err" role="alert">{err}</p>}
      {notes.length > 0 && <section aria-label="Messages"><h2>Messages</h2>{notes.map(n => <div className="panel" key={n.id}><h3>{n.title}</h3><p className="muted">{n.body}</p></div>)}</section>}
      <h2>Submissions</h2>
      {subs === null && <p className="muted">Loading...</p>}
      {subs && !subs.length && <p className="muted">You have not submitted any music yet. <Link href="/promote" className="chip">Promote your music</Link></p>}
      {subs?.map(s => (
        <div className="panel" key={s.id}>
          <h3>{s.song_title} <span className="pill">{label(s.status)}</span></h3>
          <p className="muted">Package: {s.promotion_packages?.name ?? 'None'}. Payment: {s.promotion_orders.at(-1) ? label(s.promotion_orders.at(-1)!.status) : 'not started'}.</p>
          {['submitted', 'awaiting_payment'].includes(s.status) && <button className="btn" onClick={() => pay(s.id)}>Pay now</button>}
          <details><summary>History</summary><ul>{[...s.promotion_status_history].sort((a, b) => a.created_at.localeCompare(b.created_at)).map((h, i) => <li key={i}>{label(h.to_status)}, {new Date(h.created_at).toLocaleString()}</li>)}</ul></details>
        </div>
      ))}
    </main>
  );
}
