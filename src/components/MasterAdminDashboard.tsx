import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  Edit3,
  KeyRound,
  Trophy,
  CheckCircle2,
  XCircle,
  Users,
  ShieldCheck,
  Settings,
  Wallet,
  LogOut,
  Search,
  Eye,
  X,
  Ban,
  MessageSquare,
  Upload,
} from 'lucide-react';
import { api } from '../services/api';
import type {
  AppSettings,
  ManagerAdminAccount,
  PlayerAccount,
  SupportTicket,
  Tournament,
  TournamentCategory,
  TournamentFormat,
  TournamentMap,
  WalletTransaction,
} from '../types';
import {
  BATTLE_ROYALE_BANNER,
  CLASH_SQUAD_BANNER,
  MAP_IMAGES,
  formatCurrency,
  formatMatchDateTime,
  getTournamentBanner,
  isSafeImageSrc,
  readImageFileAsDataUrl,
} from '../utils/format';
import { MatchRoomAndResultModal } from './MatchRoomAndResultModal';
import { SupportChatView } from './SupportChatView';
import { useToast } from './ToastProvider';

type AdminTab = 'tournaments' | 'finance' | 'support' | 'managers' | 'players' | 'settings';

interface MasterAdminDashboardProps {
  adminEmail: string;
  tournaments: Tournament[];
  settings: AppSettings;
  onRefreshPublic: () => Promise<void>;
  onSettingsUpdated: (settings: AppSettings) => void;
  onAdminEmailUpdated: (email: string) => void;
  onLogout: () => void;
}

