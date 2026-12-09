import React, { useState } from 'react';
import {
  ShieldCheck,
  UserCheck,
  UserPlus,
  KeyRound,
  Eye,
  EyeOff,
  Lock,
  ArrowRight,
  CheckCircle2,
  Headphones,
} from 'lucide-react';
import { api, setInMemoryAuthToken } from '../services/api';
import type { AppSettings, AuthSession } from '../types';
import { HERO_BANNER_IMAGE } from '../utils/format';
import { useToast } from './ToastProvider';

type AuthTab = 'login' | 'register' | 'master' | 'manager';

interface AuthScreenProps {
  masterAdminClaimed: boolean;
  settings: AppSettings;
  onAuthenticated: (session: AuthSession) => void;
  onMasterClaimed: () => void;
}

export function AuthScreen({
  masterAdminClaimed,
  settings,
  onAuthenticated,
  onMasterClaimed,
}: AuthScreenProps) {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<AuthTab>('login');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForgotModal, setShowForgotModal] = useState(false);

  // Tab 1: Player Login
  const [loginContact, setLoginContact] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);

  // Forgot Password
  const [forgotContact, setForgotContact] = useState('');
  const [forgotUid, setForgotUid] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');

  // Tab 2: Player Register
  const [regFullName, setRegFullName] = useState('');
  const [regUid, setRegUid] = useState('');
  const [regIgn, setRegIgn] = useState('');
  const [regContact, setRegContact] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regReferral, setRegReferral] = useState('');
  const [showRegPass, setShowRegPass] = useState(false);

  // Tab 3: Master Admin (First-Time Setup or Login)
  const [masterEmail, setMasterEmail] = useState('');
  const [masterPassword, setMasterPassword] = useState('');
  const [masterConfirmPassword, setMasterConfirmPassword] = useState('');
  const [showMasterPass, setShowMasterPass] = useState(false);

  // Tab 4: Manager Admin Login
  const [managerUsername, setManagerUsername] = useState('');
  const [managerPassword, setManagerPassword] = useState('');
  const [showManagerPass, setShowManagerPass] = useState(false);

  const switchTab = (tab: AuthTab) => {
    setActiveTab(tab);
    setError(null);
  };

  const handlePlayerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!loginContact.trim() || !loginPassword) {
      setError('Enter your Email/Mobile Number and Password.');
      return;
    }
    setSubmitting(true);
    try {
      const session = await api.loginPlayer({
        contact: loginContact.trim(),
        password: loginPassword,
      });
      setInMemoryAuthToken(session.token);
      showToast(`Welcome back, ${session.user?.ign || 'Player'}.`, 'success');
      onAuthenticated(session);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login failed.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePlayerRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!regFullName.trim() || !regUid.trim() || !regIgn.trim() || !regContact.trim() || !regPassword) {
      setError('Complete all required registration fields.');
      return;
    }
    if (!/^\d{6,14}$/.test(regUid.trim())) {
      setError('Free Fire UID must be 6 to 14 numeric digits.');
      return;
    }
    if (regPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setSubmitting(true);
    try {
      const session = await api.registerPlayer({
        fullName: regFullName.trim(),
        ffUid: regUid.trim(),
        ign: regIgn.trim(),
        contact: regContact.trim(),
        password: regPassword,
        referralCode: regReferral.trim() || undefined,
      });
      setInMemoryAuthToken(session.token);
      showToast(`Account created for ${session.user?.ign}. Ready to drop in.`, 'success');
      onAuthenticated(session);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Registration failed.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!forgotContact.trim() || !forgotUid.trim() || forgotNewPassword.length < 6) {
      setError('Enter your registered Email/Mobile, Free Fire UID, and a new password (6+ chars).');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.forgotPassword({
        contact: forgotContact.trim(),
        ffUid: forgotUid.trim(),
        newPassword: forgotNewPassword,
      });
      showToast(res.message, 'success');
      setShowForgotModal(false);
      setLoginContact(forgotContact.trim());
      setLoginPassword('');
      setForgotUid('');
      setForgotNewPassword('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Password reset failed.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMasterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!masterEmail.trim() || !masterPassword) {
      setError('Enter Master Admin Email and Password/PIN.');
      return;
    }
    if (!masterAdminClaimed) {
      if (masterPassword.length < 6) {
        setError('Master Password / PIN must be at least 6 characters.');
        return;
      }
      if (masterPassword !== masterConfirmPassword) {
        setError('Master Passwords do not match.');
        return;
      }
    }
    setSubmitting(true);
    try {
      const session = masterAdminClaimed
        ? await api.loginMasterAdmin({ email: masterEmail.trim(), password: masterPassword })
        : await api.setupMasterAdmin({ email: masterEmail.trim(), password: masterPassword });
      setInMemoryAuthToken(session.token);
      if (!masterAdminClaimed) {
        onMasterClaimed();
        showToast('Master Admin claimed and locked permanently.', 'success');
      } else {
        showToast('Signed in to Master Admin Control.', 'success');
      }
      onAuthenticated(session);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Master Admin authentication failed.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleManagerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!managerUsername.trim() || !managerPassword) {
      setError('Enter your Manager ID/Email and Password.');
      return;
    }
    setSubmitting(true);
    try {
      const session = await api.loginManagerAdmin({
        username: managerUsername.trim(),
        password: managerPassword,
      });
      setInMemoryAuthToken(session.token);
      showToast(`Signed in as Manager: ${session.managerAdmin?.name || 'Admin'}`, 'success');
      onAuthenticated(session);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Manager login failed.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const tabs: Array<{ id: AuthTab; label: string; icon: React.ReactNode }> = [
    { id: 'login', label: 'Login', icon: <UserCheck className="h-4 w-4 shrink-0" /> },
    { id: 'register', label: 'Register', icon: <UserPlus className="h-4 w-4 shrink-0" /> },
    { id: 'master', label: 'Master Admin', icon: <ShieldCheck className="h-4 w-4 shrink-0" /> },
    { id: 'manager', label: 'Manager Admin', icon: <KeyRound className="h-4 w-4 shrink-0" /> },
  ];

  return (
    <div className="min-h-screen bg-[#090B10] text-slate-100 flex flex-col">
      {/* Anti-Hack Notice Strip */}
      <div className="border-b border-white/10 bg-[#10141E] overflow-hidden py-2">
        <div className="animate-ticker text-xs font-medium text-amber-300/95">
          <span className="px-8 whitespace-nowrap">{settings.bannerTextHindi}</span>
          <span className="px-4 text-slate-600" aria-hidden="true">·</span>
          <span className="px-8 whitespace-nowrap text-cyan-300">{settings.bannerTextEnglish}</span>
          <span className="px-4 text-slate-600" aria-hidden="true">·</span>
          <span className="px-8 whitespace-nowrap">{settings.bannerTextHindi}</span>
          <span className="px-4 text-slate-600" aria-hidden="true">·</span>
          <span className="px-8 whitespace-nowrap text-cyan-300">{settings.bannerTextEnglish}</span>
        </div>
      </div>

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid w-full grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
          {/* Left Arena Showcase */}
          <section className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#11151E] lg:col-span-6 min-h-[320px] lg:min-h-[620px]">
            <img
              src={HERO_BANNER_IMAGE}
              alt="Sports Tournament Esports Stadium"
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover opacity-80"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#090B10] via-[#090B10]/70 to-[#090B10]/30" />

            <div className="relative z-10 flex items-center justify-between p-6 sm:p-8">
              <span className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap">
                Sports Tournament
              </span>
              <a
                href={settings.telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-white/15 bg-[#090B10]/75 px-3.5 py-2 text-xs font-medium text-cyan-300 backdrop-blur-md transition-colors hover:border-cyan-400/50 hover:text-white whitespace-nowrap shrink-0"
              >
                <Headphones className="h-3.5 w-3.5" />
                <span>Support</span>
              </a>
            </div>

            <div className="relative z-10 p-6 sm:p-8 space-y-5">
              <div className="space-y-3">
                <p className="text-xs font-medium text-amber-400">
                  Battle Royale · Clash Squad · Lone Wolf
                </p>
                <h1
                  className="font-display text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl"
                  style={{ textWrap: 'balance' }}
                >
                  Competitive Free Fire Custom Rooms &amp; Instant Wallet Payouts
                </h1>
                <p className="max-w-md text-sm leading-relaxed text-slate-300">
                  Pick your exact drop slot from 1 to 48, unlock Room ID &amp; Password 15 minutes before kickoff, and track verified UPI deposits and per-kill rewards in real time.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-4 border-t border-white/10 pt-5 text-left">
                <div>
                  <div className="font-mono text-lg font-semibold text-white tabular-nums">1–48</div>
                  <div className="text-xs text-slate-400">Live Slot Picker</div>
                </div>
                <div>
                  <div className="font-mono text-lg font-semibold text-amber-400 tabular-nums">15 min</div>
                  <div className="text-xs text-slate-400">Room Reveal</div>
                </div>
                <div>
                  <div className="font-mono text-lg font-semibold text-cyan-400 tabular-nums">UPI QR</div>
                  <div className="text-xs text-slate-400">UTR Verified</div>
                </div>
              </div>
            </div>
          </section>

          {/* Right 4-Tab Authentication Panel */}
          <section className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#11151E] p-5 sm:p-8 lg:col-span-6">
            <div>
              {/* 4-Tab Switcher */}
              <div
                role="tablist"
                aria-label="Authentication Options"
                className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-[#090B10] p-1.5 sm:grid-cols-4"
              >
                {tabs.map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => switchTab(tab.id)}
                      className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-orange-500 ${
                        isActive
                          ? 'bg-orange-500 text-white shadow-sm'
                          : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'
                      }`}
                    >
                      {tab.icon}
                      <span className="truncate">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Error Banner */}
              {error && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-200"
                >
                  {error}
                </div>
              )}

              {/* TAB 1: PLAYER LOGIN */}
              {activeTab === 'login' && !showForgotModal && (
                <form onSubmit={handlePlayerLogin} className="mt-6 space-y-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-white">Player Sign In</h2>
                    <p className="mt-1 text-xs text-slate-400">
                      Access your joined matches, slot bookings, and wallet balance.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="login-contact" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Email or Mobile Number
                    </label>
                    <input
                      id="login-contact"
                      type="text"
                      value={loginContact}
                      onChange={(e) => setLoginContact(e.target.value)}
                      placeholder="player@email.com or 9876543210"
                      className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="login-password" className="block text-xs font-medium text-slate-300">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setError(null);
                          setShowForgotModal(true);
                        }}
                        className="text-xs font-medium text-cyan-400 hover:text-cyan-300 transition-colors"
                      >
                        Forgot Password?
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showLoginPass ? 'text' : 'password'}
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2.5 pr-11 text-sm text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPass((v) => !v)}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:text-white"
                        aria-label={showLoginPass ? 'Hide password' : 'Show password'}
                      >
                        {showLoginPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-orange-400 disabled:opacity-50"
                  >
                    <span>{submitting ? 'Signing In...' : 'Sign In to Arena'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>

                  <p className="text-center text-xs text-slate-400 pt-2">
                    New to Sports Tournament?{' '}
                    <button
                      type="button"
                      onClick={() => switchTab('register')}
                      className="font-semibold text-orange-400 hover:text-orange-300"
                    >
                      Register Free Fire Account
                    </button>
                  </p>
                </form>
              )}

              {/* TAB 1 SUB-VIEW: FORGOT PASSWORD */}
              {activeTab === 'login' && showForgotModal && (
                <form onSubmit={handleForgotSubmit} className="mt-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-display text-xl font-bold text-white">Reset Player Password</h2>
                      <p className="mt-1 text-xs text-slate-400">
                        Verify your registered Email/Mobile and Free Fire UID to set a new password.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowForgotModal(false);
                        setError(null);
                      }}
                      className="text-xs font-medium text-slate-400 hover:text-white"
                    >
                      Back to Login
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Registered Email or Mobile Number
                    </label>
                    <input
                      type="text"
                      value={forgotContact}
                      onChange={(e) => setForgotContact(e.target.value)}
                      placeholder="player@email.com or 9876543210"
                      className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Free Fire UID (Verification)
                    </label>
                    <input
                      type="text"
                      value={forgotUid}
                      onChange={(e) => setForgotUid(e.target.value)}
                      placeholder="e.g. 2489104521"
                      className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2.5 font-mono text-sm text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      New Password
                    </label>
                    <input
                      type="password"
                      value={forgotNewPassword}
                      onChange={(e) => setForgotNewPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:opacity-50"
                  >
                    <span>{submitting ? 'Updating...' : 'Verify & Update Password'}</span>
                  </button>
                </form>
              )}

              {/* TAB 2: PLAYER REGISTER */}
              {activeTab === 'register' && (
                <form onSubmit={handlePlayerRegister} className="mt-6 space-y-3.5">
                  <div>
                    <h2 className="font-display text-xl font-bold text-white">Create Player Account</h2>
                    <p className="mt-1 text-xs text-slate-400">
                      Link your exact Free Fire UID and IGN so kills and Booyah rewards verify accurately.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="reg-name" className="block text-xs font-medium text-slate-300 mb-1">
                        Full Name
                      </label>
                      <input
                        id="reg-name"
                        type="text"
                        value={regFullName}
                        onChange={(e) => setRegFullName(e.target.value)}
                        placeholder="Aarav Sharma"
                        className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-uid" className="block text-xs font-medium text-slate-300 mb-1">
                        Free Fire UID
                      </label>
                      <input
                        id="reg-uid"
                        type="text"
                        inputMode="numeric"
                        value={regUid}
                        onChange={(e) => setRegUid(e.target.value.replace(/\D/g, ''))}
                        placeholder="10-digit UID"
                        className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3 py-2 font-mono text-sm text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="reg-ign" className="block text-xs font-medium text-slate-300 mb-1">
                        In-Game Name (IGN)
                      </label>
                      <input
                        id="reg-ign"
                        type="text"
                        value={regIgn}
                        onChange={(e) => setRegIgn(e.target.value)}
                        placeholder="INDxSHADOW"
                        className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-contact" className="block text-xs font-medium text-slate-300 mb-1">
                        Email or Mobile Number
                      </label>
                      <input
                        id="reg-contact"
                        type="text"
                        value={regContact}
                        onChange={(e) => setRegContact(e.target.value)}
                        placeholder="Email or 10-digit mobile"
                        className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="reg-pass" className="block text-xs font-medium text-slate-300 mb-1">
                        Password
                      </label>
                      <div className="relative">
                        <input
                          id="reg-pass"
                          type={showRegPass ? 'text' : 'password'}
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="Min 6 characters"
                          className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3 py-2 pr-10 text-sm text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowRegPass((v) => !v)}
                          className="absolute right-1 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-white"
                          aria-label={showRegPass ? 'Hide password' : 'Show password'}
                        >
                          {showRegPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label htmlFor="reg-ref" className="block text-xs font-medium text-slate-300 mb-1">
                        Referral Code (Optional)
                      </label>
                      <input
                        id="reg-ref"
                        type="text"
                        value={regReferral}
                        onChange={(e) => setRegReferral(e.target.value.toUpperCase())}
                        placeholder="e.g. STRAISTAR"
                        className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3 py-2 font-mono text-sm uppercase text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-orange-400 disabled:opacity-50"
                  >
                    <span>{submitting ? 'Creating Account...' : 'Register & Enter Lobby'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              )}

              {/* TAB 3: MASTER ADMIN (FIRST-TIME SETUP OR STANDARD LOGIN) */}
              {activeTab === 'master' && (
                <form onSubmit={handleMasterSubmit} className="mt-6 space-y-4">
                  <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3.5">
                    <div className="flex items-start gap-2.5">
                      {masterAdminClaimed ? (
                        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                      ) : (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      )}
                      <div>
                        <h2 className="font-display text-base font-bold text-white">
                          {masterAdminClaimed
                            ? 'Master Admin Login (Full Control)'
                            : 'First-Time Master Admin Setup'}
                        </h2>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-300">
                          {masterAdminClaimed
                            ? 'Master Admin setup is permanently locked. Sign in with your owner credentials.'
                            : 'No Master Admin exists yet. Claim ownership now by setting your Master Email and Password/PIN. Once saved, this setup screen locks permanently.'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="master-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Master Admin Email
                    </label>
                    <input
                      id="master-email"
                      type="email"
                      value={masterEmail}
                      onChange={(e) => setMasterEmail(e.target.value)}
                      placeholder="owner@sportstournament.com"
                      className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="master-pass" className="block text-xs font-medium text-slate-300 mb-1.5">
                      {masterAdminClaimed ? 'Master Password / PIN' : 'Create Master Password / PIN'}
                    </label>
                    <div className="relative">
                      <input
                        id="master-pass"
                        type={showMasterPass ? 'text' : 'password'}
                        value={masterPassword}
                        onChange={(e) => setMasterPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2.5 pr-11 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowMasterPass((v) => !v)}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:text-white"
                        aria-label={showMasterPass ? 'Hide password' : 'Show password'}
                      >
                        {showMasterPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  {!masterAdminClaimed && (
                    <div>
                      <label htmlFor="master-confirm" className="block text-xs font-medium text-slate-300 mb-1.5">
                        Confirm Master Password / PIN
                      </label>
                      <input
                        id="master-confirm"
                        type="password"
                        value={masterConfirmPassword}
                        onChange={(e) => setMasterConfirmPassword(e.target.value)}
                        placeholder="Re-enter Master Password / PIN"
                        className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-50"
                  >
                    <span>
                      {submitting
                        ? 'Verifying...'
                        : masterAdminClaimed
                          ? 'Sign In as Master Admin'
                          : 'Claim Master Admin & Lock Setup'}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              )}

              {/* TAB 4: MANAGER ADMIN LOGIN */}
              {activeTab === 'manager' && (
                <form onSubmit={handleManagerLogin} className="mt-6 space-y-4">
                  <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/5 p-3.5">
                    <h2 className="font-display text-base font-bold text-white">
                      Manager Admin Login (Limited Control)
                    </h2>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-300">
                      Sign in with credentials assigned by Master Admin to publish Room IDs/Passwords and submit match results for approval.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="mgr-user" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Manager Username or Email
                    </label>
                    <input
                      id="mgr-user"
                      type="text"
                      value={managerUsername}
                      onChange={(e) => setManagerUsername(e.target.value)}
                      placeholder="e.g. room_mgr_1"
                      className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="mgr-pass" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Manager Password
                    </label>
                    <div className="relative">
                      <input
                        id="mgr-pass"
                        type={showManagerPass ? 'text' : 'password'}
                        value={managerPassword}
                        onChange={(e) => setManagerPassword(e.target.value)}
                        placeholder="Assigned manager password"
                        className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2.5 pr-11 text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowManagerPass((v) => !v)}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:text-white"
                        aria-label={showManagerPass ? 'Hide password' : 'Show password'}
                      >
                        {showManagerPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:opacity-50"
                  >
                    <span>{submitting ? 'Signing In...' : 'Sign In as Manager Admin'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-xs text-slate-500">
              <span>Zero external key lockouts · Ready out-of-the-box</span>
              <span>Sports Tournament Esports</span>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
