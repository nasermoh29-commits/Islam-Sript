import React, { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, MailCheck } from 'lucide-react';
import { Link, useRouter } from '../lib/router.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import type { User } from '../types/index.ts';

function GoogleButton({
  label,
  onSuccess,
  onError,
}: {
  label: string;
  onSuccess: () => void;
  onError: (msg: string) => void;
}) {
  const { loginWithGoogle } = useAuth();
  const [busy, setBusy] = useState(false);

  const handleClick = async () => {
    setBusy(true);
    onError('');
    try {
      await loginWithGoogle();
      onSuccess();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in was cancelled or blocked.';
      onError(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      disabled={busy}
      onClick={handleClick}
      className="w-full flex items-center justify-center gap-3 px-4 py-2.5 rounded-md bg-white border border-[#E6E1D6] text-[#1C1917] font-medium text-sm hover:border-[#B8B0A0] transition-colors disabled:opacity-60"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
        />
        <path
          fill="#FBBC05"
          d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
        />
        <path
          fill="#EA4335"
          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.91 6.72-4.91Z"
        />
      </svg>
      <span>{busy ? 'Connecting to Google…' : label}</span>
    </button>
  );
}

export function LoginPage() {
  const { navigate } = useRouter();
  const { setUserDirect } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [resendInfo, setResendInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setUnverifiedEmail(null);
    setBusy(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, rememberMe }),
      });
      const json = (await res.json()) as {
        user?: User;
        error?: string;
        code?: string;
        email?: string;
      };
      if (res.ok && json.user) {
        setUserDirect(json.user);
        navigate('/dashboard');
        return;
      }
      if (json.code === 'EMAIL_NOT_VERIFIED' && json.email) {
        setUnverifiedEmail(json.email);
      }
      setError(json.error || 'Invalid email or password.');
    } catch {
      setError('Unable to log in right now.');
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    if (!unverifiedEmail) return;
    const res = await fetch('/api/auth/resend-verification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: unverifiedEmail }),
    });
    const json = (await res.json()) as { message?: string; error?: string };
    setResendInfo(json.message || json.error || 'Verification email sent.');
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-white border border-[#E6E1D6] rounded-xl p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
            Log In to Islam Script
          </h1>
          <p className="text-xs text-[#78716C]">Read. Listen. Reflect.</p>
        </div>

        <GoogleButton
          label="Continue with Google"
          onSuccess={() => navigate('/dashboard')}
          onError={setError}
        />

        <div className="flex items-center gap-3 text-xs text-[#78716C]">
          <div className="h-px flex-1 bg-[#E6E1D6]" />
          <span>or log in with email</span>
          <div className="h-px flex-1 bg-[#E6E1D6]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="login-email" className="text-xs font-medium text-[#44403C]">
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917] focus:outline-none focus:border-[#14532D]"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="text-xs font-medium text-[#44403C]">
                Password
              </label>
              <Link to="/forgot-password" className="text-xs text-[#14532D] hover:underline">
                Forgot password?
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917] focus:outline-none focus:border-[#14532D]"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-[#57534E] cursor-pointer">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="accent-[#14532D]"
            />
            <span>Remember me for 30 days</span>
          </label>

          {error && (
            <div className="p-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] space-y-2">
              <p>{error}</p>
              {unverifiedEmail && (
                <div className="flex flex-wrap gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleResend}
                    className="underline font-semibold text-[#14532D]"
                  >
                    Resend verification email
                  </button>
                  <Link
                    to={`/verify-email?email=${encodeURIComponent(unverifiedEmail)}`}
                    className="underline text-[#1C1917]"
                  >
                    Enter 6-digit code
                  </Link>
                </div>
              )}
              {resendInfo && <p className="text-[#14532D]">{resendInfo}</p>}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-md bg-[#14532D] text-white text-sm font-medium hover:bg-[#166534] disabled:opacity-60"
          >
            {busy ? 'Signing in…' : 'Log In'}
          </button>
        </form>

        <p className="text-center text-xs text-[#78716C]">
          New to Islam Script?{' '}
          <Link to="/signup" className="text-[#14532D] font-medium hover:underline">
            Create a free account
          </Link>
        </p>
      </div>
    </div>
  );
}

export function SignUpPage() {
  const { navigate } = useRouter();
  const { setUserDirect } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [pendingInbox, setPendingInbox] = useState<{
    email: string;
    emailDelivered: boolean;
  } | null>(null);
  const [code, setCode] = useState('');
  const [resendInfo, setResendInfo] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, confirmPassword }),
      });
      const json = (await res.json()) as {
        email?: string;
        emailDelivered?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setError(json.error || 'Unable to sign up.');
        return;
      }
      setPendingInbox({
        email: json.email || email,
        emailDelivered: Boolean(json.emailDelivered),
      });
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingInbox) return;
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: pendingInbox.email, code }),
      });
      const json = (await res.json()) as { verified?: boolean; user?: User; error?: string };
      if (res.ok && json.verified && json.user) {
        setUserDirect(json.user);
        navigate('/dashboard');
        return;
      }
      setError(json.error || 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    if (!pendingInbox) return;
    setResendInfo('');
    const res = await fetch('/api/auth/resend-verification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: pendingInbox.email }),
    });
    const json = (await res.json()) as { message?: string; error?: string };
    setResendInfo(json.message || json.error || 'Verification email sent.');
  };

  if (pendingInbox) {
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="bg-white border border-[#E6E1D6] rounded-xl p-6 sm:p-8 space-y-5 text-center">
          <MailCheck className="w-10 h-10 text-[#14532D] mx-auto" />
          <h1 className="font-display text-2xl font-bold text-[#1C1917]">Check Your Inbox</h1>
          <p className="text-sm text-[#57534E] leading-relaxed">
            We generated a verification link and 6-digit code for{' '}
            <strong className="text-[#1C1917]">{pendingInbox.email}</strong>.
          </p>
          {!pendingInbox.emailDelivered && (
            <p className="text-xs text-[#57534E] bg-[#FAF9F6] border border-[#E6E1D6] rounded p-3">
              Email delivery is not configured yet—you can also continue directly with Google Sign-In.
            </p>
          )}

          <form onSubmit={handleVerifyCode} className="space-y-3 text-left">
            <label htmlFor="verify-code-input" className="text-xs font-medium text-[#44403C]">
              Enter 6-Digit Verification Code
            </label>
            <input
              id="verify-code-input"
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="000000"
              className="w-full px-4 py-2.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-center text-lg tracking-[0.35em] font-mono text-[#1C1917]"
            />
            {error && <p className="text-xs text-[#991B1B]">{error}</p>}
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-md bg-[#14532D] text-white text-sm font-medium hover:bg-[#166534]"
            >
              Verify Email
            </button>
          </form>

          <div className="pt-2 border-t border-[#E6E1D6] space-y-2">
            <button
              type="button"
              onClick={handleResend}
              className="text-xs text-[#14532D] hover:underline font-medium"
            >
              Resend verification email
            </button>
            {resendInfo && <p className="text-xs text-[#14532D]">{resendInfo}</p>}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-white border border-[#E6E1D6] rounded-xl p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
            Create a Free Account
          </h1>
          <p className="text-xs text-[#78716C]">Illuminating Hearts and Minds Through Knowledge</p>
        </div>

        <GoogleButton
          label="Continue with Google"
          onSuccess={() => navigate('/dashboard')}
          onError={setError}
        />

        <div className="flex items-center gap-3 text-xs text-[#78716C]">
          <div className="h-px flex-1 bg-[#E6E1D6]" />
          <span>or sign up with email</span>
          <div className="h-px flex-1 bg-[#E6E1D6]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="signup-name" className="text-xs font-medium text-[#44403C]">
              Full Name
            </label>
            <input
              id="signup-name"
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917] focus:outline-none focus:border-[#14532D]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="signup-email" className="text-xs font-medium text-[#44403C]">
              Email Address
            </label>
            <input
              id="signup-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917] focus:outline-none focus:border-[#14532D]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="signup-password" className="text-xs font-medium text-[#44403C]">
              Password (min 8 chars, letter + number)
            </label>
            <input
              id="signup-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917] focus:outline-none focus:border-[#14532D]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="signup-confirm" className="text-xs font-medium text-[#44403C]">
              Confirm Password
            </label>
            <input
              id="signup-confirm"
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917] focus:outline-none focus:border-[#14532D]"
            />
          </div>

          {error && (
            <div className="p-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-md bg-[#14532D] text-white text-sm font-medium hover:bg-[#166534] disabled:opacity-60"
          >
            {busy ? 'Creating Account…' : 'Create Free Account'}
          </button>
        </form>

        <p className="text-center text-xs text-[#78716C]">
          Already have an account?{' '}
          <Link to="/login" className="text-[#14532D] font-medium hover:underline">
            Log In
          </Link>
        </p>
      </div>
    </div>
  );
}

export function VerifyEmailPage() {
  const { search, navigate } = useRouter();
  const { setUserDirect } = useAuth();
  const params = new URLSearchParams(search);
  const urlToken = params.get('token');
  const urlEmail = params.get('email') || '';

  const [email, setEmail] = useState(urlEmail);
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<'idle' | 'verifying' | 'success' | 'error'>(
    urlToken ? 'verifying' : 'idle',
  );
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!urlToken) return;
    fetch('/api/auth/verify-email', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: urlToken }),
    })
      .then(async (res) => {
        const json = (await res.json()) as { verified?: boolean; user?: User; error?: string };
        if (res.ok && json.verified && json.user) {
          setUserDirect(json.user);
          setStatus('success');
          setMessage('Your email has been verified! Redirecting to your dashboard…');
          setTimeout(() => navigate('/dashboard'), 1200);
        } else {
          setStatus('error');
          setMessage(json.error || 'Verification link is invalid or expired.');
        }
      })
      .catch(() => {
        setStatus('error');
        setMessage('Unable to verify link right now.');
      });
  }, [urlToken, navigate, setUserDirect]);

  const handleCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('verifying');
    const res = await fetch('/api/auth/verify-email', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code }),
    });
    const json = (await res.json()) as { verified?: boolean; user?: User; error?: string };
    if (res.ok && json.verified && json.user) {
      setUserDirect(json.user);
      setStatus('success');
      setMessage('Email verified! Redirecting to your dashboard…');
      setTimeout(() => navigate('/dashboard'), 1000);
    } else {
      setStatus('error');
      setMessage(json.error || 'Verification failed.');
    }
  };

  const handleResend = async () => {
    if (!email) {
      setMessage('Enter your email address below to resend verification.');
      return;
    }
    const res = await fetch('/api/auth/resend-verification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const json = (await res.json()) as { message?: string; error?: string };
    setMessage(json.message || json.error || 'Verification email resent.');
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-white border border-[#E6E1D6] rounded-xl p-6 sm:p-8 space-y-5">
        <div className="text-center space-y-2">
          {status === 'success' ? (
            <CheckCircle2 className="w-10 h-10 text-[#14532D] mx-auto" />
          ) : (
            <MailCheck className="w-10 h-10 text-[#14532D] mx-auto" />
          )}
          <h1 className="font-display text-2xl font-bold text-[#1C1917]">Verify Your Email</h1>
        </div>

        {message && (
          <div
            className={`p-3 rounded-md text-xs text-center ${
              status === 'success'
                ? 'bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46]'
                : status === 'error'
                  ? 'bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B]'
                  : 'bg-[#FAF9F6] border border-[#E6E1D6] text-[#1C1917]'
            }`}
          >
            {message}
          </div>
        )}

        {status !== 'success' && (
          <form onSubmit={handleCodeSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="ve-email" className="text-xs font-medium text-[#44403C]">
                Email Address
              </label>
              <input
                id="ve-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ve-code" className="text-xs font-medium text-[#44403C]">
                6-Digit Verification Code
              </label>
              <input
                id="ve-code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="000000"
                className="w-full px-4 py-2.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-center text-lg tracking-[0.35em] font-mono text-[#1C1917]"
              />
            </div>

            <button
              type="submit"
              disabled={status === 'verifying'}
              className="w-full py-2.5 rounded-md bg-[#14532D] text-white text-sm font-medium hover:bg-[#166534]"
            >
              Verify Code
            </button>

            <div className="text-center">
              <button
                type="button"
                onClick={handleResend}
                className="text-xs text-[#14532D] hover:underline"
              >
                Resend verification email
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const json = (await res.json()) as { message?: string; error?: string };
      setMessage(json.message || json.error || 'Check your email for reset instructions.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-white border border-[#E6E1D6] rounded-xl p-6 sm:p-8 space-y-5">
        <div className="text-center space-y-1">
          <KeyRound className="w-8 h-8 text-[#14532D] mx-auto mb-2" />
          <h1 className="font-display text-2xl font-bold text-[#1C1917]">Forgot Password</h1>
          <p className="text-xs text-[#78716C]">
            Receive a 1-hour, single-use password reset link.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full px-3.5 py-2.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-md bg-[#14532D] text-white text-sm font-medium hover:bg-[#166534]"
          >
            Send Reset Link
          </button>
        </form>

        {message && (
          <p className="text-xs text-center text-[#14532D]" role="status">
            {message}
          </p>
        )}
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const { search, navigate } = useRouter();
  const token = new URLSearchParams(search).get('token') || '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    const res = await fetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, password, confirmPassword }),
    });
    const json = (await res.json()) as { message?: string; error?: string };
    if (res.ok) {
      setMessage(json.message || 'Password updated.');
      setTimeout(() => navigate('/login'), 1200);
    } else {
      setError(json.error || 'Unable to reset password.');
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-white border border-[#E6E1D6] rounded-xl p-6 sm:p-8 space-y-5">
        <h1 className="font-display text-2xl font-bold text-[#1C1917] text-center">
          Reset Password
        </h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="New password (min 8 chars, letter + number)"
            className="w-full px-3.5 py-2.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
          />
          <input
            type="password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm new password"
            className="w-full px-3.5 py-2.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917]"
          />
          {error && <p className="text-xs text-[#991B1B]">{error}</p>}
          {message && <p className="text-xs text-[#14532D]">{message}</p>}
          <button
            type="submit"
            className="w-full py-2.5 rounded-md bg-[#14532D] text-white text-sm font-medium hover:bg-[#166534]"
          >
            Update Password
          </button>
        </form>
      </div>
    </div>
  );
}
