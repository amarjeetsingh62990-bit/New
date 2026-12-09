export type UserRole = 'player' | 'master_admin' | 'manager_admin';

export type TournamentCategory = 'Battle Royale' | 'Clash Squad' | 'Lone Wolf';
export type TournamentFormat = 'Solo' | 'Duo' | 'Squad' | '1v1' | '2v2' | '4v4';
export type TournamentMap = 'Bermuda' | 'Purgatory' | 'Kalahari' | 'Alpine' | 'NeXTerra';
export type TournamentStatus = 'upcoming' | 'live' | 'completed';

export interface PlayerAccount {
  id: string;
  fullName: string;
  ffUid: string;
  ign: string;
  contact: string; // Email or Mobile Number
  walletBalance: number;
  winningBalance: number;
  totalKills: number;
  matchesPlayed: number;
  matchesWon: number;
  matchesLost: number;
  totalWinnings: number;
  referralCode: string;
  referredBy?: string;
  referralCount: number;
  referralEarnings: number;
  isBanned: boolean;
  createdAt: string;
}

export interface ManagerPermissions {
  canManageRooms: boolean;
  canSubmitResults: boolean;
  canReplySupport: boolean;
}

export interface ManagerAdminAccount {
  id: string;
  name: string;
  username: string;
  status: 'active' | 'suspended';
  permissions: ManagerPermissions;
  assignedTournamentIds: string[];
  assignAllMatches: boolean;
  createdAt: string;
}

export interface TournamentSlot {
  slotNumber: number;
  userId: string;
  ign: string;
  ffUid: string;
  joinedAt: string;
}

export interface MatchResultEntry {
  userId: string;
  ign: string;
  ffUid: string;
  slotNumber: number;
  rank: number;
  kills: number;
  killPrize: number;
  rankPrize: number;
  totalPrize: number;
}

export interface Tournament {
  id: string;
  title: string;
  category: TournamentCategory;
  format: TournamentFormat;
  map: TournamentMap;
  bannerImageUrl?: string;
  startsAt: string; // ISO timestamp
  entryFee: number;
  perKillPrize: number;
  prizePool: number;
  maxSlots: number;
  status: TournamentStatus;
  roomId: string;
  roomPassword: string;
  roomPublishedAt?: string;
  slots: TournamentSlot[];
  results: MatchResultEntry[];
  pendingResults?: MatchResultEntry[];
  pendingSubmittedBy?: string;
  pendingSubmittedAt?: string;
  prizesDistributed: boolean;
  createdAt: string;
}

export type TransactionType = 'deposit' | 'withdrawal' | 'entry_fee' | 'winning' | 'referral' | 'refund';
export type TransactionStatus = 'pending' | 'approved' | 'rejected' | 'completed';

export interface WalletTransaction {
  id: string;
  userId: string;
  userName: string;
  userIgn: string;
  userContact: string;
  type: TransactionType;
  amount: number;
  status: TransactionStatus;
  utr?: string;
  paymentMethod?: string;
  payoutDestination?: string;
  screenshotDataUrl?: string;
  note: string;
  adminNote?: string;
  createdAt: string;
  resolvedAt?: string;
}

export type SupportCategory =
  | 'Payment Issue'
  | 'Room ID Issue'
  | 'Hacker Report'
  | 'Account Help'
  | 'General Query';

export type SupportTicketStatus = 'open' | 'in_progress' | 'resolved';

export interface SupportMessage {
  id: string;
  senderRole: UserRole;
  senderName: string;
  text: string;
  attachmentDataUrl?: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  userId: string;
  userIgn: string;
  userUid: string;
  userContact: string;
  category: SupportCategory;
  subject: string;
  status: SupportTicketStatus;
  messages: SupportMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  tone: 'info' | 'success' | 'warning';
  createdAt: string;
}

export interface AppSettings {
  upiId: string;
  upiMerchantName: string;
  customQrDataUrl: string;
  bannerTextHindi: string;
  bannerTextEnglish: string;
  telegramUrl: string;
  supportLabel: string;
  referralBonusReferrer: number;
  referralBonusNewUser: number;
}

export interface AuthSession {
  token: string;
  role: UserRole;
  user?: PlayerAccount;
  masterAdmin?: { email: string };
  managerAdmin?: ManagerAdminAccount;
}

export interface BootstrapStatus {
  masterAdminClaimed: boolean;
  settings: AppSettings;
}

export interface LeaderboardEntry {
  id: string;
  ign: string;
  ffUid: string;
  totalKills: number;
  matchesWon: number;
  matchesPlayed: number;
  totalWinnings: number;
}