export function MasterAdminDashboard({
  adminEmail,
  tournaments,
  settings,
  onRefreshPublic,
  onSettingsUpdated,
  onAdminEmailUpdated,
  onLogout,
}: MasterAdminDashboardProps) {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<AdminTab>('tournaments');
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [players, setPlayers] = useState<PlayerAccount[]>([]);
  const [managers, setManagers] = useState<ManagerAdminAccount[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [loadingOverview, setLoadingOverview] = useState(true);

  // Tournament Create/Edit Modal
  const [showTournamentForm, setShowTournamentForm] = useState(false);
  const [editingTournament, setEditingTournament] = useState<Tournament | null>(null);
  const [tTitle, setTTitle] = useState('');
  const [tCategory, setTCategory] = useState<TournamentCategory>('Battle Royale');
  const [tFormat, setTFormat] = useState<TournamentFormat>('Squad');
  const [tMap, setTMap] = useState<TournamentMap>('Bermuda');
  const [tBannerUrl, setTBannerUrl] = useState('');
  const [tStartsAt, setTStartsAt] = useState('');
  const [tEntryFee, setTEntryFee] = useState('50');
  const [tPerKill, setTPerKill] = useState('20');
  const [tPrizePool, setTPrizePool] = useState('2000');
  const [tMaxSlots, setTMaxSlots] = useState('48');
  const [confirmDeleteMatchId, setConfirmDeleteMatchId] = useState<string | null>(null);

  // Room & Result Modal
  const [roomResultTarget, setRoomResultTarget] = useState<{
    match: Tournament;
    tab: 'room' | 'results';
  } | null>(null);

  // Finance Filter & Screenshot Preview
  const [financeFilter, setFinanceFilter] = useState<'pending' | 'all' | 'deposit' | 'withdrawal'>('pending');
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // Manager Form
  const [showManagerForm, setShowManagerForm] = useState(false);
  const [editingManager, setEditingManager] = useState<ManagerAdminAccount | null>(null);
  const [mName, setMName] = useState('');
  const [mUsername, setMUsername] = useState('');
  const [mPassword, setMPassword] = useState('');
  const [mCanRoom, setMCanRoom] = useState(true);
  const [mCanResult, setMCanResult] = useState(true);
  const [mCanSupport, setMCanSupport] = useState(true);
  const [mAssignAll, setMAssignAll] = useState(true);
  const [mAssignedIds, setMAssignedIds] = useState<string[]>([]);

  // Players Search
  const [playerQuery, setPlayerQuery] = useState('');

  // Settings State
  const [sUpiId, setSUpiId] = useState(settings.upiId);
  const [sMerchantName, setSMerchantName] = useState(settings.upiMerchantName);
  const [sCustomQr, setSCustomQr] = useState(settings.customQrDataUrl);
  const [sBannerHindi, setSBannerHindi] = useState(settings.bannerTextHindi);
  const [sBannerEnglish, setSBannerEnglish] = useState(settings.bannerTextEnglish);
  const [sTelegramUrl, setSTelegramUrl] = useState(settings.telegramUrl);
  const [sSupportLabel, setSSupportLabel] = useState(settings.supportLabel);
  const [savingSettings, setSavingSettings] = useState(false);

  // Master Password Reset State
  const [resetCurrentPass, setResetCurrentPass] = useState('');
  const [resetNewPass, setResetNewPass] = useState('');
  const [resetConfirmPass, setResetConfirmPass] = useState('');
  const [resetNewEmail, setResetNewEmail] = useState(adminEmail);
  const [resettingPass, setResettingPass] = useState(false);

  const loadOverview = useCallback(async () => {
    try {
      const data = await api.getMasterOverview();
      setTransactions(data.transactions);
      setPlayers(data.players);
      setManagers(data.managers);
      setSupportTickets(data.supportTickets || []);
      onSettingsUpdated(data.settings);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load admin overview.', 'error');
    } finally {
      setLoadingOverview(false);
    }
  }, [onSettingsUpdated, showToast]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    setSUpiId(settings.upiId);
    setSMerchantName(settings.upiMerchantName);
    setSCustomQr(settings.customQrDataUrl);
    setSBannerHindi(settings.bannerTextHindi);
    setSBannerEnglish(settings.bannerTextEnglish);
    setSTelegramUrl(settings.telegramUrl);
    setSSupportLabel(settings.supportLabel);
  }, [settings]);

  const pendingTxnCount = useMemo(
    () => transactions.filter((t) => t.status === 'pending').length,
    [transactions]
  );

  const openTicketCount = useMemo(
    () => supportTickets.filter((t) => t.status !== 'resolved').length,
    [supportTickets]
  );

  const pendingResultCount = useMemo(
    () => tournaments.filter((t) => !t.prizesDistributed && t.pendingResults && t.pendingResults.length > 0).length,
    [tournaments]
  );

  const openCreateTournament = () => {
    setEditingTournament(null);
    setTTitle('');
    setTCategory('Battle Royale');
    setTFormat('Squad');
    setTMap('Bermuda');
    setTBannerUrl(BATTLE_ROYALE_BANNER);
    const twoHoursAhead = new Date(Date.now() + 2 * 60 * 60 * 1000);
    const localIso = new Date(twoHoursAhead.getTime() - twoHoursAhead.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
    setTStartsAt(localIso);
    setTEntryFee('50');
    setTPerKill('20');
    setTPrizePool('2000');
    setTMaxSlots('48');
    setShowTournamentForm(true);
  };

  const openEditTournament = (t: Tournament) => {
    setEditingTournament(t);
    setTTitle(t.title);
    setTCategory(t.category);
    setTFormat(t.format);
    setTMap(t.map);
    setTBannerUrl(t.bannerImageUrl || getTournamentBanner(t));
    const dt = new Date(t.startsAt);
    const localIso = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    setTStartsAt(localIso);
    setTEntryFee(String(t.entryFee));
    setTPerKill(String(t.perKillPrize));
    setTPrizePool(String(t.prizePool));
    setTMaxSlots(String(t.maxSlots));
    setShowTournamentForm(true);
  };

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      setTBannerUrl(dataUrl);
      showToast('Match banner image attached.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Invalid banner image.', 'error');
    }
  };

  const handleSaveTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    if (tTitle.trim().length < 3) {
      showToast('Tournament title must be at least 3 characters.', 'error');
      return;
    }
    const isoDate = new Date(tStartsAt).toISOString();
    try {
      if (editingTournament) {
        await api.updateTournament(editingTournament.id, {
          title: tTitle.trim(),
          category: tCategory,
          format: tFormat,
          map: tMap,
          bannerImageUrl: tBannerUrl.trim(),
          startsAt: isoDate,
          entryFee: Number(tEntryFee) || 0,
          perKillPrize: Number(tPerKill) || 0,
          prizePool: Number(tPrizePool) || 0,
          maxSlots: Number(tMaxSlots) || 48,
        });
        showToast('Tournament updated.', 'success');
      } else {
        await api.createTournament({
          title: tTitle.trim(),
          category: tCategory,
          format: tFormat,
          map: tMap,
          bannerImageUrl: tBannerUrl.trim() || undefined,
          startsAt: isoDate,
          entryFee: Number(tEntryFee) || 0,
          perKillPrize: Number(tPerKill) || 0,
          prizePool: Number(tPrizePool) || 0,
          maxSlots: Number(tMaxSlots) || 48,
        });
        showToast('New tournament created and live in lobby.', 'success');
      }
      setShowTournamentForm(false);
      await onRefreshPublic();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save tournament.', 'error');
    }
  };

  const handleDeleteTournament = async (id: string) => {
    try {
      await api.deleteTournament(id);
      setConfirmDeleteMatchId(null);
      showToast('Tournament deleted.', 'info');
      await onRefreshPublic();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const handleSaveRoom = async (roomId: string, roomPassword: string, status: 'upcoming' | 'live') => {
    if (!roomResultTarget) return;
    await api.updateRoomDetails(roomResultTarget.match.id, { roomId, roomPassword, status });
    showToast('Room ID and Password published.', 'success');
    setRoomResultTarget(null);
    await onRefreshPublic();
  };

  const handleDistributePrizes = async (
    entries: Array<{ userId: string; rank: number; kills: number; rankPrize: number }>
  ) => {
    if (!roomResultTarget) return;
    await api.distributePrizes(roomResultTarget.match.id, entries);
    showToast('Winnings & per-kill rewards distributed to player wallets.', 'success');
    setRoomResultTarget(null);
    await Promise.all([onRefreshPublic(), loadOverview()]);
  };

  const handleTransactionDecision = async (id: string, decision: 'approve' | 'reject') => {
    try {
      await api.decideTransaction(id, decision);
      showToast(
        decision === 'approve' ? 'Request approved and wallet updated.' : 'Request rejected.',
        decision === 'approve' ? 'success' : 'info'
      );
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to process transaction.', 'error');
    }
  };

  const openCreateManager = () => {
    setEditingManager(null);
    setMName('');
    setMUsername('');
    setMPassword('');
    setMCanRoom(true);
    setMCanResult(true);
    setMCanSupport(true);
    setMAssignAll(true);
    setMAssignedIds([]);
    setShowManagerForm(true);
  };

  const openEditManager = (mgr: ManagerAdminAccount) => {
    setEditingManager(mgr);
    setMName(mgr.name);
    setMUsername(mgr.username);
    setMPassword('');
    setMCanRoom(mgr.permissions.canManageRooms);
    setMCanResult(mgr.permissions.canSubmitResults);
    setMCanSupport(mgr.permissions.canReplySupport);
    setMAssignAll(mgr.assignAllMatches);
    setMAssignedIds(mgr.assignedTournamentIds);
    setShowManagerForm(true);
  };

  const toggleAssignedMatch = (id: string) => {
    setMAssignedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const handleSaveManager = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingManager) {
        await api.updateManager(editingManager.id, {
          name: mName.trim(),
          password: mPassword.trim() || undefined,
          permissions: {
            canManageRooms: mCanRoom,
            canSubmitResults: mCanResult,
            canReplySupport: mCanSupport,
          },
          assignAllMatches: mAssignAll,
          assignedTournamentIds: mAssignedIds,
        });
        showToast('Manager permissions updated.', 'success');
      } else {
        await api.createManager({
          name: mName.trim(),
          username: mUsername.trim(),
          password: mPassword,
          permissions: {
            canManageRooms: mCanRoom,
            canSubmitResults: mCanResult,
            canReplySupport: mCanSupport,
          },
          assignAllMatches: mAssignAll,
          assignedTournamentIds: mAssignedIds,
        });
        showToast('Manager Admin account created.', 'success');
      }
      setShowManagerForm(false);
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save Manager account.', 'error');
    }
  };

  const handleToggleManagerStatus = async (mgr: ManagerAdminAccount) => {
    const nextStatus = mgr.status === 'active' ? 'suspended' : 'active';
    try {
      await api.updateManager(mgr.id, { status: nextStatus });
      showToast(
        `Manager ${mgr.name} is now ${nextStatus}.`,
        nextStatus === 'active' ? 'success' : 'info'
      );
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Status update failed.', 'error');
    }
  };

  const handleDeleteManager = async (id: string) => {
    try {
      await api.deleteManager(id);
      showToast('Manager account deleted.', 'info');
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const handleToggleBan = async (p: PlayerAccount) => {
    try {
      await api.toggleBanPlayer(p.id, !p.isBanned);
      showToast(
        !p.isBanned ? `${p.ign} banned from tournaments.` : `${p.ign} unbanned.`,
        !p.isBanned ? 'info' : 'success'
      );
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ban update failed.', 'error');
    }
  };

  const handleQrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      setSCustomQr(dataUrl);
      showToast('Custom QR image attached. Click Save App Settings to apply.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Invalid QR image.', 'error');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await api.updateSettings({
        upiId: sUpiId.trim(),
        upiMerchantName: sMerchantName.trim(),
        customQrDataUrl: sCustomQr,
        bannerTextHindi: sBannerHindi.trim(),
        bannerTextEnglish: sBannerEnglish.trim(),
        telegramUrl: sTelegramUrl.trim(),
        supportLabel: sSupportLabel.trim(),
      });
      onSettingsUpdated(res.settings);
      showToast('App settings, UPI details, and banners updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save settings.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleResetMasterPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetCurrentPass || resetNewPass.length < 6) {
      showToast('Enter current password and a new password (min 6 characters).', 'error');
      return;
    }
    if (resetNewPass !== resetConfirmPass) {
      showToast('New passwords do not match.', 'error');
      return;
    }
    setResettingPass(true);
    try {
      const res = await api.resetMasterPassword({
        currentPassword: resetCurrentPass,
        newPassword: resetNewPass,
        newEmail: resetNewEmail.trim() || undefined,
      });
      onAdminEmailUpdated(res.email);
      setResetCurrentPass('');
      setResetNewPass('');
      setResetConfirmPass('');
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Password reset failed.', 'error');
    } finally {
      setResettingPass(false);
    }
  };

  const filteredTransactions = useMemo(() => {
    return transactions.filter((t) => {
      if (financeFilter === 'pending') return t.status === 'pending';
      if (financeFilter === 'deposit') return t.type === 'deposit';
      if (financeFilter === 'withdrawal') return t.type === 'withdrawal';
      return true;
    });
  }, [transactions, financeFilter]);

  const filteredPlayers = useMemo(() => {
    const q = playerQuery.trim().toLowerCase();
    if (!q) return players;
    return players.filter(
      (p) =>
        p.ign.toLowerCase().includes(q) ||
        p.fullName.toLowerCase().includes(q) ||
        p.ffUid.includes(q) ||
        p.contact.toLowerCase().includes(q)
    );
  }, [players, playerQuery]);

  const navTabs: Array<{ id: AdminTab; label: string; icon: React.ReactNode; count?: number }> = [
    {
      id: 'tournaments',
      label: 'Tournaments',
      icon: <Trophy className="h-4 w-4" />,
      count: pendingResultCount || undefined,
    },
    {
      id: 'finance',
      label: 'Deposits & Withdrawals',
      icon: <Wallet className="h-4 w-4" />,
      count: pendingTxnCount || undefined,
    },
    {
      id: 'support',
      label: 'Support Specialist Desk',
      icon: <MessageSquare className="h-4 w-4" />,
      count: openTicketCount || undefined,
    },
    { id: 'managers', label: 'Managers (RBAC)', icon: <ShieldCheck className="h-4 w-4" /> },
    { id: 'players', label: 'Players & Bans', icon: <Users className="h-4 w-4" /> },
    { id: 'settings', label: 'Settings & Security', icon: <Settings className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#090B10] text-slate-100">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#090B10]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
          <span className="font-display text-lg font-bold text-white whitespace-nowrap shrink-0">
            Sports Tournament
          </span>
          <span className="hidden sm:block text-xs text-amber-400 truncate">
            Master Admin Control · {adminEmail}
          </span>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-white/10 px-3.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/5 whitespace-nowrap shrink-0"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <aside className="lg:col-span-3">
            <nav
              aria-label="Master Admin Navigation"
              className="flex gap-1.5 overflow-x-auto rounded-2xl border border-white/10 bg-[#11151E] p-2 lg:flex-col"
            >
              {navTabs.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex min-h-[44px] items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-orange-500 text-white'
                        : 'text-slate-400 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      {item.icon}
                      <span>{item.label}</span>
                    </span>
                    {item.count ? (
                      <span
                        className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
                          isActive ? 'bg-black/25 text-white' : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {item.count}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>
          </aside>

          <main className="lg:col-span-9 space-y-6">
            {/* TAB 1: TOURNAMENTS */}
            {activeTab === 'tournaments' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h1 className="font-display text-2xl font-bold text-white">
                      Tournament Management
                    </h1>
                    <p className="text-xs text-slate-400">
                      Create rooms with Battle Royale banners, publish IDs/Passwords, and distribute winnings.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openCreateTournament}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-orange-500 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-400 whitespace-nowrap"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Create Tournament</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {tournaments.map((match) => {
                    const hasPendingResults =
                      !match.prizesDistributed &&
                      match.pendingResults &&
                      match.pendingResults.length > 0;

                    return (
                      <article
                        key={match.id}
                        className="rounded-2xl border border-white/10 bg-[#11151E] p-5 space-y-4"
                      >
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                          <div className="flex items-start gap-4 min-w-0">
                            <img
                              src={getTournamentBanner(match)}
                              alt={match.title}
                              referrerPolicy="no-referrer"
                              className="h-16 w-24 shrink-0 rounded-xl border border-white/10 object-cover hidden sm:block"
                            />
                            <div className="min-w-0">
                              <div className="text-xs text-slate-400">
                                {match.category} · {match.format} · {match.map} ·{' '}
                                {formatMatchDateTime(match.startsAt)}
                              </div>
                              <h2 className="mt-0.5 font-display text-lg font-bold text-white">
                                {match.title}
                              </h2>
                              <div className="mt-1 flex flex-wrap gap-4 text-xs text-slate-300 font-mono tabular-nums">
                                <span>Entry: {formatCurrency(match.entryFee)}</span>
                                <span>Per Kill: {formatCurrency(match.perKillPrize)}</span>
                                <span className="text-amber-400">
                                  Pool: {formatCurrency(match.prizePool)}
                                </span>
                                <span className="text-cyan-300">
                                  Slots: {match.slots.length}/{match.maxSlots}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 self-start shrink-0">
                            <span className="font-mono text-xs font-semibold capitalize text-slate-300">
                              {match.status}
                            </span>
                            <button
                              type="button"
                              onClick={() => openEditTournament(match)}
                              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-slate-300 hover:bg-white/5 hover:text-white"
                              aria-label="Edit tournament"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            {confirmDeleteMatchId === match.id ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteTournament(match.id)}
                                  className="rounded-lg bg-rose-500 px-2.5 py-1.5 text-xs font-semibold text-white"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteMatchId(null)}
                                  className="rounded-lg border border-white/10 px-2 py-1.5 text-xs text-slate-300"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteMatchId(match.id)}
                                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-rose-400 hover:bg-rose-500/10"
                                aria-label="Delete tournament"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </div>

                        {hasPendingResults && (
                          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
                            Manager <strong>{match.pendingSubmittedBy}</strong> submitted kill/rank results awaiting your approval &amp; payout.
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2.5 pt-1">
                          <button
                            type="button"
                            onClick={() => setRoomResultTarget({ match, tab: 'room' })}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-4 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            <span>
                              {match.roomId ? `Room: ${match.roomId}` : 'Publish Room ID & Pass'}
                            </span>
                          </button>

                          {!match.prizesDistributed ? (
                            <button
                              type="button"
                              onClick={() => setRoomResultTarget({ match, tab: 'results' })}
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
                            >
                              <Trophy className="h-3.5 w-3.5" />
                              <span>
                                {hasPendingResults
                                  ? 'Review & Distribute Prizes'
                                  : 'Enter Results & Distribute Prizes'}
                              </span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                              <CheckCircle2 className="h-4 w-4" />
                              <span>Prizes Distributed</span>
                            </span>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 2: DEPOSITS & WITHDRAWALS */}
            {activeTab === 'finance' && (
              <div className="space-y-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h1 className="font-display text-2xl font-bold text-white">
                      Deposits &amp; Withdrawals
                    </h1>
                    <p className="text-xs text-slate-400">
                      Verify 12-digit UTRs &amp; payment screenshots, and process player payout requests.
                    </p>
                  </div>

                  <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#11151E] p-1 self-start">
                    {(['pending', 'deposit', 'withdrawal', 'all'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setFinanceFilter(f)}
                        className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                          financeFilter === f
                            ? 'bg-orange-500 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>

                {loadingOverview ? (
                  <div className="rounded-2xl border border-white/10 bg-[#11151E] p-8 text-center text-xs text-slate-400">
                    Loading financial requests...
                  </div>
                ) : filteredTransactions.length === 0 ? (
                  <div className="rounded-2xl border border-white/10 bg-[#11151E] p-10 text-center">
                    <p className="font-display text-base font-semibold text-white">
                      No matching transactions
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Pending deposit UTR proofs and withdrawal requests will appear here.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredTransactions.map((txn) => (
                      <div
                        key={txn.id}
                        className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#11151E] p-5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-semibold capitalize text-white">
                              {txn.type.replace('_', ' ')}
                            </span>
                            <span className="text-slate-600" aria-hidden="true">·</span>
                            <span className="font-semibold text-cyan-300">{txn.userIgn}</span>
                            <span className="text-slate-600" aria-hidden="true">·</span>
                            <span className="text-slate-400">{txn.userContact}</span>
                            <span className="text-slate-600" aria-hidden="true">·</span>
                            <span
                              className={`font-semibold capitalize ${
                                txn.status === 'pending'
                                  ? 'text-amber-400'
                                  : txn.status === 'rejected'
                                    ? 'text-rose-400'
                                    : 'text-emerald-400'
                              }`}
                            >
                              {txn.status}
                            </span>
                          </div>
                          <div className="font-mono text-lg font-bold text-white tabular-nums">
                            {formatCurrency(txn.amount)}
                          </div>
                          <p className="text-xs text-slate-300">
                            {txn.utr ? `UTR: ${txn.utr} · ` : ''}
                            {txn.payoutDestination
                              ? `Payout: ${txn.paymentMethod} (${txn.payoutDestination}) · `
                              : ''}
                            {formatMatchDateTime(txn.createdAt)}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {txn.screenshotDataUrl && (
                            <button
                              type="button"
                              onClick={() => setPreviewImage(txn.screenshotDataUrl!)}
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#090B10] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/5"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>View Proof</span>
                            </button>
                          )}

                          {txn.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleTransactionDecision(txn.id, 'approve')}
                                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>Approve</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleTransactionDecision(txn.id, 'reject')}
                                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                <span>Reject</span>
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: SUPPORT SPECIALIST DESK */}
            {activeTab === 'support' && (
              <SupportChatView
                role="master_admin"
                settings={settings}
                onTicketsChanged={() => {
                  void loadOverview();
                }}
              />
            )}

            {/* TAB 4: MANAGER ACCOUNTS (RBAC) */}
            {activeTab === 'managers' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h1 className="font-display text-2xl font-bold text-white">
                      Manager Admin Accounts
                    </h1>
                    <p className="text-xs text-slate-400">
                      Create restricted Manager credentials for Room publishing, Result submission, and Support chat.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openCreateManager}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add Manager Admin</span>
                  </button>
                </div>

                {managers.length === 0 ? (
                  <div className="rounded-2xl border border-white/10 bg-[#11151E] p-10 text-center">
                    <p className="font-display text-base font-semibold text-white">
                      No Manager Admins created yet
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Add a Manager Admin so staff can log in via the 4th tab without accessing wallet or UPI controls.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {managers.map((mgr) => (
                      <article
                        key={mgr.id}
                        className="rounded-2xl border border-white/10 bg-[#11151E] p-5 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h2 className="font-display text-base font-bold text-white">{mgr.name}</h2>
                            <p className="font-mono text-xs text-cyan-300">{mgr.username}</p>
                          </div>
                          <span
                            className={`text-xs font-semibold capitalize ${
                              mgr.status === 'active' ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {mgr.status}
                          </span>
                        </div>

                        <div className="text-xs text-slate-300 space-y-1">
                          <div>
                            Room Credentials:{' '}
                            <strong>{mgr.permissions.canManageRooms ? 'Allowed' : 'Restricted'}</strong>
                          </div>
                          <div>
                            Submit Results:{' '}
                            <strong>{mgr.permissions.canSubmitResults ? 'Allowed' : 'Restricted'}</strong>
                          </div>
                          <div>
                            Support Queries:{' '}
                            <strong>{mgr.permissions.canReplySupport ? 'Allowed' : 'Restricted'}</strong>
                          </div>
                          <div>
                            Assigned Matches:{' '}
                            <strong>
                              {mgr.assignAllMatches
                                ? 'All Matches'
                                : `${mgr.assignedTournamentIds.length} Selected`}
                            </strong>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => openEditManager(mgr)}
                            className="min-h-[38px] rounded-xl border border-white/15 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/5"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleManagerStatus(mgr)}
                            className="min-h-[38px] rounded-xl border border-amber-500/35 px-3.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/10"
                          >
                            {mgr.status === 'active' ? 'Suspend' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteManager(mgr.id)}
                            className="min-h-[38px] rounded-xl border border-rose-500/35 px-3.5 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/10"
                          >
                            Delete
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: PLAYERS & BANS */}
            {activeTab === 'players' && (
              <div className="space-y-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h1 className="font-display text-2xl font-bold text-white">
                      Registered Players
                    </h1>
                    <p className="text-xs text-slate-400">
                      Monitor player wallets, Free Fire UIDs, and enforce fair-play bans.
                    </p>
                  </div>
                  <div className="relative w-full sm:w-72">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={playerQuery}
                      onChange={(e) => setPlayerQuery(e.target.value)}
                      placeholder="Search IGN, UID, Name..."
                      className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#11151E] pl-9 pr-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
                    />
                  </div>
                </div>

                <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#11151E]">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-white/10 bg-[#090B10] text-slate-400">
                        <tr>
                          <th className="px-4 py-3 font-medium">Player &amp; IGN</th>
                          <th className="px-4 py-3 font-medium">FF UID</th>
                          <th className="px-4 py-3 font-medium">Contact</th>
                          <th className="px-4 py-3 text-right font-medium">Wallet</th>
                          <th className="px-4 py-3 text-right font-medium">Kills / Won</th>
                          <th className="px-4 py-3 text-right font-medium">Status &amp; Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {filteredPlayers.map((p) => (
                          <tr key={p.id} className="hover:bg-white/[0.02]">
                            <td className="px-4 py-3">
                              <div className="font-semibold text-white">{p.ign}</div>
                              <div className="text-[11px] text-slate-400">{p.fullName}</div>
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-300 tabular-nums">{p.ffUid}</td>
                            <td className="px-4 py-3 text-slate-400">{p.contact}</td>
                            <td className="px-4 py-3 text-right font-mono font-semibold text-amber-400 tabular-nums">
                              {formatCurrency(p.walletBalance)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-slate-300 tabular-nums">
                              {p.totalKills} / {formatCurrency(p.totalWinnings)}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleToggleBan(p)}
                                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                                  p.isBanned
                                    ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                                    : 'bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                                }`}
                              >
                                <Ban className="h-3.5 w-3.5" />
                                <span>{p.isBanned ? 'Unban' : 'Ban User'}</span>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {/* TAB 6: SETTINGS & SECURITY */}
            {activeTab === 'settings' && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <form
                  onSubmit={handleSaveSettings}
                  className="rounded-2xl border border-white/10 bg-[#11151E] p-6 lg:col-span-7 space-y-4"
                >
                  <div>
                    <h2 className="font-display text-lg font-bold text-white">
                      Payment UPI, Anti-Hack Banner &amp; Support
                    </h2>
                    <p className="text-xs text-slate-400">
                      Changes take effect immediately across all player screens.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Official UPI ID
                      </label>
                      <input
                        type="text"
                        value={sUpiId}
                        onChange={(e) => setSUpiId(e.target.value)}
                        className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3 py-2 font-mono text-sm text-white focus:border-orange-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Payee / Merchant Name
                      </label>
                      <input
                        type="text"
                        value={sMerchantName}
                        onChange={(e) => setSMerchantName(e.target.value)}
                        className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Custom UPI QR Code Image (Optional)
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex min-h-[40px] cursor-pointer items-center rounded-xl border border-white/15 bg-[#090B10] px-4 py-2 text-xs font-medium text-white hover:bg-white/5">
                        <span>Upload QR Image</span>
                        <input type="file" accept="image/*" onChange={handleQrUpload} className="sr-only" />
                      </label>
                      {sCustomQr && (
                        <button
                          type="button"
                          onClick={() => setSCustomQr('')}
                          className="min-h-[40px] rounded-xl border border-rose-500/35 px-3 py-2 text-xs text-rose-300"
                        >
                          Clear Custom QR
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Scrolling Anti-Hack Banner (Hindi)
                    </label>
                    <textarea
                      rows={2}
                      value={sBannerHindi}
                      onChange={(e) => setSBannerHindi(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#090B10] p-3 text-xs text-white focus:border-orange-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Scrolling Fair-Play Notice (English)
                    </label>
                    <textarea
                      rows={2}
                      value={sBannerEnglish}
                      onChange={(e) => setSBannerEnglish(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#090B10] p-3 text-xs text-white focus:border-orange-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Telegram Support URL
                      </label>
                      <input
                        type="url"
                        value={sTelegramUrl}
                        onChange={(e) => setSTelegramUrl(e.target.value)}
                        className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3 py-2 text-xs text-white focus:border-orange-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Support Button Label
                      </label>
                      <input
                        type="text"
                        value={sSupportLabel}
                        onChange={(e) => setSSupportLabel(e.target.value)}
                        className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3 py-2 text-xs text-white focus:border-orange-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="min-h-[44px] rounded-xl bg-orange-500 px-6 py-2 text-sm font-semibold text-white hover:bg-orange-400 disabled:opacity-50"
                  >
                    {savingSettings ? 'Saving...' : 'Save App Settings'}
                  </button>
                </form>

                <form
                  onSubmit={handleResetMasterPassword}
                  className="rounded-2xl border border-white/10 bg-[#11151E] p-6 lg:col-span-5 space-y-4 self-start"
                >
                  <div>
                    <h2 className="font-display text-lg font-bold text-white">
                      Master Admin Password Reset
                    </h2>
                    <p className="text-xs text-slate-400">
                      Update your Master Admin email or password/PIN directly in-app anytime.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Master Admin Email
                    </label>
                    <input
                      type="email"
                      value={resetNewEmail}
                      onChange={(e) => setResetNewEmail(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Current Password / PIN
                    </label>
                    <input
                      type="password"
                      value={resetCurrentPass}
                      onChange={(e) => setResetCurrentPass(e.target.value)}
                      placeholder="Enter current password"
                      className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      New Password / PIN
                    </label>
                    <input
                      type="password"
                      value={resetNewPass}
                      onChange={(e) => setResetNewPass(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Confirm New Password / PIN
                    </label>
                    <input
                      type="password"
                      value={resetConfirmPass}
                      onChange={(e) => setResetConfirmPass(e.target.value)}
                      placeholder="Re-enter new password"
                      className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={resettingPass}
                    className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-amber-500 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                  >
                    {resettingPass ? 'Updating...' : 'Update Master Credentials'}
                  </button>
                </form>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Create / Edit Tournament Modal (With Battle Royale Banner Image URL / Upload) */}
      {showTournamentForm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/10 bg-[#11151E]">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <h2 className="font-display text-lg font-bold text-white">
                {editingTournament ? 'Edit Tournament' : 'Create New Tournament'}
              </h2>
              <button
                type="button"
                onClick={() => setShowTournamentForm(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveTournament} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Match Title</label>
                <input
                  type="text"
                  value={tTitle}
                  onChange={(e) => setTTitle(e.target.value)}
                  placeholder="e.g. Bermuda Night Booyah Cup #52"
                  className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Category</label>
                  <select
                    value={tCategory}
                    onChange={(e) => setTCategory(e.target.value as TournamentCategory)}
                    className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-2.5 py-2 text-xs text-white"
                  >
                    <option value="Battle Royale">Battle Royale</option>
                    <option value="Clash Squad">Clash Squad</option>
                    <option value="Lone Wolf">Lone Wolf</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Format</label>
                  <select
                    value={tFormat}
                    onChange={(e) => setTFormat(e.target.value as TournamentFormat)}
                    className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-2.5 py-2 text-xs text-white"
                  >
                    <option value="Solo">Solo</option>
                    <option value="Duo">Duo</option>
                    <option value="Squad">Squad</option>
                    <option value="1v1">1v1</option>
                    <option value="2v2">2v2</option>
                    <option value="4v4">4v4</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Map</label>
                  <select
                    value={tMap}
                    onChange={(e) => setTMap(e.target.value as TournamentMap)}
                    className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-2.5 py-2 text-xs text-white"
                  >
                    <option value="Bermuda">Bermuda</option>
                    <option value="Purgatory">Purgatory</option>
                    <option value="Kalahari">Kalahari</option>
                    <option value="Alpine">Alpine</option>
                    <option value="NeXTerra">NeXTerra</option>
                  </select>
                </div>
              </div>

              {/* Match Banner Image URL or File Upload */}
              <div className="space-y-2 rounded-xl border border-white/10 bg-[#090B10] p-3.5">
                <label className="block text-xs font-medium text-slate-300">
                  Match Banner Image (Paste URL or Upload Custom Artwork)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTBannerUrl(BATTLE_ROYALE_BANNER)}
                    className="rounded-lg border border-white/10 bg-[#11151E] px-2.5 py-1 text-[11px] text-amber-300 hover:border-amber-500/40"
                  >
                    Battle Royale Preset
                  </button>
                  <button
                    type="button"
                    onClick={() => setTBannerUrl(CLASH_SQUAD_BANNER)}
                    className="rounded-lg border border-white/10 bg-[#11151E] px-2.5 py-1 text-[11px] text-cyan-300 hover:border-cyan-500/40"
                  >
                    Clash Squad Preset
                  </button>
                  <button
                    type="button"
                    onClick={() => setTBannerUrl(MAP_IMAGES.Bermuda)}
                    className="rounded-lg border border-white/10 bg-[#11151E] px-2.5 py-1 text-[11px] text-slate-300"
                  >
                    Bermuda
                  </button>
                  <button
                    type="button"
                    onClick={() => setTBannerUrl(MAP_IMAGES.Kalahari)}
                    className="rounded-lg border border-white/10 bg-[#11151E] px-2.5 py-1 text-[11px] text-slate-300"
                  >
                    Kalahari
                  </button>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={tBannerUrl}
                    onChange={(e) => setTBannerUrl(e.target.value)}
                    placeholder="https://... or choose preset/upload"
                    className="flex-1 min-h-[40px] rounded-xl border border-white/10 bg-[#11151E] px-3 py-1.5 text-xs text-white focus:border-orange-500 focus:outline-none"
                  />
                  <label className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#11151E] px-3 text-xs font-medium text-white hover:bg-white/5 shrink-0">
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload</span>
                    <input type="file" accept="image/*" onChange={handleBannerUpload} className="sr-only" />
                  </label>
                </div>
                {tBannerUrl && isSafeImageSrc(tBannerUrl) && (
                  <img
                    src={tBannerUrl}
                    alt="Match banner preview"
                    referrerPolicy="no-referrer"
                    className="h-24 w-full rounded-lg object-cover border border-white/10"
                  />
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Match Start Time</label>
                  <input
                    type="datetime-local"
                    value={tStartsAt}
                    onChange={(e) => setTStartsAt(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Max Slots (1–48)</label>
                  <input
                    type="number"
                    min={2}
                    max={48}
                    value={tMaxSlots}
                    onChange={(e) => setTMaxSlots(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3 py-2 font-mono text-sm text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Entry Fee (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={tEntryFee}
                    onChange={(e) => setTEntryFee(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3 py-2 font-mono text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Per Kill (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={tPerKill}
                    onChange={(e) => setTPerKill(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3 py-2 font-mono text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Prize Pool (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={tPrizePool}
                    onChange={(e) => setTPrizePool(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3 py-2 font-mono text-sm text-white"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTournamentForm(false)}
                  className="min-h-[42px] rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] rounded-xl bg-orange-500 px-5 py-2 text-xs font-semibold text-white hover:bg-orange-400"
                >
                  {editingTournament ? 'Save Changes' : 'Create Tournament'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit Manager Modal */}
      {showManagerForm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-[#11151E]">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <h2 className="font-display text-lg font-bold text-white">
                {editingManager ? 'Edit Manager Admin' : 'Create Manager Admin'}
              </h2>
              <button
                type="button"
                onClick={() => setShowManagerForm(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveManager} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
                <input
                  type="text"
                  value={mName}
                  onChange={(e) => setMName(e.target.value)}
                  placeholder="e.g. Rahul Room Host"
                  className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2 text-sm text-white"
                />
              </div>

              {!editingManager && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Manager Username / Email
                  </label>
                  <input
                    type="text"
                    value={mUsername}
                    onChange={(e) => setMUsername(e.target.value)}
                    placeholder="e.g. room_mgr_1"
                    className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2 text-sm text-white"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {editingManager ? 'Reset Password (leave blank to keep current)' : 'Manager Password'}
                </label>
                <input
                  type="password"
                  value={mPassword}
                  onChange={(e) => setMPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2 text-sm text-white"
                />
              </div>

              <div className="space-y-2 rounded-xl border border-white/10 bg-[#090B10] p-3.5 text-xs">
                <div className="font-semibold text-white">Allowed Permissions</div>
                <label className="flex items-center gap-2.5 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mCanRoom}
                    onChange={(e) => setMCanRoom(e.target.checked)}
                    className="h-4 w-4 accent-cyan-500"
                  />
                  <span>Publish &amp; Update Room ID &amp; Password</span>
                </label>
                <label className="flex items-center gap-2.5 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mCanResult}
                    onChange={(e) => setMCanResult(e.target.checked)}
                    className="h-4 w-4 accent-cyan-500"
                  />
                  <span>Submit Kill &amp; Rank Results for Approval</span>
                </label>
                <label className="flex items-center gap-2.5 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mCanSupport}
                    onChange={(e) => setMCanSupport(e.target.checked)}
                    className="h-4 w-4 accent-cyan-500"
                  />
                  <span>Reply to Basic Player Support Queries</span>
                </label>
              </div>

              <div className="space-y-2 rounded-xl border border-white/10 bg-[#090B10] p-3.5 text-xs">
                <label className="flex items-center gap-2.5 font-semibold text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mAssignAll}
                    onChange={(e) => setMAssignAll(e.target.checked)}
                    className="h-4 w-4 accent-orange-500"
                  />
                  <span>Assign All Upcoming &amp; Active Matches</span>
                </label>
                {!mAssignAll && (
                  <div className="mt-2 max-h-36 space-y-1.5 overflow-y-auto border-t border-white/10 pt-2">
                    {tournaments.map((t) => (
                      <label key={t.id} className="flex items-center gap-2 text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={mAssignedIds.includes(t.id)}
                          onChange={() => toggleAssignedMatch(t.id)}
                          className="h-3.5 w-3.5 accent-orange-500"
                        />
                        <span className="truncate">{t.title}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowManagerForm(false)}
                  className="min-h-[42px] rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] rounded-xl bg-cyan-500 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  {editingManager ? 'Update Manager' : 'Create Manager'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {previewImage && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
        >
          <div className="relative max-w-xl w-full rounded-2xl border border-white/15 bg-[#11151E] p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-semibold text-white">Payment Screenshot Proof</span>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <img
              src={previewImage}
              alt="Deposit UTR Screenshot"
              className="max-h-[75vh] w-full rounded-xl object-contain bg-black"
            />
          </div>
        </div>
      )}

      {roomResultTarget && (
        <MatchRoomAndResultModal
          tournament={roomResultTarget.match}
          role="master_admin"
          canManageRooms={true}
          canSubmitResults={true}
          initialTab={roomResultTarget.tab}
          onClose={() => setRoomResultTarget(null)}
          onSaveRoom={handleSaveRoom}
          onSubmitResults={handleDistributePrizes}
        />
      )}
    </div>
  );
}
