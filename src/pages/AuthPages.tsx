import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, KeyRound, Mail, User as UserIcon } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { api } from '@/lib/api';

const AuthSplitShell: React.FC<{
  title: string;
  subtitle: string;
  children: React.ReactNode;
}> = ({ title, subtitle, children }) => (
  <div className="min-h-screen bg-[#F7F5ED] pt-20">
    <div className="mx-auto grid min-h-[calc(100vh-80px)] max-w-6xl items-center gap-8 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:px-8">
      {/* Editorial Photography Half */}
      <div className="relative hidden h-[640px] overflow-hidden rounded-3xl bg-[#092C25] text-white editorial-shadow-lg lg:col-span-6 lg:flex lg:flex-col lg:justify-between lg:p-10">
        <img
          src="/images/auth-ridge.jpg"
          alt="Winding misty mountain road in Western Ghats"
          className="absolute inset-0 h-full w-full object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#092C25]/95 via-[#092C25]/35 to-[#092C25]/60" />

        <div className="relative z-10">
          <BrandLogo variant="navbar" tone="light" />
        </div>

        <div className="relative z-10 max-w-md">
          <p className="text-xs font-bold uppercase tracking-widest text-[#E9BD7C]">
            Discover Beyond the Ordinary
          </p>
          <h2 className="mt-2 font-display text-3xl font-extrabold leading-tight">
            Curated hidden landscapes, backed by transparent field safety.
          </h2>
          <p className="mt-3 text-sm text-white/85">
            Save secret waterfalls, organize weekend routes, share verified sightings, and explore
            with local confidence.
          </p>
        </div>
      </div>

      {/* Form Half */}
      <div className="lg:col-span-6">
        <div className="mx-auto max-w-md rounded-3xl border border-[#123F32]/12 bg-white p-6 editorial-shadow sm:p-8">
          <div className="mb-6 flex flex-col items-center text-center">
            <BrandLogo variant="full" to="/" className="h-24 w-24" />
            <h1 className="mt-3 font-display text-2xl font-extrabold text-[#123F32]">{title}</h1>
            <p className="mt-1 text-xs text-[#75827A]">{subtitle}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  </div>
);

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const redirectTo = (location.state as { from?: string } | null)?.from || '/dashboard';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const u = await login(email, password, rememberMe);
      showToast(`Welcome back, ${u.fullName.split(' ')[0]}!`, 'success');
      navigate(u.role === 'admin' && redirectTo === '/dashboard' ? '/admin' : redirectTo);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthSplitShell title="Welcome back, explorer" subtitle="Sign in to access saved spots, reviews, and planned trips.">
      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="login-email" className="block text-xs font-semibold text-[#123F32]">
            Email Address
          </label>
          <div className="relative mt-1">
            <Mail className="absolute left-3.5 top-3 h-4 w-4 text-[#75827A]" />
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-[#123F32]/20 bg-[#F7F5ED]/50 py-2.5 pl-10 pr-3 text-sm focus:border-[#21865B] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="login-password" className="block text-xs font-semibold text-[#123F32]">
            Password
          </label>
          <div className="relative mt-1">
            <KeyRound className="absolute left-3.5 top-3 h-4 w-4 text-[#75827A]" />
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full rounded-xl border border-[#123F32]/20 bg-[#F7F5ED]/50 py-2.5 pl-10 pr-10 text-sm focus:border-[#21865B] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-2.5 text-[#75827A] hover:text-[#123F32]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs">
          <label className="inline-flex items-center gap-2 text-[#202A27]">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="rounded border-[#123F32]/30 text-[#21865B]"
            />
            Remember me
          </label>
          <Link to="/forgot-password" className="font-semibold text-[#21865B] hover:underline">
            Forgot password?
          </Link>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-full bg-[#123F32] py-3 text-sm font-semibold text-white transition hover:bg-[#092C25] disabled:opacity-60"
        >
          {busy ? 'Signing in...' : 'Sign In'}
        </button>
      </form>

      {/* Demo Credentials Convenience Box */}
      <div className="mt-5 rounded-2xl border border-[#123F32]/12 bg-[#F7F5ED] p-3.5 text-[11px]">
        <p className="font-bold text-[#123F32]">Sample Evaluation Accounts</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setEmail('arjun@hotspot.travel');
              setPassword('Explorer@123');
            }}
            className="rounded-lg border border-[#123F32]/15 bg-white px-2.5 py-1.5 font-semibold text-[#123F32] hover:bg-[#DCE9DF]"
          >
            Fill Explorer Demo
          </button>
          <button
            type="button"
            onClick={() => {
              setEmail('admin@hotspot.travel');
              setPassword('Admin@123');
            }}
            className="rounded-lg border border-[#123F32]/15 bg-white px-2.5 py-1.5 font-semibold text-[#103B54] hover:bg-[#DCE9DF]"
          >
            Fill Admin Demo
          </button>
        </div>
      </div>

      <p className="mt-5 text-center text-xs text-[#75827A]">
        New to HotSpot?{' '}
        <Link to="/register" className="font-semibold text-[#123F32] underline">
          Create an explorer account
        </Link>
      </p>
    </AuthSplitShell>
  );
};

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!acceptedTerms) {
      setError('Please accept the Terms & Conditions to continue.');
      return;
    }

    setBusy(true);
    try {
      await register(fullName, email, password);
      showToast('Account created! Welcome to HotSpot.', 'success');
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthSplitShell title="Join the Explorer Community" subtitle="Discover, verify, and save hidden natural escapes.">
      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className="block text-xs font-semibold text-[#123F32]">Full Name</label>
          <div className="relative mt-1">
            <UserIcon className="absolute left-3.5 top-3 h-4 w-4 text-[#75827A]" />
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Arjun Narayanan"
              className="w-full rounded-xl border border-[#123F32]/20 bg-[#F7F5ED]/50 py-2.5 pl-10 pr-3 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#123F32]">Email Address</label>
          <div className="relative mt-1">
            <Mail className="absolute left-3.5 top-3 h-4 w-4 text-[#75827A]" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="explorer@example.com"
              className="w-full rounded-xl border border-[#123F32]/20 bg-[#F7F5ED]/50 py-2.5 pl-10 pr-3 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#123F32]">Password (min 8 chars)</label>
          <div className="relative mt-1">
            <KeyRound className="absolute left-3.5 top-3 h-4 w-4 text-[#75827A]" />
            <input
              type={showPassword ? 'text' : 'password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-[#123F32]/20 bg-[#F7F5ED]/50 py-2.5 pl-10 pr-10 text-sm"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              className="absolute right-3 top-2.5 text-[#75827A]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#123F32]">Confirm Password</label>
          <input
            type="password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#123F32]/20 bg-[#F7F5ED]/50 px-3.5 py-2.5 text-sm"
          />
        </div>

        <label className="flex items-start gap-2 pt-1 text-xs text-[#75827A]">
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => setAcceptedTerms(e.target.checked)}
            className="mt-0.5 rounded border-[#123F32]/30 text-[#21865B]"
          />
          <span>
            I accept HotSpot&apos;s{' '}
            <Link to="/terms" className="font-semibold text-[#123F32] underline">
              Terms &amp; Conditions
            </Link>{' '}
            and safety disclaimer.
          </span>
        </label>

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-full bg-[#123F32] py-3 text-sm font-semibold text-white transition hover:bg-[#092C25] disabled:opacity-60"
        >
          {busy ? 'Creating Account...' : 'Create Account'}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-[#75827A]">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-[#123F32] underline">
          Sign in
        </Link>
      </p>
    </AuthSplitShell>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [stage, setStage] = useState<'request' | 'reset'>('request');
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const requestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.forgotPassword(email);
      setInfoMessage(res.message);
      if (res.devResetToken) setToken(res.devResetToken);
      setStage('reset');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to start reset.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const confirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.resetPassword(token, newPassword);
      showToast(res.message, 'success');
      navigate('/login');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Reset failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthSplitShell title="Reset Your Password" subtitle="Recover access to your HotSpot explorer profile.">
      {infoMessage && (
        <div className="mb-4 rounded-xl border border-[#21865B]/30 bg-[#DCE9DF]/50 p-3 text-xs text-[#123F32]">
          {infoMessage}
        </div>
      )}

      {stage === 'request' ? (
        <form onSubmit={requestReset} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#123F32]">Account Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-full bg-[#123F32] py-3 text-sm font-semibold text-white"
          >
            {busy ? 'Preparing...' : 'Request Password Reset'}
          </button>
        </form>
      ) : (
        <form onSubmit={confirmReset} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#123F32]">Reset Token</label>
            <input
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3.5 py-2.5 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#123F32]">New Password (8+ chars)</label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-full bg-[#21865B] py-3 text-sm font-semibold text-white"
          >
            {busy ? 'Updating...' : 'Confirm New Password'}
          </button>
        </form>
      )}

      <p className="mt-5 text-center text-xs text-[#75827A]">
        Remembered your password?{' '}
        <Link to="/login" className="font-semibold text-[#123F32] underline">
          Return to Login
        </Link>
      </p>
    </AuthSplitShell>
  );
};
