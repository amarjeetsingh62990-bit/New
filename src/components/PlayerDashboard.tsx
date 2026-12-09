import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Check,
  Clock,
  Copy,
  Crosshair,
  Headphones,
  Home,
  LayoutGrid,
  Lock,
  LogOut,
  MessageSquare,
  Trophy,
  Wallet,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import type {
  AppSettings,
  LeaderboardEntry,
  NotificationItem,
  PlayerAccount,
  Tournament,
  TournamentCategory,
  WalletTransaction,
} from '../types';
import {
  BATTLE_ROYALE_BANNER,
  CLASH_SQUAD_BANNER,
  formatCountdown,
  formatCurrency,
  formatMatchDateTime,
  getMinutesUntil,
  getTournamentBanner,
} from '../utils/format';
import { PagesMenuView, type SubPageKey } from './PagesMenuView';
import { SlotSelectionModal } from './SlotSelectionModal';
import { SupportChatView } from './SupportChatView';
import { useToast } from './ToastProvider';
import { WalletView } from './WalletView';

type MainSection = 'home' | 'tournament' | 'wallet' | 'support' | 'pages';

interface PlayerDashboardProps {
  player: PlayerAccount;
  settings: AppSettings;
  tournaments: Tournament[];
  leaderboard: LeaderboardEntry[];
  transactions: WalletTransaction[];
  onPlayerUpdated: (player: PlayerAccount) => void;
  onTournamentsUpdated: (tournaments: Tournament[]) => void;
  onTransactionsUpdated: (txns: WalletTransaction[]) => void;
  onRefreshData: () => Promise<void>;
  onLogout: () => void;
}

