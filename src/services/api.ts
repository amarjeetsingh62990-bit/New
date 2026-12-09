import type {
  AppSettings,
  AuthSession,
  BootstrapStatus,
  LeaderboardEntry,
  ManagerAdminAccount,
  ManagerPermissions,
  NotificationItem,
  PlayerAccount,
  SupportCategory,
  SupportTicket,
  SupportTicketStatus,
  Tournament,
  TournamentCategory,
  TournamentFormat,
  TournamentMap,
  TournamentStatus,
  WalletTransaction,
} from '../types';
import { localFallback } from './localStoreFallback';

const API_BASE = '/api';

// Bearer token held strictly in memory (never localStorage/sessionStorage)
let authTokenMemory: string | null = null;
let useLocalFallbackMode = false;

export function setInMemoryAuthToken(token: string | null): void {
  authTokenMemory = token;
}

export function getInMemoryAuthToken(): string | null {
  return authTokenMemory;
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  fallbackHandler?: () => Promise<T>
): Promise<T> {
  if (useLocalFallbackMode && fallbackHandler) {
    return fallbackHandler();
  }

  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (authTokenMemory) {
    headers.set('Authorization', `Bearer ${authTokenMemory}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
  } catch (networkErr) {
    if (fallbackHandler) {
      useLocalFallbackMode = true;
      return fallbackHandler();
    }
    throw networkErr;
  }

  const contentType = response.headers.get('content-type') || '';
  const isJsonResponse = contentType.includes('application/json');

  // If the server is static hosting (no /api/* Express backend), fetch returns a 404 HTML page (or empty 404).
  // Seamlessly activate the localStorage database fallback so Master Admin setup & app actions never fail with 404.
  if (response.status === 404 && !isJsonResponse && fallbackHandler) {
    useLocalFallbackMode = true;
    return fallbackHandler();
  }

  const payload = isJsonResponse ? await response.json().catch(() => ({})) : {};
  if (!response.ok) {
    if (response.status === 404 && path.startsWith('/auth/') && fallbackHandler) {
      useLocalFallbackMode = true;
      return fallbackHandler();
    }
    throw new Error(
      typeof payload?.error === 'string' ? payload.error : `Request failed (${response.status})`
    );
  }
  return payload as T;
}

export const api = {
  getBootstrapStatus(): Promise<BootstrapStatus> {
    return apiRequest<BootstrapStatus>(
      '/auth/bootstrap-status',
      {},
      () => localFallback.getBootstrapStatus()
    );
  },

  registerPlayer(body: {
    fullName: string;
    ffUid: string;
    ign: string;
    contact: string;
    password: string;
    referralCode?: string;
  }): Promise<AuthSession> {
    return apiRequest<AuthSession>(
      '/auth/register',
      { method: 'POST', body: JSON.stringify(body) },
      () => localFallback.registerPlayer(body)
    );
  },

  loginPlayer(body: { contact: string; password: string }): Promise<AuthSession> {
    return apiRequest<AuthSession>(
      '/auth/login',
      { method: 'POST', body: JSON.stringify(body) },
      () => localFallback.loginPlayer(body)
    );
  },

  forgotPassword(body: {
    contact: string;
    ffUid: string;
    newPassword: string;
  }): Promise<{ message: string }> {
    return apiRequest<{ message: string }>(
      '/auth/forgot-password',
      { method: 'POST', body: JSON.stringify(body) },
      () => localFallback.forgotPassword(body)
    );
  },

  setupMasterAdmin(body: { email: string; password: string }): Promise<AuthSession> {
    return apiRequest<AuthSession>(
      '/auth/master-setup',
      { method: 'POST', body: JSON.stringify(body) },
      () => localFallback.setupMasterAdmin(body)
    );
  },

  loginMasterAdmin(body: { email: string; password: string }): Promise<AuthSession> {
    return apiRequest<AuthSession>(
      '/auth/master-login',
      { method: 'POST', body: JSON.stringify(body) },
      () => localFallback.loginMasterAdmin(body)
    );
  },

  loginManagerAdmin(body: { username: string; password: string }): Promise<AuthSession> {
    return apiRequest<AuthSession>(
      '/auth/manager-login',
      { method: 'POST', body: JSON.stringify(body) },
      () => localFallback.loginManagerAdmin(body)
    );
  },

  logout(): Promise<{ ok: boolean }> {
    return apiRequest<{ ok: boolean }>(
      '/auth/logout',
      { method: 'POST' },
      () => localFallback.logout(authTokenMemory)
    );
  },

  getMe(): Promise<Omit<AuthSession, 'token'>> {
    return apiRequest<Omit<AuthSession, 'token'>>(
      '/auth/me',
      {},
      () => localFallback.getMe(authTokenMemory)
    );
  },

  updateProfile(body: {
    fullName?: string;
    ign?: string;
    ffUid?: string;
  }): Promise<{ user: PlayerAccount }> {
    return apiRequest<{ user: PlayerAccount }>(
      '/player/profile',
      { method: 'PATCH', body: JSON.stringify(body) },
      () => localFallback.updateProfile(authTokenMemory, body)
    );
  },

  getNotifications(): Promise<{ notifications: NotificationItem[] }> {
    return apiRequest<{ notifications: NotificationItem[] }>(
      '/player/notifications',
      {},
      () => localFallback.getNotifications(authTokenMemory)
    );
  },

  getTournaments(): Promise<{ tournaments: Tournament[]; settings: AppSettings }> {
    return apiRequest<{ tournaments: Tournament[]; settings: AppSettings }>(
      '/tournaments',
      {},
      () => localFallback.getTournaments(authTokenMemory)
    );
  },

  getLeaderboard(): Promise<{ leaderboard: LeaderboardEntry[] }> {
    return apiRequest<{ leaderboard: LeaderboardEntry[] }>(
      '/leaderboard',
      {},
      () => localFallback.getLeaderboard()
    );
  },

  joinTournament(
    tournamentId: string,
    body: { slotNumber: number; ign: string }
  ): Promise<{ user: PlayerAccount; tournament: Tournament }> {
    return apiRequest<{ user: PlayerAccount; tournament: Tournament }>(
      `/tournaments/${tournamentId}/join`,
      { method: 'POST', body: JSON.stringify(body) },
      () => localFallback.joinTournament(authTokenMemory, tournamentId, body)
    );
  },

  getMyTransactions(): Promise<{ transactions: WalletTransaction[] }> {
    return apiRequest<{ transactions: WalletTransaction[] }>(
      '/wallet/transactions',
      {},
      () => localFallback.getMyTransactions(authTokenMemory)
    );
  },

  submitDeposit(body: {
    amount: number;
    utr: string;
    screenshotDataUrl: string;
  }): Promise<{ transaction: WalletTransaction }> {
    return apiRequest<{ transaction: WalletTransaction }>(
      '/wallet/deposit',
      { method: 'POST', body: JSON.stringify(body) },
      () => localFallback.submitDeposit(authTokenMemory, body)
    );
  },

  submitWithdrawal(body: {
    amount: number;
    payoutDestination: string;
    paymentMethod: string;
  }): Promise<{ transaction: WalletTransaction; user: PlayerAccount }> {
    return apiRequest<{ transaction: WalletTransaction; user: PlayerAccount }>(
      '/wallet/withdraw',
      { method: 'POST', body: JSON.stringify(body) },
      () => localFallback.submitWithdrawal(authTokenMemory, body)
    );
  },

  getSupportTickets(): Promise<{ tickets: SupportTicket[] }> {
    return apiRequest<{ tickets: SupportTicket[] }>(
      '/support/tickets',
      {},
      () => localFallback.getSupportTickets(authTokenMemory)
    );
  },

  createSupportTicket(body: {
    category: SupportCategory;
    subject: string;
    message: string;
    attachmentDataUrl?: string;
  }): Promise<{ ticket: SupportTicket }> {
    return apiRequest<{ ticket: SupportTicket }>(
      '/support/tickets',
      { method: 'POST', body: JSON.stringify(body) },
      () => localFallback.createSupportTicket(authTokenMemory, body)
    );
  },

  sendSupportMessage(
    ticketId: string,
    body: { text: string; attachmentDataUrl?: string }
  ): Promise<{ ticket: SupportTicket }> {
    return apiRequest<{ ticket: SupportTicket }>(
      `/support/tickets/${ticketId}/messages`,
      { method: 'POST', body: JSON.stringify(body) },
      () => localFallback.sendSupportMessage(authTokenMemory, ticketId, body)
    );
  },

  updateSupportStatus(
    ticketId: string,
    status: SupportTicketStatus
  ): Promise<{ ticket: SupportTicket }> {
    return apiRequest<{ ticket: SupportTicket }>(
      `/support/tickets/${ticketId}/status`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      () => localFallback.updateSupportStatus(authTokenMemory, ticketId, status)
    );
  },

  updateRoomDetails(
    tournamentId: string,
    body: { roomId: string; roomPassword: string; status?: 'upcoming' | 'live' }
  ): Promise<{ tournament: Tournament }> {
    return apiRequest<{ tournament: Tournament }>(
      `/admin/tournaments/${tournamentId}/room`,
      { method: 'PATCH', body: JSON.stringify(body) },
      () => localFallback.updateRoomDetails(authTokenMemory, tournamentId, body)
    );
  },

  submitMatchResultsForApproval(
    tournamentId: string,
    entries: Array<{ userId: string; rank: number; kills: number; rankPrize: number }>
  ): Promise<{ tournament: Tournament }> {
    return apiRequest<{ tournament: Tournament }>(
      `/admin/tournaments/${tournamentId}/submit-results`,
      { method: 'POST', body: JSON.stringify({ entries }) },
      () => localFallback.submitMatchResultsForApproval(authTokenMemory, tournamentId, entries)
    );
  },

  createTournament(body: {
    title: string;
    category: TournamentCategory;
    format: TournamentFormat;
    map: TournamentMap;
    bannerImageUrl?: string;
    startsAt: string;
    entryFee: number;
    perKillPrize: number;
    prizePool: number;
    maxSlots: number;
  }): Promise<{ tournament: Tournament }> {
    return apiRequest<{ tournament: Tournament }>(
      '/admin/tournaments',
      { method: 'POST', body: JSON.stringify(body) },
      () => localFallback.createTournament(authTokenMemory, body)
    );
  },

  updateTournament(
    id: string,
    body: Partial<{
      title: string;
      category: TournamentCategory;
      format: TournamentFormat;
      map: TournamentMap;
      bannerImageUrl: string;
      startsAt: string;
      entryFee: number;
      perKillPrize: number;
      prizePool: number;
      maxSlots: number;
      status: TournamentStatus;
    }>
  ): Promise<{ tournament: Tournament }> {
    return apiRequest<{ tournament: Tournament }>(
      `/admin/tournaments/${id}`,
      { method: 'PUT', body: JSON.stringify(body) },
      () => localFallback.updateTournament(authTokenMemory, id, body)
    );
  },

  deleteTournament(id: string): Promise<{ ok: boolean }> {
    return apiRequest<{ ok: boolean }>(
      `/admin/tournaments/${id}`,
      { method: 'DELETE' },
      () => localFallback.deleteTournament(authTokenMemory, id)
    );
  },

  distributePrizes(
    tournamentId: string,
    entries?: Array<{ userId: string; rank: number; kills: number; rankPrize: number }>
  ): Promise<{ tournament: Tournament }> {
    return apiRequest<{ tournament: Tournament }>(
      `/admin/tournaments/${tournamentId}/distribute-prizes`,
      { method: 'POST', body: JSON.stringify({ entries }) },
      () => localFallback.distributePrizes(authTokenMemory, tournamentId, entries)
    );
  },

  getMasterOverview(): Promise<{
    transactions: WalletTransaction[];
    players: PlayerAccount[];
    managers: ManagerAdminAccount[];
    supportTickets: SupportTicket[];
    settings: AppSettings;
  }> {
    return apiRequest(
      '/admin/overview',
      {},
      () => localFallback.getMasterOverview(authTokenMemory)
    );
  },

  decideTransaction(
    id: string,
    decision: 'approve' | 'reject',
    adminNote?: string
  ): Promise<{ transaction: WalletTransaction }> {
    return apiRequest<{ transaction: WalletTransaction }>(
      `/admin/transactions/${id}/decision`,
      { method: 'POST', body: JSON.stringify({ decision, adminNote }) },
      () => localFallback.decideTransaction(authTokenMemory, id, decision)
    );
  },

  createManager(body: {
    name: string;
    username: string;
    password: string;
    permissions: ManagerPermissions;
    assignedTournamentIds: string[];
    assignAllMatches: boolean;
  }): Promise<{ manager: ManagerAdminAccount }> {
    return apiRequest<{ manager: ManagerAdminAccount }>(
      '/admin/managers',
      { method: 'POST', body: JSON.stringify(body) },
      () => localFallback.createManager(authTokenMemory, body)
    );
  },

  updateManager(
    id: string,
    body: Partial<{
      name: string;
      status: 'active' | 'suspended';
      password: string;
      permissions: ManagerPermissions;
      assignedTournamentIds: string[];
      assignAllMatches: boolean;
    }>
  ): Promise<{ manager: ManagerAdminAccount }> {
    return apiRequest<{ manager: ManagerAdminAccount }>(
      `/admin/managers/${id}`,
      { method: 'PUT', body: JSON.stringify(body) },
      () => localFallback.updateManager(authTokenMemory, id, body)
    );
  },

  deleteManager(id: string): Promise<{ ok: boolean }> {
    return apiRequest<{ ok: boolean }>(
      `/admin/managers/${id}`,
      { method: 'DELETE' },
      () => localFallback.deleteManager(authTokenMemory, id)
    );
  },

  toggleBanPlayer(id: string, isBanned: boolean): Promise<{ player: PlayerAccount }> {
    return apiRequest<{ player: PlayerAccount }>(
      `/admin/players/${id}/ban`,
      { method: 'POST', body: JSON.stringify({ isBanned }) },
      () => localFallback.toggleBanPlayer(authTokenMemory, id, isBanned)
    );
  },

  updateSettings(body: Partial<AppSettings>): Promise<{ settings: AppSettings }> {
    return apiRequest<{ settings: AppSettings }>(
      '/admin/settings',
      { method: 'PUT', body: JSON.stringify(body) },
      () => localFallback.updateSettings(authTokenMemory, body)
    );
  },

  resetMasterPassword(body: {
    currentPassword: string;
    newPassword: string;
    newEmail?: string;
  }): Promise<{ message: string; email: string }> {
    return apiRequest<{ message: string; email: string }>(
      '/admin/master/reset-password',
      { method: 'POST', body: JSON.stringify(body) },
      () => localFallback.resetMasterPassword(authTokenMemory, body)
    );
  },
};
