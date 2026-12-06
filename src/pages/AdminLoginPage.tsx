import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Mail, ShieldCheck, AlertCircle, CheckCircle2, ArrowLeft } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

export default function AdminLoginPage() {
  const {
    user, loading, adminChecked, isAdmin, authNotice,
    signInWithEmail, signUpWithEmail, signInWithGoogle, signOut,
  } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  // Already an admin? Straight to the dashboard.
  useEffect(() => {
    if (!loading && user && adminChecked && isAdmin) navigate('/admin', { replace: true });
  }, [loading, user, adminChecked, isAdmin, navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || password.length < 6) { setError('Enter your email and a password of at least 6 characters.'); return; }
    setBusy(true); setError(''); setInfo('');
    if (mode === 'signup') {
      const { error: err, needsConfirmation } = await signUpWithEmail(email, password);
      setBusy(false);
      if (err) { setError(err); return; }
      if (needsConfirmation) {
        setInfo('Verification link sent. Open it, then sign in here. Admin access only applies to authorised emails.');
        setMode('signin'); setPassword('');
      }
      return;
    }
    const { error: err } = await signInWithEmail(email, password);
    setBusy(false);
    if (err) setError(err);
  };

  const google = async () => {
    setError('');
    const { error: err } = await signInWithGoogle('/admin/login');
    if (err) setError(err);
  };

  const shell = (children: React.ReactNode) => (
    <div className="min-h-screen bg-gradient-to-br from-violet-900 via-violet-800 to-indigo-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-white/15 flex items-center justify-center mx-auto mb-4">
            <ShieldCheck className="w-7 h-7 text-white" />
          </div>
          <h1 className="font-poppins font-bold text-2xl text-white">Admin Console</h1>
          <p className="text-violet-200 text-sm mt-1">Quantifix Technologies</p>
        </div>
        <div className="bg-white rounded-3xl shadow-2xl p-6 sm:p-8">{children}</div>
        <Link to="/" className="mt-5 flex items-center justify-center gap-1.5 text-sm text-violet-200 hover:text-white">
          <ArrowLeft className="w-4 h-4" /> Back to website
        </Link>
      </div>
    </div>
  );

  if (loading || (user && !adminChecked)) {
    return shell(<div className="flex justify-center py-8"><div className="w-8 h-8 border-2 border-violet-200 border-t-violet-700 rounded-full animate-spin" /></div>);
  }

  // Signed in, but not an administrator
  if (user && !isAdmin) {
    return shell(
      <div className="text-center">
        <AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
        <h2 className="font-poppins font-bold text-lg text-gray-900 mb-2">Not authorised</h2>
        <p className="text-sm text-gray-500 mb-1">
          <strong className="text-gray-700">{user.email ?? user.phone}</strong> does not have admin access.
        </p>
        <p className="text-xs text-gray-400 mb-6">
          Make sure this email is verified and listed as an administrator, then sign in again.
        </p>
        <button onClick={() => void signOut()} className="btn-primary w-full text-sm py-3">Sign out &amp; use another account</button>
      </div>,
    );
  }

  const input = 'w-full border-2 border-gray-200 focus:border-violet-500 focus:ring-2 focus:ring-violet-100 rounded-xl pl-10 pr-4 py-2.5 text-sm outline-none transition-all';
  const shownError = error || authNotice;

  return shell(
    <form onSubmit={submit} className="space-y-4">
      {info && (
        <div className="flex items-start gap-2 bg-green-50 border border-green-200 rounded-xl px-4 py-3 text-sm text-green-700">
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" /><span>{info}</span>
        </div>
      )}
      {shownError && (
        <div role="alert" className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" /><span>{shownError}</span>
        </div>
      )}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">Admin email</label>
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input type="email" autoComplete="username" value={email} onChange={e => { setEmail(e.target.value); setError(''); }} className={input} placeholder="admin@company.com" autoFocus />
        </div>
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">Password</label>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} value={password} onChange={e => { setPassword(e.target.value); setError(''); }} className={input} placeholder="••••••••" />
        </div>
      </div>
      <button type="submit" disabled={busy} className="w-full bg-violet-700 hover:bg-violet-800 disabled:opacity-50 text-white font-semibold rounded-xl py-3 text-sm transition-colors">
        {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in to Admin' : 'Create admin account'}
      </button>

      <div className="flex items-center gap-3"><div className="flex-1 h-px bg-gray-200" /><span className="text-xs text-gray-400">or</span><div className="flex-1 h-px bg-gray-200" /></div>

      <button type="button" onClick={() => void google()} className="w-full flex items-center justify-center gap-3 border-2 border-gray-200 hover:border-violet-300 hover:bg-violet-50 rounded-xl py-2.5 text-sm font-medium text-gray-700 transition-all">
        <svg className="w-5 h-5" viewBox="0 0 24 24">
          <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
          <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
          <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
          <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
        </svg>
        Continue with Google
      </button>

      <button type="button" onClick={() => { setMode(m => (m === 'signin' ? 'signup' : 'signin')); setError(''); setInfo(''); }} className="w-full text-xs text-violet-600 hover:text-violet-700 font-medium pt-1">
        {mode === 'signin' ? 'First time? Create your admin account' : 'Already have an account? Sign in'}
      </button>
    </form>,
  );
}
