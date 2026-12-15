'use client';
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/supabase-browser';
import { useSession } from '@/lib/use-session';

function Result() {
  const ref = useSearchParams().get('reference'), { session, ready } = useSession(), [s, setS] = useState<'checking' | 'paid' | 'pending' | 'failed' | 'error'>('checking');
  useEffect(() => {
    if (!ready || !session || !ref) return; let tries = 0, stop = false;
    const go = async () => {
      const r = await api<{ status?: string }>('/api/paystack/verify?reference=' + encodeURIComponent(ref));
      if (stop) return; if (!r.ok) return setS('error');
      if (r.data.status === 'paid' || r.data.status === 'failed') return setS(r.data.status);
      if (++tries < 6) setTimeout(go, 3000); else setS('pending');
    };
    go(); return () => { stop = true; };
  }, [ready, session, ref]);
  const text = { checking: 'Confirming your payment with Paystack...', paid: 'Payment confirmed. Your submission is now in review.', pending: 'Your payment is still processing. Refresh in a minute, or check your dashboard.', failed: 'The payment did not go through. You can try again from your dashboard.', error: 'We could not confirm this payment. Check your dashboard.' }[s];
  return <main className="page"><h1>Payment</h1><p role="status">{text}</p><Link className="chip" href="/dashboard">Go to dashboard</Link></main>;
}
export default function Payment() { return <Suspense><Result /></Suspense>; }
