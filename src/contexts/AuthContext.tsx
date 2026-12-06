import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { AuthError, Session, User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

type AuthResult = { error: string | null };
type AuthContext_ = 'google' | 'email' | 'phone' | 'otp';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  adminChecked: boolean;
  isAdmin: boolean;
  authModalOpen: boolean;
  authNotice: string;
  clearAuthNotice: () => void;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  signInWithGoogle: (redirectPath?: string) => Promise<AuthResult>;
  signInWithEmail: (email: string, password: string) => Promise<AuthResult>;
  signUpWithEmail: (email: string, password: string) => Promise<AuthResult & { needsConfirmation: boolean }>;
  sendOtp: (phone: string) => Promise<AuthResult>;
  verifyOtp: (phone: string, token: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  refreshAdmin: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

/** Turn Supabase's technical errors into messages a visitor (or you) can act on. */
function friendlyError(err: AuthError | null, ctx: AuthContext_): string | null {
  if (!err) return null;
  const msg = (err.message || '').toLowerCase();
  const code = ((err as { code?: string }).code || '').toLowerCase();

  if (!isSupabaseConfigured) {
    return 'The site is missing its Supabase settings (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY). Add them in Netlify > Site configuration > Environment variables and redeploy.';
  }
  if (msg.includes('failed to fetch') || msg.includes('network')) {
    return 'Could not reach the server. Check your connection and try again.';
  }
  if (code === 'over_request_rate_limit' || code === 'over_sms_send_rate_limit' || msg.includes('rate limit')) {
    return 'Too many attempts. Please wait a minute and try again.';
  }

  if (ctx === 'google') {
    if (msg.includes('provider') && (msg.includes('not enabled') || msg.includes('unsupported'))) {
      return 'Google sign-in is not enabled yet. (Admin: enable Google under Supabase > Authentication > Providers.)';
    }
    return 'Could not start Google sign-in. Please try again.';
  }
  if (ctx === 'phone') {
    if (code === 'phone_provider_disabled' || (msg.includes('phone') && msg.includes('disabled'))) {
      return 'Mobile OTP is not enabled yet. (Admin: enable Phone + an SMS provider under Supabase > Authentication > Providers.)';
    }
    if (code === 'sms_send_failed' || msg.includes('sms')) {
      return 'The SMS could not be sent. Please check the number and try again shortly.';
    }
    if (msg.includes('invalid') && msg.includes('phone')) return 'Enter a valid mobile number.';
    return 'Could not send the OTP. Please try again or use Google / Email.';
  }
  if (ctx === 'otp') {
    if (code === 'otp_expired' || msg.includes('expired') || msg.includes('invalid') || msg.includes('token')) {
      return 'Invalid or expired code. Please request a new OTP.';
    }
    return 'Verification failed. Please try again.';
  }
  // email
  if (code === 'invalid_credentials' || msg.includes('invalid login')) return 'Invalid email or password.';
  if (code === 'email_not_confirmed' || msg.includes('not confirmed')) {
    return 'Please confirm your email first. We sent you a verification link.';
  }
  if (code === 'user_already_exists' || msg.includes('already registered')) {
    return 'This email is already registered. Try signing in instead.';
  }
  if (code === 'weak_password') return 'Choose a stronger password (at least 6 characters).';
  return err.message;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminChecked, setAdminChecked] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authNotice, setAuthNotice] = useState('');

  /**
   * The database is the source of truth for "is this person an admin".
   * We ask it via is_admin(); if the migration hasn't been run yet we fall back
   * to the role in the token (which the database still enforces on every write).
   */
  const checkAdminRole = useCallback(async (u: User | null) => {
    if (!u) {
      setIsAdmin(false);
      setAdminChecked(true);
      return;
    }
    try {
      const { data, error } = await supabase.rpc('is_admin');
      if (error) throw error;
      setIsAdmin(data === true);
    } catch {
      setIsAdmin(u.app_metadata?.role === 'admin');
    }
    setAdminChecked(true);
  }, []);

  const refreshAdmin = useCallback(async () => {
    setAdminChecked(false);
    // Refresh the token so a freshly-granted role shows up immediately
    await supabase.auth.refreshSession().catch(() => undefined);
    const { data } = await supabase.auth.getUser();
    await checkAdminRole(data.user ?? null);
  }, [checkAdminRole]);

  useEffect(() => {
    // Google/Supabase send failures back in the URL (?error=...&error_description=...)
    try {
      const params = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const desc = params.get('error_description') || hashParams.get('error_description');
      if (desc) {
        setAuthNotice(
          desc.toLowerCase().includes('database error')
            ? 'Sign-in failed while creating your account. Please try again or use another method.'
            : decodeURIComponent(desc.replace(/\+/g, ' ')),
        );
        setAuthModalOpen(true);
        window.history.replaceState({}, '', window.location.pathname);
      }
    } catch {
      /* ignore */
    }

    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      setUser(data.session?.user ?? null);
      await checkAdminRole(data.session?.user ?? null);
      setLoading(false);
    }).catch(() => { setAdminChecked(true); setLoading(false); });

    let listener: { subscription: { unsubscribe: () => void } } | null = null;
    try {
      const result = supabase.auth.onAuthStateChange((_event, newSession) => {
        setSession(newSession);
        setUser(newSession?.user ?? null);
        if (newSession) setAuthModalOpen(false);
        // Defer: never call supabase from inside the auth callback synchronously
        setTimeout(() => { void checkAdminRole(newSession?.user ?? null); }, 0);
      });
      listener = result.data;
    } catch {
      // Supabase not configured — auth features disabled
    }

    return () => listener?.subscription.unsubscribe();
  }, [checkAdminRole]);

  const openAuthModal = () => setAuthModalOpen(true);
  const closeAuthModal = () => setAuthModalOpen(false);
  const clearAuthNotice = () => setAuthNotice('');

  const signInWithGoogle = async (redirectPath?: string) => {
    // Always return to a clean URL on our own origin. This exact URL must be listed in
    // Supabase > Authentication > URL Configuration > Redirect URLs.
    const path = redirectPath ?? '/';
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}${path}`,
        queryParams: { prompt: 'select_account' },
      },
    });
    return { error: friendlyError(error, 'google') };
  };

  const signInWithEmail = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    return { error: friendlyError(error, 'email') };
  };

  const signUpWithEmail = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: window.location.origin },
    });
    // When email confirmation is ON, signUp returns a user but no session.
    const needsConfirmation = !error && !data.session;
    return { error: friendlyError(error, 'email'), needsConfirmation };
  };

  const sendOtp = async (phone: string) => {
    const { error } = await supabase.auth.signInWithOtp({
      phone,
      options: { shouldCreateUser: true },
    });
    return { error: friendlyError(error, 'phone') };
  };

  const verifyOtp = async (phone: string, token: string) => {
    const { error } = await supabase.auth.verifyOtp({ phone, token, type: 'sms' });
    return { error: friendlyError(error, 'otp') };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setIsAdmin(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user, session, loading, adminChecked, isAdmin, authModalOpen,
        authNotice, clearAuthNotice,
        openAuthModal, closeAuthModal,
        signInWithGoogle, signInWithEmail, signUpWithEmail,
        sendOtp, verifyOtp, signOut, refreshAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
