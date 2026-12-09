import React, { useCallback, useEffect, useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { ManagerAdminDashboard } from './components/ManagerAdminDashboard';
import { MasterAdminDashboard } from './components/MasterAdminDashboard';
import { PlayerDashboard } from './components/PlayerDashboard';
import { ToastProvider, useToast } from './components/ToastProvider';
import { api, setInMemoryAuthToken } from './services/api';
import type {
  AppSettings,
  AuthSession,
  LeaderboardEntry,
  Tournament,
  WalletTransaction,
} from './types';

const DEFAULT_SETTINGS: AppSettings = {
  upiId: 'sportstournament@okaxis',
  upiMerchantName: 'Sports Tournament Arena',
  customQrDataUrl: '',
  bannerTextHindi:
    'चेतावनी: किसी भी प्रकार के हैक, पैनल, ग्लिच या टीम-अप करने वाले खिलाड़ी की ID तुरंत परमानेंट बैन कर दी जाएगी।',
  bannerTextEnglish:
    'Fair Play Notice: Room ID & Password unlock 15 minutes before match start.',
  telegramUrl: 'https://t.me/sportstournament_support',
  supportLabel: 'Telegram 24x7 Support',
  referralBonusReferrer: 20,
  referralBonusNewUser: 10,
};

function SportsTournamentApp() {
  const { showToast } = useToast();
  const [booting, setBooting] = useState(true);
  const [masterAdminClaimed, setMasterAdminClaimed] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);

  const loadPublicData = useCallback(async () => {
    const [trnRes, lbRes] = await Promise.all([api.getTournaments(), api.getLeaderboard()]);
    setTournaments(trnRes.tournaments);
    setSettings(trnRes.settings);
    setLeaderboard(lbRes.leaderboard);
  }, []);

  const loadPlayerData = useCallback(async () => {
    const [meRes, txnRes] = await Promise.all([api.getMe(), api.getMyTransactions()]);
    setTransactions(txnRes.transactions);
    setSession((prev) => (prev && meRes.user ? { ...prev, user: meRes.user } : prev));
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const boot = await api.getBootstrapStatus();
        if (!active) return;
        setMasterAdminClaimed(boot.masterAdminClaimed);
        setSettings(boot.settings);
        await loadPublicData();
      } catch (err) {
        if (active) {
          showToast(
            err instanceof Error ? err.message : 'Unable to connect to tournament server.',
            'error'
          );
        }
      } finally {
        if (active) setBooting(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [loadPublicData, showToast]);

  const handleAuthenticated = async (newSession: AuthSession) => {
    setInMemoryAuthToken(newSession.token);
    setSession(newSession);
    try {
      await loadPublicData();
      if (newSession.role === 'player') {
        const txnRes = await api.getMyTransactions();
        setTransactions(txnRes.transactions);
      }
    } catch {
      // Keep session active even if background refresh fails
    }
  };

  const handleRefreshAll = async () => {
    await loadPublicData();
    if (session?.role === 'player') {
      await loadPlayerData();
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Ignore network errors on logout
    }
    setInMemoryAuthToken(null);
    setSession(null);
    setTransactions([]);
    try {
      const boot = await api.getBootstrapStatus();
      setMasterAdminClaimed(boot.masterAdminClaimed);
      setSettings(boot.settings);
      await loadPublicData();
    } catch {
      // Ignore refresh error on logout
    }
    showToast('Signed out.', 'info');
  };

  if (booting) {
    return (
      <div className="min-h-screen bg-[#090B10] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="font-display text-xl font-bold text-white">Sports Tournament</div>
          <div className="text-xs text-slate-400">Loading arena &amp; match schedules...</div>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <AuthScreen
        masterAdminClaimed={masterAdminClaimed}
        settings={settings}
        onAuthenticated={handleAuthenticated}
        onMasterClaimed={() => setMasterAdminClaimed(true)}
      />
    );
  }

  if (session.role === 'master_admin' && session.masterAdmin) {
    return (
      <MasterAdminDashboard
        adminEmail={session.masterAdmin.email}
        tournaments={tournaments}
        settings={settings}
        onRefreshPublic={loadPublicData}
        onSettingsUpdated={setSettings}
        onAdminEmailUpdated={(email) =>
          setSession((prev) => (prev ? { ...prev, masterAdmin: { email } } : prev))
        }
        onLogout={handleLogout}
      />
    );
  }

  if (session.role === 'manager_admin' && session.managerAdmin) {
    return (
      <ManagerAdminDashboard
        manager={session.managerAdmin}
        settings={settings}
        tournaments={tournaments}
        onRefresh={loadPublicData}
        onLogout={handleLogout}
      />
    );
  }

  if (session.role === 'player' && session.user) {
    return (
      <PlayerDashboard
        player={session.user}
        settings={settings}
        tournaments={tournaments}
        leaderboard={leaderboard}
        transactions={transactions}
        onPlayerUpdated={(updatedUser) =>
          setSession((prev) => (prev ? { ...prev, user: updatedUser } : prev))
        }
        onTournamentsUpdated={setTournaments}
        onTransactionsUpdated={setTransactions}
        onRefreshData={handleRefreshAll}
        onLogout={handleLogout}
      />
    );
  }

  return null;
}

export default function App() {
  return (
    <ToastProvider>
      <SportsTournamentApp />
    </ToastProvider>
  );
}
