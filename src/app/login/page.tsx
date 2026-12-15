'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase-browser';

export default function Login() {
  const r = useRouter(), [mode, setMode] = useState<'in' | 'up' | 'reset'>('in'), [email, setEmail] = useState(''), [pw, setPw] = useState('');
  const [msg, setMsg] = useState<{ t: 'err' | 'ok'; m: string } | null>(null), [busy, setBusy] = useState(false);
  if (!supabase) return <main className="page"><h1>Sign in</h1><p className="muted">Accounts need configuration: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.</p></main>;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg(null);
    try {
      const site = location.origin;
      const res = mode === 'in' ? await supabase!.auth.signInWithPassword({ email, password: pw })
        : mode === 'up' ? await supabase!.auth.signUp({ email, password: pw, options: { emailRedirectTo: site } })
        : await supabase!.auth.resetPasswordForEmail(email, { redirectTo: site });
      setBusy(false);
      if (res.error) return setMsg({ t: 'err', m: res.error.message });
      if (mode === 'in') r.push('/dashboard');
      else setMsg({ t: 'ok', m: mode === 'up' ? 'Check your email to verify your account, then sign in.' : 'If that email has an account, a reset link is on its way.' });
    } catch (error) {
      setBusy(false);
      const message = error instanceof Error ? error.message : 'Authentication could not connect.';
      setMsg({ t: 'err', m: message.includes('JSON') || message.includes('DOCTYPE') ? 'The authentication service returned a web page instead of a valid response. Check the Supabase URL and anonymous key in Render Environment.' : message });
    }
  };
  return (
    <main className="page">
      <h1>{mode === 'in' ? 'Sign in' : mode === 'up' ? 'Create your account' : 'Reset your password'}</h1>
      <form className="form" onSubmit={submit} style={{ marginTop: 16 }}>
        <label>Email<input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
        {mode !== 'reset' && <label>Password<input type="password" required minLength={8} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} value={pw} onChange={e => setPw(e.target.value)} /></label>}
        {msg && <p className={msg.t}>{msg.m}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Please wait' : mode === 'in' ? 'Sign in' : mode === 'up' ? 'Create account' : 'Send reset link'}</button>
        <p className="muted">
          {mode !== 'in' && <button type="button" className="chip" onClick={() => setMode('in')}>Sign in</button>}{' '}
          {mode !== 'up' && <button type="button" className="chip" onClick={() => setMode('up')}>Create account</button>}{' '}
          {mode !== 'reset' && <button type="button" className="chip" onClick={() => setMode('reset')}>Forgot password</button>}
        </p>
      </form>
    </main>
  );
}