export function PlayerDashboard({
  player,
  settings,
  tournaments,
  leaderboard,
  transactions,
  onPlayerUpdated,
  onTournamentsUpdated,
  onTransactionsUpdated,
  onRefreshData,
  onLogout,
}: PlayerDashboardProps) {
  const { showToast } = useToast();
  const [section, setSection] = useState<MainSection>('home');
  const [tournamentTab, setTournamentTab] = useState<'lobby' | 'my_matches'>('lobby');
  const [categoryFilter, setCategoryFilter] = useState<TournamentCategory>('Battle Royale');
  const [formatFilter, setFormatFilter] = useState<string>('All');
  const [pagesInitialSub, setPagesInitialSub] = useState<SubPageKey>('menu');

  const [joiningMatch, setJoiningMatch] = useState<Tournament | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Notification Bell
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showNotifPopover, setShowNotifPopover] = useState(false);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await api.getNotifications();
      setNotifications(res.notifications);
    } catch {
      // Ignore silent refresh failure
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications, tournaments, transactions]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const upcomingMatches = useMemo(() => {
    return tournaments.filter((t) => {
      if (t.status === 'completed') return false;
      if (t.category !== categoryFilter) return false;
      if (formatFilter !== 'All' && t.format !== formatFilter) return false;
      return true;
    });
  }, [tournaments, categoryFilter, formatFilter]);

  const featuredBR = useMemo(
    () => tournaments.find((t) => t.status !== 'completed' && t.category === 'Battle Royale') ?? null,
    [tournaments]
  );

  const featuredCS = useMemo(
    () => tournaments.find((t) => t.status !== 'completed' && t.category === 'Clash Squad') ?? null,
    [tournaments]
  );

  const myJoinedMatches = useMemo(() => {
    return tournaments.filter((t) => t.slots.some((s) => s.userId === player.id));
  }, [tournaments, player.id]);

  const playerRankInfo = useMemo(() => {
    const idx = leaderboard.findIndex((entry) => entry.id === player.id);
    const score = player.totalKills * 25 + player.matchesWon * 100 + player.totalWinnings;
    return {
      rank: idx >= 0 ? `#${idx + 1}` : 'Unranked',
      score,
    };
  }, [leaderboard, player]);

  const formatOptions = useMemo(() => {
    if (categoryFilter === 'Battle Royale') return ['All', 'Solo', 'Duo', 'Squad'];
    if (categoryFilter === 'Clash Squad') return ['All', '1v1', '2v2', '4v4'];
    return ['All', '1v1', '2v2'];
  }, [categoryFilter]);

  const handleCategoryChange = (cat: TournamentCategory) => {
    setCategoryFilter(cat);
    setFormatFilter('All');
  };

  const handleConfirmJoin = async (slotNumber: number, ign: string) => {
    if (!joiningMatch) return;
    const res = await api.joinTournament(joiningMatch.id, { slotNumber, ign });
    onPlayerUpdated(res.user);
    onTournamentsUpdated(
      tournaments.map((t) => (t.id === res.tournament.id ? res.tournament : t))
    );
    setJoiningMatch(null);
    showToast(`Joined ${joiningMatch.title} at Slot #${slotNumber}.`, 'success');
    await Promise.all([onRefreshData(), loadNotifications()]);
  };

  const copyValue = async (text: string, label: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      showToast(`${label} copied.`, 'success');
      window.setTimeout(() => setCopiedId((curr) => (curr === key ? null : curr)), 2000);
    } catch {
      showToast(`Unable to copy ${label}.`, 'error');
    }
  };

  const openPagesSub = (sub: SubPageKey) => {
    setPagesInitialSub(sub);
    setSection('pages');
  };

  const navItems: Array<{ id: MainSection; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'Home', icon: <Home className="h-5 w-5" /> },
    { id: 'tournament', label: 'Tournament', icon: <Crosshair className="h-5 w-5" /> },
    { id: 'wallet', label: 'Wallet', icon: <Wallet className="h-5 w-5" /> },
    { id: 'support', label: 'Support', icon: <MessageSquare className="h-5 w-5" /> },
    { id: 'pages', label: 'Pages', icon: <LayoutGrid className="h-5 w-5" /> },
  ];

  return (
    <div className="min-h-screen bg-[#090B10] text-slate-100 pb-20 md:pb-10">
      {/* Top Header: Logo, Nav Links, Wallet Balance Badge & Notification Bell */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#090B10]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Brand Logo */}
          <button
            type="button"
            onClick={() => setSection('home')}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Sports Tournament
          </button>

          {/* Zone 2: Desktop Navigation */}
          <nav aria-label="Main Navigation" className="hidden md:flex items-center gap-6">
            {navItems.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'pages') setPagesInitialSub('menu');
                    setSection(item.id);
                  }}
                  className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'border-orange-500 text-white'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Wallet Badge + Notification Bell + Sign Out */}
          <div className="relative flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSection('wallet')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-orange-500 px-3 py-1.5 font-mono text-xs font-semibold text-white transition-colors hover:bg-orange-400 whitespace-nowrap shrink-0 tabular-nums"
              title="Open Wallet"
            >
              <Wallet className="h-3.5 w-3.5" />
              <span>{formatCurrency(player.walletBalance)}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowNotifPopover((v) => !v)}
              className="relative inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-white/10 text-slate-200 hover:bg-white/5"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {notifications.length > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-cyan-500 px-1 font-mono text-[10px] font-bold text-slate-950 tabular-nums">
                  {notifications.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-white/10 text-slate-300 hover:bg-white/5 hover:text-white"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>

            {/* Notifications Popover */}
            {showNotifPopover && (
              <div className="absolute right-0 top-12 z-50 w-80 rounded-2xl border border-white/15 bg-[#11151E] p-4 shadow-2xl">
                <div className="flex items-center justify-between border-b border-white/10 pb-2.5 mb-2.5">
                  <span className="font-display text-sm font-bold text-white">Notifications</span>
                  <button
                    type="button"
                    onClick={() => setShowNotifPopover(false)}
                    className="rounded-md p-1 text-slate-400 hover:text-white"
                    aria-label="Close notifications"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {notifications.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-400">No alerts right now.</p>
                ) : (
                  <div className="max-h-72 space-y-2 overflow-y-auto">
                    {notifications.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-white/10 bg-[#090B10] p-3 text-xs"
                      >
                        <div className="font-semibold text-white">{item.title}</div>
                        <p className="mt-0.5 text-slate-400">{item.detail}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Scrolling Anti-Hack & Fair Play Notice Banner */}
      <div className="border-b border-white/10 bg-[#11151E] overflow-hidden py-2">
        <div className="animate-ticker text-xs font-medium text-amber-300">
          <span className="px-8 whitespace-nowrap">{settings.bannerTextHindi}</span>
          <span className="px-3 text-slate-600" aria-hidden="true">·</span>
          <span className="px-8 whitespace-nowrap text-cyan-300">{settings.bannerTextEnglish}</span>
          <span className="px-3 text-slate-600" aria-hidden="true">·</span>
          <span className="px-8 whitespace-nowrap">{settings.bannerTextHindi}</span>
          <span className="px-3 text-slate-600" aria-hidden="true">·</span>
          <span className="px-8 whitespace-nowrap text-cyan-300">{settings.bannerTextEnglish}</span>
        </div>
      </div>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-7">
        {/* 1. HOME PAGE (OVERVIEW & DASHBOARD) */}
        {section === 'home' && (
          <div className="space-y-7">
            {/* Welcome Header */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-medium text-amber-400">
                  {player.ign} · UID {player.ffUid}
                </p>
                <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
                  Player Arena Overview
                </h1>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setTournamentTab('my_matches');
                    setSection('tournament');
                  }}
                  className="min-h-[42px] rounded-xl border border-white/15 bg-[#11151E] px-4 py-2 text-xs font-semibold text-white hover:bg-white/5"
                >
                  My Joined Matches ({myJoinedMatches.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTournamentTab('lobby');
                    setSection('tournament');
                  }}
                  className="min-h-[42px] rounded-xl bg-orange-500 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-400"
                >
                  Browse All Tournaments
                </button>
              </div>
            </div>

            {/* Player Stats Overview Grid (6 Metrics) */}
            <section aria-label="Player Stats Overview" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-2xl border border-white/10 bg-[#11151E] p-4">
                <div className="text-xs text-slate-400">Wallet Balance</div>
                <div className="mt-1 font-mono text-xl font-bold text-amber-400 tabular-nums">
                  {formatCurrency(player.walletBalance)}
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#11151E] p-4">
                <div className="text-xs text-slate-400">Matches Played</div>
                <div className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
                  {player.matchesPlayed}
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#11151E] p-4">
                <div className="text-xs text-slate-400">Total Kills</div>
                <div className="mt-1 font-mono text-xl font-bold text-cyan-400 tabular-nums">
                  {player.totalKills}
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#11151E] p-4">
                <div className="text-xs text-slate-400">Matches Won</div>
                <div className="mt-1 font-mono text-xl font-bold text-emerald-400 tabular-nums">
                  {player.matchesWon}
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#11151E] p-4">
                <div className="text-xs text-slate-400">Matches Lost</div>
                <div className="mt-1 font-mono text-xl font-bold text-rose-400 tabular-nums">
                  {player.matchesLost}
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#11151E] p-4">
                <div className="text-xs text-slate-400">Rank / Score</div>
                <div className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
                  {playerRankInfo.rank}{' '}
                  <span className="text-xs font-normal text-slate-400">({playerRankInfo.score})</span>
                </div>
              </div>
            </section>

            {/* Quick Featured Tournament Banners (Battle Royale & Clash Squad) */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-white">
                  Featured Free Fire Tournaments
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setTournamentTab('lobby');
                    setSection('tournament');
                  }}
                  className="text-xs font-semibold text-orange-400 hover:text-orange-300"
                >
                  View Full Schedule
                </button>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {/* Featured Battle Royale Banner Card */}
                {featuredBR && (
                  <article className="relative flex min-h-[250px] flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#11151E]">
                    <img
                      src={featuredBR.bannerImageUrl || BATTLE_ROYALE_BANNER}
                      alt={featuredBR.title}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#090B10] via-[#090B10]/75 to-[#090B10]/25" />

                    <div className="relative z-10 flex items-center justify-between p-5 text-xs">
                      <span className="font-semibold text-amber-300">
                        Battle Royale · {featuredBR.format} · {featuredBR.map}
                      </span>
                      <span className="font-mono text-cyan-300 tabular-nums">
                        {formatCountdown(featuredBR.startsAt, nowMs)}
                      </span>
                    </div>

                    <div className="relative z-10 flex flex-col gap-4 p-5 sm:flex-row sm:items-end sm:justify-between">
                      <div>
                        <h3 className="font-display text-xl font-bold text-white">
                          {featuredBR.title}
                        </h3>
                        <p className="mt-1 font-mono text-xs text-slate-300 tabular-nums">
                          Prize Pool {formatCurrency(featuredBR.prizePool)} · Per Kill{' '}
                          {formatCurrency(featuredBR.perKillPrize)} · {featuredBR.slots.length}/
                          {featuredBR.maxSlots} Joined
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setJoiningMatch(featuredBR)}
                        className="min-h-[44px] rounded-xl bg-orange-500 px-5 py-2 text-xs font-semibold text-white hover:bg-orange-400 whitespace-nowrap shrink-0"
                      >
                        {featuredBR.slots.some((s) => s.userId === player.id)
                          ? 'Joined'
                          : `Join Now · ${formatCurrency(featuredBR.entryFee)}`}
                      </button>
                    </div>
                  </article>
                )}

                {/* Featured Clash Squad Banner Card */}
                {featuredCS && (
                  <article className="relative flex min-h-[250px] flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#11151E]">
                    <img
                      src={featuredCS.bannerImageUrl || CLASH_SQUAD_BANNER}
                      alt={featuredCS.title}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#090B10] via-[#090B10]/75 to-[#090B10]/25" />

                    <div className="relative z-10 flex items-center justify-between p-5 text-xs">
                      <span className="font-semibold text-cyan-300">
                        Clash Squad · {featuredCS.format} · {featuredCS.map}
                      </span>
                      <span className="font-mono text-amber-300 tabular-nums">
                        {formatCountdown(featuredCS.startsAt, nowMs)}
                      </span>
                    </div>

                    <div className="relative z-10 flex flex-col gap-4 p-5 sm:flex-row sm:items-end sm:justify-between">
                      <div>
                        <h3 className="font-display text-xl font-bold text-white">
                          {featuredCS.title}
                        </h3>
                        <p className="mt-1 font-mono text-xs text-slate-300 tabular-nums">
                          Prize Pool {formatCurrency(featuredCS.prizePool)} · {featuredCS.slots.length}/
                          {featuredCS.maxSlots} Teams Joined
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setJoiningMatch(featuredCS)}
                        className="min-h-[44px] rounded-xl bg-cyan-500 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 whitespace-nowrap shrink-0"
                      >
                        {featuredCS.slots.some((s) => s.userId === player.id)
                          ? 'Joined'
                          : `Join Now · ${formatCurrency(featuredCS.entryFee)}`}
                      </button>
                    </div>
                  </article>
                )}
              </div>
            </section>

            {/* Quick Access Strip */}
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => setSection('wallet')}
                className="rounded-2xl border border-white/10 bg-[#11151E] p-5 text-left hover:border-orange-500/40 transition-colors"
              >
                <div className="text-xs font-semibold text-orange-400">Manual UPI QR Wallet</div>
                <div className="mt-1 font-display text-base font-bold text-white">
                  Add Money or Withdraw Winnings
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Deposit via UPI QR + 12-digit UTR or request instant payouts.
                </p>
              </button>
              <button
                type="button"
                onClick={() => openPagesSub('results')}
                className="rounded-2xl border border-white/10 bg-[#11151E] p-5 text-left hover:border-amber-500/40 transition-colors"
              >
                <div className="text-xs font-semibold text-amber-400">Standings &amp; Winners</div>
                <div className="mt-1 font-display text-base font-bold text-white">
                  Results &amp; Top Leaderboard
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Check rank-wise Booyah winners, kills, and season rankings.
                </p>
              </button>
              <button
                type="button"
                onClick={() => setSection('support')}
                className="rounded-2xl border border-white/10 bg-[#11151E] p-5 text-left hover:border-cyan-500/40 transition-colors"
              >
                <div className="text-xs font-semibold text-cyan-400">Live Help Desk</div>
                <div className="mt-1 font-display text-base font-bold text-white">
                  Message Support Specialist
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Report hackers, verify UTRs, or connect on Telegram support.
                </p>
              </button>
            </section>
          </div>
        )}

        {/* 2. TOURNAMENT PAGE (LOBBY WITH BATTLE ROYALE BANNER CARDS + MY MATCHES) */}
        {section === 'tournament' && (
          <div className="space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="font-display text-2xl font-bold text-white">
                  Free Fire Tournaments
                </h1>
                <p className="text-xs text-slate-400">
                  Pick your slot 1–48 in upcoming rooms or copy Room ID &amp; Password 15 mins before start.
                </p>
              </div>
              <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#11151E] p-1 self-start">
                <button
                  type="button"
                  onClick={() => setTournamentTab('lobby')}
                  className={`min-h-[40px] rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap ${
                    tournamentTab === 'lobby'
                      ? 'bg-orange-500 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Match Lobby
                </button>
                <button
                  type="button"
                  onClick={() => setTournamentTab('my_matches')}
                  className={`min-h-[40px] rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap ${
                    tournamentTab === 'my_matches'
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  My Matches &amp; Room ID ({myJoinedMatches.length})
                </button>
              </div>
            </div>

            {tournamentTab === 'lobby' ? (
              <>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-[#11151E] p-1">
                    {(['Battle Royale', 'Clash Squad', 'Lone Wolf'] as TournamentCategory[]).map(
                      (cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => handleCategoryChange(cat)}
                          className={`min-h-[40px] rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            categoryFilter === cat
                              ? 'bg-orange-500 text-white'
                              : 'text-slate-400 hover:bg-white/5 hover:text-white'
                          }`}
                        >
                          {cat}
                        </button>
                      )
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#11151E] p-1 self-start">
                    {formatOptions.map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setFormatFilter(fmt)}
                        className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          formatFilter === fmt
                            ? 'bg-white/15 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                </div>

                {upcomingMatches.length === 0 ? (
                  <div className="rounded-2xl border border-white/10 bg-[#11151E] p-10 text-center">
                    <p className="font-display text-base font-semibold text-white">
                      No upcoming matches in {categoryFilter} ({formatFilter})
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Try another mode tab or format filter.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                    {upcomingMatches.map((match) => {
                      const joinedSlot = match.slots.find((s) => s.userId === player.id);
                      const isFull = match.slots.length >= match.maxSlots;
                      const fillPercent = Math.min(
                        100,
                        Math.round((match.slots.length / match.maxSlots) * 100)
                      );
                      const bannerSrc = getTournamentBanner(match);

                      return (
                        <article
                          key={match.id}
                          className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#11151E] transition-colors hover:border-white/20"
                        >
                          {/* Free Fire Battle Royale / Match Banner Image */}
                          <div className="relative h-44 w-full overflow-hidden bg-[#090B10]">
                            <img
                              src={bannerSrc}
                              alt={`${match.title} Free Fire Banner`}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-[#11151E] via-[#11151E]/45 to-transparent" />
                            <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs">
                              <span className="font-semibold text-white">
                                {match.map} · {match.format}
                              </span>
                              <span className="font-mono font-semibold text-cyan-300 tabular-nums">
                                {formatCountdown(match.startsAt, nowMs)}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-1 flex-col justify-between p-5 space-y-4">
                            <div>
                              <h2 className="font-display text-base font-bold text-white leading-snug">
                                {match.title}
                              </h2>
                              <p className="mt-1 text-xs text-slate-400">
                                {match.category} · {formatMatchDateTime(match.startsAt)}
                              </p>
                            </div>

                            <div className="grid grid-cols-3 gap-2 border-y border-white/10 py-3">
                              <div>
                                <div className="text-[11px] text-slate-400">Prize Pool</div>
                                <div className="font-mono text-sm font-bold text-amber-400 tabular-nums">
                                  {formatCurrency(match.prizePool)}
                                </div>
                              </div>
                              <div>
                                <div className="text-[11px] text-slate-400">Per Kill</div>
                                <div className="font-mono text-sm font-bold text-cyan-300 tabular-nums">
                                  {match.perKillPrize > 0
                                    ? formatCurrency(match.perKillPrize)
                                    : 'Rank Only'}
                                </div>
                              </div>
                              <div className="text-right">
                                <div className="text-[11px] text-slate-400">Entry Fee</div>
                                <div className="font-mono text-sm font-bold text-white tabular-nums">
                                  {match.entryFee > 0 ? formatCurrency(match.entryFee) : 'Free'}
                                </div>
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-slate-400">Slots Joined</span>
                                <span className="font-mono font-semibold text-white tabular-nums">
                                  {match.slots.length} / {match.maxSlots}
                                </span>
                              </div>
                              <div className="h-2 w-full overflow-hidden rounded-full bg-[#090B10]">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400 transition-all"
                                  style={{ width: `${fillPercent}%` }}
                                />
                              </div>
                            </div>

                            {joinedSlot ? (
                              <button
                                type="button"
                                onClick={() => setTournamentTab('my_matches')}
                                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/15"
                              >
                                <Check className="h-4 w-4" />
                                <span>Joined · Slot #{joinedSlot.slotNumber} (Room Details)</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={isFull}
                                onClick={() => setJoiningMatch(match)}
                                className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-orange-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-orange-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
                              >
                                {isFull
                                  ? 'Match Full'
                                  : `Join Now · ${formatCurrency(match.entryFee)}`}
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              /* MY MATCHES & ROOM DETAILS */
              <div className="space-y-4">
                {myJoinedMatches.length === 0 ? (
                  <div className="rounded-2xl border border-white/10 bg-[#11151E] p-10 text-center">
                    <p className="font-display text-base font-semibold text-white">
                      No matches joined yet
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Reserve a slot in Match Lobby to receive your Room ID and Password here.
                    </p>
                    <button
                      type="button"
                      onClick={() => setTournamentTab('lobby')}
                      className="mt-4 inline-flex min-h-[44px] items-center rounded-xl bg-orange-500 px-5 py-2 text-sm font-semibold text-white hover:bg-orange-400"
                    >
                      Go to Match Lobby
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {myJoinedMatches.map((match) => {
                      const mySlot = match.slots.find((s) => s.userId === player.id);
                      const minsLeft = getMinutesUntil(match.startsAt, nowMs);
                      const isWindowOpen = match.status === 'live' || minsLeft <= 15;
                      const hasRoomCreds = Boolean(match.roomId && match.roomPassword);

                      return (
                        <div
                          key={match.id}
                          className="rounded-2xl border border-white/10 bg-[#11151E] p-5 space-y-4"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="text-xs text-slate-400">
                                {match.category} · {match.format} · {match.map}
                              </div>
                              <h2 className="mt-0.5 font-display text-lg font-bold text-white">
                                {match.title}
                              </h2>
                              <div className="mt-1 text-xs text-slate-400">
                                {formatMatchDateTime(match.startsAt)} · Slot{' '}
                                <span className="font-mono font-semibold text-amber-400">
                                  #{mySlot?.slotNumber}
                                </span>{' '}
                                · IGN: <span className="text-white">{mySlot?.ign}</span>
                              </div>
                            </div>
                            <span className="font-mono text-xs font-semibold capitalize text-cyan-300">
                              {match.status}
                            </span>
                          </div>

                          {match.status === 'completed' ? (
                            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#090B10] p-4 text-xs text-slate-300">
                              <span>Match completed. Check Results for standings.</span>
                              <button
                                type="button"
                                onClick={() => openPagesSub('results')}
                                className="inline-flex items-center gap-1 font-semibold text-amber-400"
                              >
                                <Trophy className="h-3.5 w-3.5" /> Results
                              </button>
                            </div>
                          ) : isWindowOpen && hasRoomCreds ? (
                            <div className="grid grid-cols-1 gap-3 rounded-xl border border-cyan-500/30 bg-[#090B10] p-4 sm:grid-cols-2">
                              <div>
                                <div className="text-[11px] text-slate-400">Custom Room ID</div>
                                <div className="mt-1 flex items-center justify-between gap-2">
                                  <span className="font-mono text-base font-bold text-white tabular-nums">
                                    {match.roomId}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => copyValue(match.roomId, 'Room ID', `rid_${match.id}`)}
                                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-cyan-500/15 px-2.5 py-1 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25"
                                  >
                                    {copiedId === `rid_${match.id}` ? (
                                      <Check className="h-3.5 w-3.5" />
                                    ) : (
                                      <Copy className="h-3.5 w-3.5" />
                                    )}
                                    <span>Copy</span>
                                  </button>
                                </div>
                              </div>
                              <div>
                                <div className="text-[11px] text-slate-400">Room Password</div>
                                <div className="mt-1 flex items-center justify-between gap-2">
                                  <span className="font-mono text-base font-bold text-amber-300 tabular-nums">
                                    {match.roomPassword}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      copyValue(
                                        match.roomPassword,
                                        'Room Password',
                                        `rpwd_${match.id}`
                                      )
                                    }
                                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
                                  >
                                    {copiedId === `rpwd_${match.id}` ? (
                                      <Check className="h-3.5 w-3.5" />
                                    ) : (
                                      <Copy className="h-3.5 w-3.5" />
                                    )}
                                    <span>Copy</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#090B10] p-4">
                              <div className="flex items-center gap-2.5 text-xs text-slate-300">
                                <Lock className="h-4 w-4 shrink-0 text-amber-400" />
                                <span>
                                  {isWindowOpen
                                    ? 'Waiting for Admin to publish Room ID & Password.'
                                    : 'Room ID & Password unlock 15 mins before match start.'}
                                </span>
                              </div>
                              <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-cyan-300 shrink-0 tabular-nums">
                                <Clock className="h-3.5 w-3.5" />
                                {formatCountdown(match.startsAt, nowMs)}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 3. WALLET PAGE */}
        {section === 'wallet' && (
          <WalletView
            player={player}
            settings={settings}
            transactions={transactions}
            onPlayerUpdated={onPlayerUpdated}
            onTransactionsUpdated={onTransactionsUpdated}
          />
        )}

        {/* 4. CHAT SUPPORT & SUPPORT SPECIALIST PAGE */}
        {section === 'support' && (
          <SupportChatView
            role="player"
            settings={settings}
            onTicketsChanged={loadNotifications}
          />
        )}

        {/* 5. PAGES & PROFILE SECTION */}
        {section === 'pages' && (
          <PagesMenuView
            key={pagesInitialSub}
            player={player}
            settings={settings}
            tournaments={tournaments}
            leaderboard={leaderboard}
            initialPage={pagesInitialSub}
            onPlayerUpdated={onPlayerUpdated}
          />
        )}
      </main>

      {/* Quick Telegram Support Floating Pill (Desktop) */}
      <a
        href={settings.telegramUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="fixed bottom-6 right-6 z-30 hidden md:inline-flex items-center gap-2 rounded-xl border border-cyan-500/35 bg-[#11151E]/95 px-4 py-2.5 text-xs font-semibold text-cyan-300 shadow-xl backdrop-blur-md hover:border-cyan-400 hover:text-white transition-colors"
      >
        <Headphones className="h-4 w-4" />
        <span>Telegram Support</span>
      </a>

      {/* Persistent Gaming Bottom Navigation Bar (5 Sections: Home, Tournament, Wallet, Support, Pages) */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 grid h-16 grid-cols-5 border-t border-white/10 bg-[#090B10]/95 backdrop-blur-md md:hidden"
      >
        {navItems.map((item) => {
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === 'pages') setPagesInitialSub('menu');
                setSection(item.id);
              }}
              className={`flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
                active ? 'text-orange-400' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Automated Slot Selection Modal */}
      {joiningMatch && (
        <SlotSelectionModal
          tournament={joiningMatch}
          player={player}
          onClose={() => setJoiningMatch(null)}
          onConfirmJoin={handleConfirmJoin}
          onGoToWallet={() => {
            setJoiningMatch(null);
            setSection('wallet');
          }}
        />
      )}
    </div>
  );
}
