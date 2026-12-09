import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { createServer as createViteServer } from 'vite';
import type {
  AppSettings,
  LeaderboardEntry,
  ManagerAdminAccount,
  MatchResultEntry,
  NotificationItem,
  PlayerAccount,
  SupportCategory,
  SupportMessage,
  SupportTicket,
  SupportTicketStatus,
  Tournament,
  TournamentCategory,
  TournamentFormat,
  TournamentMap,
  UserRole,
  WalletTransaction,
} from './src/types.ts';

dotenv.config();

interface StoredPlayer extends PlayerAccount {
  passwordHash: string;
}

interface StoredManager extends ManagerAdminAccount {
  passwordHash: string;
}

interface StoredMasterAdmin {
  email: string;
  passwordHash: string;
  updatedAt: string;
}

interface StoreData {
  masterAdmin: StoredMasterAdmin | null;
  managers: StoredManager[];
  players: StoredPlayer[];
  tournaments: Tournament[];
  transactions: WalletTransaction[];
  supportTickets: SupportTicket[];
  settings: AppSettings;
}

interface SessionRecord {
  token: string;
  role: UserRole;
  subjectId: string; // 'master' | manager.id | player.id
  expiresAt: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');
const SESSIONS_PATH = path.join(DATA_DIR, 'sessions.json');
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function sanitizePlayer(player: StoredPlayer): PlayerAccount {
  const { passwordHash: _ignored, ...safe } = player;
  return {
    ...safe,
    matchesLost: typeof safe.matchesLost === 'number' ? safe.matchesLost : Math.max(0, safe.matchesPlayed - safe.matchesWon),
  };
}

function sanitizeManager(manager: StoredManager): ManagerAdminAccount {
  const { passwordHash: _ignored, ...safe } = manager;
  return {
    ...safe,
    permissions: {
      canManageRooms: Boolean(safe.permissions?.canManageRooms),
      canSubmitResults: Boolean(safe.permissions?.canSubmitResults),
      canReplySupport: safe.permissions?.canReplySupport ?? true,
    },
  };
}

function createInitialStore(): StoreData {
  const now = Date.now();
  const min = 60 * 1000;
  const hour = 60 * min;

  const samplePlayers: StoredPlayer[] = [
    {
      id: 'plr_raistar',
      fullName: 'Aarav Sharma',
      ffUid: '2489104521',
      ign: 'INDxRAISTAR',
      contact: 'aarav.ff@example.com',
      passwordHash: hashPassword(crypto.randomBytes(16).toString('hex')),
      walletBalance: 1450,
      winningBalance: 1200,
      totalKills: 68,
      matchesPlayed: 14,
      matchesWon: 5,
      matchesLost: 9,
      totalWinnings: 4850,
      referralCode: 'STRAISTAR',
      referralCount: 6,
      referralEarnings: 120,
      isBanned: false,
      createdAt: new Date(now - 14 * 24 * hour).toISOString(),
    },
    {
      id: 'plr_vortex',
      fullName: 'Rohan Verma',
      ffUid: '3104928174',
      ign: 'VORTEX_OP',
      contact: 'rohan.vortex@example.com',
      passwordHash: hashPassword(crypto.randomBytes(16).toString('hex')),
      walletBalance: 890,
      winningBalance: 740,
      totalKills: 54,
      matchesPlayed: 12,
      matchesWon: 3,
      matchesLost: 9,
      totalWinnings: 3420,
      referralCode: 'STVORTEX9',
      referralCount: 4,
      referralEarnings: 80,
      isBanned: false,
      createdAt: new Date(now - 12 * 24 * hour).toISOString(),
    },
    {
      id: 'plr_kaiser',
      fullName: 'Vikram Patel',
      ffUid: '1892347610',
      ign: 'KAISER_FF',
      contact: 'vikram.kaiser@example.com',
      passwordHash: hashPassword(crypto.randomBytes(16).toString('hex')),
      walletBalance: 620,
      winningBalance: 500,
      totalKills: 47,
      matchesPlayed: 11,
      matchesWon: 3,
      matchesLost: 8,
      totalWinnings: 2790,
      referralCode: 'STKAISER7',
      referralCount: 3,
      referralEarnings: 60,
      isBanned: false,
      createdAt: new Date(now - 10 * 24 * hour).toISOString(),
    },
    {
      id: 'plr_nova',
      fullName: 'Priya Nair',
      ffUid: '4029182734',
      ign: 'NOVA_QUEEN',
      contact: 'priya.nova@example.com',
      passwordHash: hashPassword(crypto.randomBytes(16).toString('hex')),
      walletBalance: 510,
      winningBalance: 410,
      totalKills: 39,
      matchesPlayed: 9,
      matchesWon: 2,
      matchesLost: 7,
      totalWinnings: 2150,
      referralCode: 'STNOVA22',
      referralCount: 2,
      referralEarnings: 40,
      isBanned: false,
      createdAt: new Date(now - 8 * 24 * hour).toISOString(),
    },
    {
      id: 'plr_blaze',
      fullName: 'Karan Singh',
      ffUid: '5192038471',
      ign: 'BLAZE_999',
      contact: 'karan.blaze@example.com',
      passwordHash: hashPassword(crypto.randomBytes(16).toString('hex')),
      walletBalance: 340,
      winningBalance: 240,
      totalKills: 31,
      matchesPlayed: 8,
      matchesWon: 1,
      matchesLost: 7,
      totalWinnings: 1480,
      referralCode: 'STBLAZE5',
      referralCount: 1,
      referralEarnings: 20,
      isBanned: false,
      createdAt: new Date(now - 6 * 24 * hour).toISOString(),
    },
  ];

  const upcomingSquadSlots = Array.from({ length: 34 }, (_, idx) => {
    const sample = samplePlayers[idx % samplePlayers.length];
    const slotNumber = idx + 1;
    return {
      slotNumber,
      userId: idx < samplePlayers.length ? sample.id : `plr_seed_${slotNumber}`,
      ign: idx < samplePlayers.length ? sample.ign : `SQUAD_PRO_${slotNumber}`,
      ffUid: idx < samplePlayers.length ? sample.ffUid : String(2000000000 + slotNumber * 13579),
      joinedAt: new Date(now - (40 - idx) * min).toISOString(),
    };
  });

  const tournaments: Tournament[] = [
    {
      id: 'trn_br_bermuda_prime',
      title: 'Bermuda Prime Squad Cup #48',
      category: 'Battle Royale',
      format: 'Squad',
      map: 'Bermuda',
      bannerImageUrl: '/src/assets/images/banner_battle_royale_1796785141233.jpg',
      startsAt: new Date(now + 11 * min).toISOString(),
      entryFee: 50,
      perKillPrize: 20,
      prizePool: 2000,
      maxSlots: 48,
      status: 'upcoming',
      roomId: '88420915',
      roomPassword: 'FFPRIME77',
      roomPublishedAt: new Date(now - 2 * min).toISOString(),
      slots: upcomingSquadSlots,
      results: [],
      prizesDistributed: false,
      createdAt: new Date(now - 6 * hour).toISOString(),
    },
    {
      id: 'trn_br_purgatory_duo',
      title: 'Purgatory Nightfall Duo',
      category: 'Battle Royale',
      format: 'Duo',
      map: 'Purgatory',
      bannerImageUrl: '/src/assets/images/map_purgatory_1796784573784.jpg',
      startsAt: new Date(now + 75 * min).toISOString(),
      entryFee: 40,
      perKillPrize: 15,
      prizePool: 1500,
      maxSlots: 48,
      status: 'upcoming',
      roomId: '',
      roomPassword: '',
      slots: [
        {
          slotNumber: 4,
          userId: 'plr_vortex',
          ign: 'VORTEX_OP',
          ffUid: '3104928174',
          joinedAt: new Date(now - 35 * min).toISOString(),
        },
        {
          slotNumber: 12,
          userId: 'plr_nova',
          ign: 'NOVA_QUEEN',
          ffUid: '4029182734',
          joinedAt: new Date(now - 20 * min).toISOString(),
        },
      ],
      results: [],
      prizesDistributed: false,
      createdAt: new Date(now - 5 * hour).toISOString(),
    },
    {
      id: 'trn_br_kalahari_solo',
      title: 'Kalahari Desert Solo Rush',
      category: 'Battle Royale',
      format: 'Solo',
      map: 'Kalahari',
      bannerImageUrl: '/src/assets/images/map_kalahari_1796784574054.jpg',
      startsAt: new Date(now + 150 * min).toISOString(),
      entryFee: 25,
      perKillPrize: 12,
      prizePool: 1000,
      maxSlots: 48,
      status: 'upcoming',
      roomId: '',
      roomPassword: '',
      slots: [
        {
          slotNumber: 1,
          userId: 'plr_raistar',
          ign: 'INDxRAISTAR',
          ffUid: '2489104521',
          joinedAt: new Date(now - 50 * min).toISOString(),
        },
        {
          slotNumber: 7,
          userId: 'plr_kaiser',
          ign: 'KAISER_FF',
          ffUid: '1892347610',
          joinedAt: new Date(now - 30 * min).toISOString(),
        },
        {
          slotNumber: 19,
          userId: 'plr_blaze',
          ign: 'BLAZE_999',
          ffUid: '5192038471',
          joinedAt: new Date(now - 10 * min).toISOString(),
        },
      ],
      results: [],
      prizesDistributed: false,
      createdAt: new Date(now - 4 * hour).toISOString(),
    },
    {
      id: 'trn_cs_bermuda_4v4',
      title: 'Clash Squad Elite 4v4 Knockouts',
      category: 'Clash Squad',
      format: '4v4',
      map: 'Bermuda',
      bannerImageUrl: '/src/assets/images/banner_clash_squad_1796785142760.jpg',
      startsAt: new Date(now + 45 * min).toISOString(),
      entryFee: 100,
      perKillPrize: 0,
      prizePool: 700,
      maxSlots: 8,
      status: 'upcoming',
      roomId: '',
      roomPassword: '',
      slots: [
        {
          slotNumber: 1,
          userId: 'plr_raistar',
          ign: 'INDxRAISTAR',
          ffUid: '2489104521',
          joinedAt: new Date(now - 42 * min).toISOString(),
        },
        {
          slotNumber: 2,
          userId: 'plr_kaiser',
          ign: 'KAISER_FF',
          ffUid: '1892347610',
          joinedAt: new Date(now - 18 * min).toISOString(),
        },
      ],
      results: [],
      prizesDistributed: false,
      createdAt: new Date(now - 3 * hour).toISOString(),
    },
    {
      id: 'trn_cs_2v2_kalahari',
      title: 'Tactical 2v2 Wingman Showdown',
      category: 'Clash Squad',
      format: '2v2',
      map: 'Kalahari',
      bannerImageUrl: '/src/assets/images/banner_clash_squad_1796785142760.jpg',
      startsAt: new Date(now + 110 * min).toISOString(),
      entryFee: 60,
      perKillPrize: 0,
      prizePool: 400,
      maxSlots: 8,
      status: 'upcoming',
      roomId: '',
      roomPassword: '',
      slots: [],
      results: [],
      prizesDistributed: false,
      createdAt: new Date(now - 2 * hour).toISOString(),
    },
    {
      id: 'trn_lw_1v1_iron',
      title: 'Lone Wolf 1v1 Headshot Duel',
      category: 'Lone Wolf',
      format: '1v1',
      map: 'Alpine',
      bannerImageUrl: '/src/assets/images/hero_esports_arena_1796784572463.jpg',
      startsAt: new Date(now + 25 * min).toISOString(),
      entryFee: 50,
      perKillPrize: 0,
      prizePool: 90,
      maxSlots: 2,
      status: 'upcoming',
      roomId: '',
      roomPassword: '',
      slots: [
        {
          slotNumber: 1,
          userId: 'plr_blaze',
          ign: 'BLAZE_999',
          ffUid: '5192038471',
          joinedAt: new Date(now - 14 * min).toISOString(),
        },
      ],
      results: [],
      prizesDistributed: false,
      createdAt: new Date(now - 90 * min).toISOString(),
    },
    {
      id: 'trn_done_bermuda_booyah',
      title: 'Bermuda Midnight Masters #47',
      category: 'Battle Royale',
      format: 'Squad',
      map: 'Bermuda',
      bannerImageUrl: '/src/assets/images/map_bermuda_1796784573873.jpg',
      startsAt: new Date(now - 4 * hour).toISOString(),
      entryFee: 50,
      perKillPrize: 20,
      prizePool: 2000,
      maxSlots: 48,
      status: 'completed',
      roomId: '77190442',
      roomPassword: 'DONE88',
      slots: samplePlayers.map((p, idx) => ({
        slotNumber: idx + 1,
        userId: p.id,
        ign: p.ign,
        ffUid: p.ffUid,
        joinedAt: new Date(now - 5 * hour).toISOString(),
      })),
      results: [
        {
          userId: 'plr_raistar',
          ign: 'INDxRAISTAR',
          ffUid: '2489104521',
          slotNumber: 1,
          rank: 1,
          kills: 11,
          killPrize: 220,
          rankPrize: 800,
          totalPrize: 1020,
        },
        {
          userId: 'plr_vortex',
          ign: 'VORTEX_OP',
          ffUid: '3104928174',
          slotNumber: 2,
          rank: 2,
          kills: 7,
          killPrize: 140,
          rankPrize: 400,
          totalPrize: 540,
        },
        {
          userId: 'plr_kaiser',
          ign: 'KAISER_FF',
          ffUid: '1892347610',
          slotNumber: 3,
          rank: 3,
          kills: 5,
          killPrize: 100,
          rankPrize: 200,
          totalPrize: 300,
        },
        {
          userId: 'plr_nova',
          ign: 'NOVA_QUEEN',
          ffUid: '4029182734',
          slotNumber: 4,
          rank: 4,
          kills: 4,
          killPrize: 80,
          rankPrize: 0,
          totalPrize: 80,
        },
      ],
      prizesDistributed: true,
      createdAt: new Date(now - 8 * hour).toISOString(),
    },
    {
      id: 'trn_done_cs_rush',
      title: 'Clash Squad 1v1 Sniper Challenge',
      category: 'Clash Squad',
      format: '1v1',
      map: 'Purgatory',
      bannerImageUrl: '/src/assets/images/banner_clash_squad_1796785142760.jpg',
      startsAt: new Date(now - 9 * hour).toISOString(),
      entryFee: 100,
      perKillPrize: 0,
      prizePool: 180,
      maxSlots: 2,
      status: 'completed',
      roomId: '66219011',
      roomPassword: 'SNIPER',
      slots: [
        {
          slotNumber: 1,
          userId: 'plr_vortex',
          ign: 'VORTEX_OP',
          ffUid: '3104928174',
          joinedAt: new Date(now - 10 * hour).toISOString(),
        },
        {
          slotNumber: 2,
          userId: 'plr_blaze',
          ign: 'BLAZE_999',
          ffUid: '5192038471',
          joinedAt: new Date(now - 10 * hour).toISOString(),
        },
      ],
      results: [
        {
          userId: 'plr_vortex',
          ign: 'VORTEX_OP',
          ffUid: '3104928174',
          slotNumber: 1,
          rank: 1,
          kills: 6,
          killPrize: 0,
          rankPrize: 180,
          totalPrize: 180,
        },
      ],
      prizesDistributed: true,
      createdAt: new Date(now - 12 * hour).toISOString(),
    },
  ];

  return {
    masterAdmin: null,
    managers: [],
    players: samplePlayers,
    tournaments,
    transactions: [],
    supportTickets: [],
    settings: {
      upiId: 'sportstournament@okaxis',
      upiMerchantName: 'Sports Tournament Arena',
      customQrDataUrl: '',
      bannerTextHindi:
        'चेतावनी: किसी भी प्रकार के हैक, पैनल, ग्लिच या टीम-अप करने वाले खिलाड़ी की ID तुरंत परमानेंट बैन कर दी जाएगी और एंट्री फीस वापस नहीं होगी।',
      bannerTextEnglish:
        'Fair Play Notice: Room ID & Password unlock 15 minutes before match start. Prizes are credited directly to your wallet after match verification.',
      telegramUrl: 'https://t.me/sportstournament_support',
      supportLabel: 'Telegram 24x7 Support',
      referralBonusReferrer: 20,
      referralBonusNewUser: 10,
    },
  };
}

function loadStore(): StoreData {
  ensureDataDir();
  if (!fs.existsSync(STORE_PATH)) {
    const initial = createInitialStore();
    saveStore(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as StoreData;
    if (!Array.isArray(parsed.supportTickets)) parsed.supportTickets = [];
    if (Array.isArray(parsed.players)) {
      parsed.players = parsed.players.map((p) => ({
        ...p,
        matchesLost:
          typeof p.matchesLost === 'number'
            ? p.matchesLost
            : Math.max(0, (p.matchesPlayed || 0) - (p.matchesWon || 0)),
      }));
    }
    if (Array.isArray(parsed.managers)) {
      parsed.managers = parsed.managers.map((m) => ({
        ...m,
        permissions: {
          canManageRooms: Boolean(m.permissions?.canManageRooms),
          canSubmitResults: Boolean(m.permissions?.canSubmitResults),
          canReplySupport: m.permissions?.canReplySupport ?? true,
        },
      }));
    }
    return parsed;
  } catch {
    const initial = createInitialStore();
    saveStore(initial);
    return initial;
  }
}

function saveStore(data: StoreData): void {
  ensureDataDir();
  const tmpPath = `${STORE_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function loadSessions(): Map<string, SessionRecord> {
  ensureDataDir();
  const map = new Map<string, SessionRecord>();
  if (!fs.existsSync(SESSIONS_PATH)) return map;
  try {
    const raw = fs.readFileSync(SESSIONS_PATH, 'utf8');
    const items = JSON.parse(raw) as SessionRecord[];
    const now = Date.now();
    for (const item of items) {
      if (item && item.token && item.expiresAt > now) {
        map.set(item.token, item);
      }
    }
  } catch {
    // Ignore corrupted session file
  }
  return map;
}

function saveSessions(map: Map<string, SessionRecord>): void {
  ensureDataDir();
  const now = Date.now();
  const active = Array.from(map.values()).filter((s) => s.expiresAt > now);
  const tmpPath = `${SESSIONS_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(active, null, 2), 'utf8');
  fs.renameSync(tmpPath, SESSIONS_PATH);
}

const store = loadStore();
const sessions = loadSessions();

function createSession(role: UserRole, subjectId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, {
    token,
    role,
    subjectId,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  saveSessions(sessions);
  return token;
}

interface AuthedRequest extends Request {
  session?: SessionRecord;
  currentPlayer?: StoredPlayer;
  currentManager?: StoredManager;
}

function extractBearer(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || typeof auth !== 'string') return null;
  if (!auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim() || null;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const session = sessions.get(token);
  if (!session || session.expiresAt <= Date.now()) {
    if (session) {
      sessions.delete(token);
      saveSessions(sessions);
    }
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }

  if (session.role === 'player') {
    const player = store.players.find((p) => p.id === session.subjectId);
    if (!player) {
      res.status(401).json({ error: 'Player account not found.' });
      return;
    }
    if (player.isBanned) {
      res.status(403).json({ error: 'Account suspended for violating fair-play rules.' });
      return;
    }
    req.currentPlayer = player;
  } else if (session.role === 'manager_admin') {
    const manager = store.managers.find((m) => m.id === session.subjectId);
    if (!manager) {
      res.status(401).json({ error: 'Manager account not found.' });
      return;
    }
    if (manager.status !== 'active') {
      res.status(403).json({ error: 'Manager account is currently suspended.' });
      return;
    }
    req.currentManager = manager;
  } else if (session.role === 'master_admin') {
    if (!store.masterAdmin) {
      res.status(401).json({ error: 'Master Admin is not configured.' });
      return;
    }
  }

  req.session = session;
  next();
}

function requireMasterAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.session || req.session.role !== 'master_admin') {
    res.status(403).json({ error: 'Restricted to Master Admin only.' });
    return;
  }
  next();
}

function requireManagerOrMaster(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.session || (req.session.role !== 'master_admin' && req.session.role !== 'manager_admin')) {
    res.status(403).json({ error: 'Admin privileges required.' });
    return;
  }
  next();
}

function canManagerAccessTournament(manager: StoredManager, tournamentId: string): boolean {
  return manager.assignAllMatches || manager.assignedTournamentIds.includes(tournamentId);
}

function sanitizeTournamentForViewer(tournament: Tournament, session?: SessionRecord): Tournament {
  if (session && (session.role === 'master_admin' || session.role === 'manager_admin')) {
    return tournament;
  }
  const playerId = session?.role === 'player' ? session.subjectId : null;
  const isJoined = playerId ? tournament.slots.some((s) => s.userId === playerId) : false;
  const startsMs = new Date(tournament.startsAt).getTime();
  const minutesRemaining = (startsMs - Date.now()) / 60000;
  const canSeeRoom =
    isJoined &&
    Boolean(tournament.roomId) &&
    (tournament.status === 'live' || minutesRemaining <= 15);

  return {
    ...tournament,
    roomId: canSeeRoom ? tournament.roomId : '',
    roomPassword: canSeeRoom ? tournament.roomPassword : '',
    pendingResults: undefined,
    pendingSubmittedBy: undefined,
    pendingSubmittedAt: undefined,
  };
}

function isValidImageDataUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (value.length > 2_000_000) return false;
  return /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(value);
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isValidBannerImage(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/src/assets/')) return true;
  if (isValidImageDataUrl(trimmed)) return true;
  return isValidHttpUrl(trimmed);
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '3mb' }));

  // 1. Bootstrap & Public Config
  app.get('/api/auth/bootstrap-status', (_req: Request, res: Response) => {
    res.json({
      masterAdminClaimed: store.masterAdmin !== null,
      settings: store.settings,
    });
  });

  // 2. Player Registration
  app.post('/api/auth/register', (req: Request, res: Response) => {
    const { fullName, ffUid, ign, contact, password, referralCode } = req.body ?? {};
    if (
      typeof fullName !== 'string' ||
      typeof ffUid !== 'string' ||
      typeof ign !== 'string' ||
      typeof contact !== 'string' ||
      typeof password !== 'string'
    ) {
      res.status(400).json({ error: 'All required player registration fields must be valid text.' });
      return;
    }

    const cleanName = fullName.trim();
    const cleanUid = ffUid.trim();
    const cleanIgn = ign.trim();
    const cleanContact = contact.trim().toLowerCase();

    if (cleanName.length < 2 || cleanName.length > 60) {
      res.status(400).json({ error: 'Full name must be between 2 and 60 characters.' });
      return;
    }
    if (!/^\d{6,14}$/.test(cleanUid)) {
      res.status(400).json({ error: 'Free Fire UID must be 6 to 14 digits.' });
      return;
    }
    if (cleanIgn.length < 2 || cleanIgn.length > 30) {
      res.status(400).json({ error: 'In-Game Name (IGN) must be between 2 and 30 characters.' });
      return;
    }
    if (cleanContact.length < 5 || cleanContact.length > 100) {
      res.status(400).json({ error: 'Please enter a valid Email or Mobile Number.' });
      return;
    }
    if (password.length < 6 || password.length > 100) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    if (store.players.some((p) => p.contact.toLowerCase() === cleanContact)) {
      res.status(409).json({ error: 'An account with this Email or Mobile Number already exists.' });
      return;
    }
    if (store.players.some((p) => p.ffUid === cleanUid)) {
      res.status(409).json({ error: 'This Free Fire UID is already registered.' });
      return;
    }

    let referrer: StoredPlayer | undefined;
    const cleanRef = typeof referralCode === 'string' ? referralCode.trim().toUpperCase() : '';
    if (cleanRef) {
      referrer = store.players.find((p) => p.referralCode.toUpperCase() === cleanRef && !p.isBanned);
      if (!referrer) {
        res.status(400).json({ error: 'Invalid referral code. Clear it or verify the code.' });
        return;
      }
    }

    const baseCode = cleanIgn.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 5) || 'PLAYER';
    let generatedCode = `ST${baseCode}${crypto.randomInt(10, 99)}`;
    while (store.players.some((p) => p.referralCode === generatedCode)) {
      generatedCode = `ST${baseCode}${crypto.randomInt(100, 999)}`;
    }

    const welcomeBonus = referrer ? store.settings.referralBonusNewUser : 0;
    const newPlayer: StoredPlayer = {
      id: generateId('plr'),
      fullName: cleanName,
      ffUid: cleanUid,
      ign: cleanIgn,
      contact: cleanContact,
      passwordHash: hashPassword(password),
      walletBalance: welcomeBonus,
      winningBalance: 0,
      totalKills: 0,
      matchesPlayed: 0,
      matchesWon: 0,
      matchesLost: 0,
      totalWinnings: 0,
      referralCode: generatedCode,
      referredBy: referrer?.id,
      referralCount: 0,
      referralEarnings: 0,
      isBanned: false,
      createdAt: new Date().toISOString(),
    };

    store.players.push(newPlayer);

    if (referrer) {
      const refBonus = store.settings.referralBonusReferrer;
      referrer.walletBalance += refBonus;
      referrer.referralCount += 1;
      referrer.referralEarnings += refBonus;
      store.transactions.unshift({
        id: generateId('txn'),
        userId: referrer.id,
        userName: referrer.fullName,
        userIgn: referrer.ign,
        userContact: referrer.contact,
        type: 'referral',
        amount: refBonus,
        status: 'completed',
        note: `Referral bonus for inviting ${newPlayer.ign}`,
        createdAt: new Date().toISOString(),
        resolvedAt: new Date().toISOString(),
      });
      if (welcomeBonus > 0) {
        store.transactions.unshift({
          id: generateId('txn'),
          userId: newPlayer.id,
          userName: newPlayer.fullName,
          userIgn: newPlayer.ign,
          userContact: newPlayer.contact,
          type: 'referral',
          amount: welcomeBonus,
          status: 'completed',
          note: `Welcome referral bonus from ${referrer.referralCode}`,
          createdAt: new Date().toISOString(),
          resolvedAt: new Date().toISOString(),
        });
      }
    }

    saveStore(store);
    const token = createSession('player', newPlayer.id);
    res.status(201).json({
      token,
      role: 'player',
      user: sanitizePlayer(newPlayer),
    });
  });

  // 3. Player Login
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { contact, password } = req.body ?? {};
    if (typeof contact !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Email/Mobile and password are required.' });
      return;
    }
    const cleanContact = contact.trim().toLowerCase();
    const player = store.players.find((p) => p.contact.toLowerCase() === cleanContact);
    if (!player || !verifyPassword(password, player.passwordHash)) {
      res.status(401).json({ error: 'Invalid Email/Mobile or password.' });
      return;
    }
    if (player.isBanned) {
      res.status(403).json({ error: 'Your account has been banned for fair-play violation.' });
      return;
    }
    const token = createSession('player', player.id);
    res.json({
      token,
      role: 'player',
      user: sanitizePlayer(player),
    });
  });

  // 4. Player Forgot Password (UID + Contact Verification)
  app.post('/api/auth/forgot-password', (req: Request, res: Response) => {
    const { contact, ffUid, newPassword } = req.body ?? {};
    if (typeof contact !== 'string' || typeof ffUid !== 'string' || typeof newPassword !== 'string') {
      res.status(400).json({ error: 'Contact, Free Fire UID, and new password are required.' });
      return;
    }
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }
    const cleanContact = contact.trim().toLowerCase();
    const cleanUid = ffUid.trim();
    const player = store.players.find(
      (p) => p.contact.toLowerCase() === cleanContact && p.ffUid === cleanUid
    );
    if (!player) {
      res.status(404).json({ error: 'No player found matching both Email/Mobile and Free Fire UID.' });
      return;
    }
    player.passwordHash = hashPassword(newPassword);
    saveStore(store);
    res.json({ message: 'Password updated successfully. You can now log in.' });
  });

  // 5. First-Time Master Admin Setup (One-time atomic lock)
  app.post('/api/auth/master-setup', (req: Request, res: Response) => {
    if (store.masterAdmin !== null) {
      res.status(403).json({ error: 'Master Admin has already been configured. Setup is locked.' });
      return;
    }
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Master Admin email and password/PIN are required.' });
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'Please enter a valid Master Admin email address.' });
      return;
    }
    if (password.length < 6 || password.length > 100) {
      res.status(400).json({ error: 'Master Password / PIN must be at least 6 characters.' });
      return;
    }

    store.masterAdmin = {
      email: cleanEmail,
      passwordHash: hashPassword(password),
      updatedAt: new Date().toISOString(),
    };
    saveStore(store);

    const token = createSession('master_admin', 'master');
    res.status(201).json({
      token,
      role: 'master_admin',
      masterAdmin: { email: store.masterAdmin.email },
    });
  });

  // 6. Master Admin Login
  app.post('/api/auth/master-login', (req: Request, res: Response) => {
    if (!store.masterAdmin) {
      res.status(400).json({ error: 'Master Admin is not set up yet. Complete first-time setup.' });
      return;
    }
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Email and password/PIN are required.' });
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    if (
      cleanEmail !== store.masterAdmin.email.toLowerCase() ||
      !verifyPassword(password, store.masterAdmin.passwordHash)
    ) {
      res.status(401).json({ error: 'Invalid Master Admin credentials.' });
      return;
    }
    const token = createSession('master_admin', 'master');
    res.json({
      token,
      role: 'master_admin',
      masterAdmin: { email: store.masterAdmin.email },
    });
  });

  // 7. Manager Admin Login
  app.post('/api/auth/manager-login', (req: Request, res: Response) => {
    const { username, password } = req.body ?? {};
    if (typeof username !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Manager ID/Email and password are required.' });
      return;
    }
    const cleanUsername = username.trim().toLowerCase();
    const manager = store.managers.find((m) => m.username.toLowerCase() === cleanUsername);
    if (!manager || !verifyPassword(password, manager.passwordHash)) {
      res.status(401).json({ error: 'Invalid Manager Admin credentials.' });
      return;
    }
    if (manager.status !== 'active') {
      res.status(403).json({ error: 'Your Manager account is suspended by Master Admin.' });
      return;
    }
    const token = createSession('manager_admin', manager.id);
    res.json({
      token,
      role: 'manager_admin',
      managerAdmin: sanitizeManager(manager),
    });
  });

  // 8. Logout & Current Session
  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res: Response) => {
    if (req.session) {
      sessions.delete(req.session.token);
      saveSessions(sessions);
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
    if (!req.session) {
      res.status(401).json({ error: 'Not authenticated.' });
      return;
    }
    if (req.session.role === 'player' && req.currentPlayer) {
      res.json({ role: 'player', user: sanitizePlayer(req.currentPlayer) });
      return;
    }
    if (req.session.role === 'master_admin' && store.masterAdmin) {
      res.json({ role: 'master_admin', masterAdmin: { email: store.masterAdmin.email } });
      return;
    }
    if (req.session.role === 'manager_admin' && req.currentManager) {
      res.json({ role: 'manager_admin', managerAdmin: sanitizeManager(req.currentManager) });
      return;
    }
    res.status(401).json({ error: 'Session invalid.' });
  });

  // 9. Public / Authenticated Data Feeds
  app.get('/api/tournaments', (req: AuthedRequest, res: Response) => {
    const token = extractBearer(req);
    const session = token ? sessions.get(token) : undefined;
    const validSession = session && session.expiresAt > Date.now() ? session : undefined;

    let list = store.tournaments;
    if (validSession?.role === 'manager_admin') {
      const mgr = store.managers.find((m) => m.id === validSession.subjectId);
      if (mgr) {
        list = list.filter((t) => canManagerAccessTournament(mgr, t.id));
      } else {
        list = [];
      }
    }

    res.json({
      tournaments: list.map((t) => sanitizeTournamentForViewer(t, validSession)),
      settings: store.settings,
    });
  });

  app.get('/api/leaderboard', (_req: Request, res: Response) => {
    const entries: LeaderboardEntry[] = store.players
      .filter((p) => !p.isBanned)
      .sort((a, b) => b.totalWinnings - a.totalWinnings || b.totalKills - a.totalKills)
      .slice(0, 25)
      .map((p) => ({
        id: p.id,
        ign: p.ign,
        ffUid: p.ffUid,
        totalKills: p.totalKills,
        matchesWon: p.matchesWon,
        matchesPlayed: p.matchesPlayed,
        totalWinnings: p.totalWinnings,
      }));
    res.json({ leaderboard: entries });
  });

  // 10. Player Profile Edit & Notifications
  app.patch('/api/player/profile', requireAuth, (req: AuthedRequest, res: Response) => {
    if (req.session?.role !== 'player' || !req.currentPlayer) {
      res.status(403).json({ error: 'Only player accounts can edit player profile.' });
      return;
    }
    const { fullName, ign, ffUid } = req.body ?? {};
    const player = req.currentPlayer;

    if (typeof fullName === 'string') {
      const cleanName = fullName.trim();
      if (cleanName.length < 2 || cleanName.length > 60) {
        res.status(400).json({ error: 'Full name must be between 2 and 60 characters.' });
        return;
      }
      player.fullName = cleanName;
    }

    if (typeof ign === 'string') {
      const cleanIgn = ign.trim();
      if (cleanIgn.length < 2 || cleanIgn.length > 30) {
        res.status(400).json({ error: 'In-Game Name (IGN) must be between 2 and 30 characters.' });
        return;
      }
      player.ign = cleanIgn;
    }

    if (typeof ffUid === 'string') {
      const cleanUid = ffUid.trim();
      if (!/^\d{6,14}$/.test(cleanUid)) {
        res.status(400).json({ error: 'Free Fire UID must be 6 to 14 numeric digits.' });
        return;
      }
      if (store.players.some((p) => p.id !== player.id && p.ffUid === cleanUid)) {
        res.status(409).json({ error: 'This Free Fire UID is already linked to another player.' });
        return;
      }
      player.ffUid = cleanUid;
    }

    saveStore(store);
    res.json({ user: sanitizePlayer(player) });
  });

  app.get('/api/player/notifications', requireAuth, (req: AuthedRequest, res: Response) => {
    if (req.session?.role !== 'player' || !req.currentPlayer) {
      res.status(403).json({ error: 'Player access only.' });
      return;
    }
    const player = req.currentPlayer;
    const notifications: NotificationItem[] = [];

    // Room unlock notifications
    for (const t of store.tournaments) {
      const joined = t.slots.find((s) => s.userId === player.id);
      if (!joined || t.status === 'completed') continue;
      const minsLeft = (new Date(t.startsAt).getTime() - Date.now()) / 60000;
      if (t.roomId && (t.status === 'live' || minsLeft <= 15)) {
        notifications.push({
          id: `notif_room_${t.id}`,
          title: `Room ID Ready · ${t.title}`,
          detail: `Slot #${joined.slotNumber} unlocked. Copy Room ID & Password inside My Matches.`,
          tone: 'info',
          createdAt: t.roomPublishedAt || t.startsAt,
        });
      }
    }

    // Recent wallet decisions & winnings
    for (const txn of store.transactions.filter((x) => x.userId === player.id).slice(0, 6)) {
      if (txn.type === 'deposit' || txn.type === 'withdrawal' || txn.type === 'winning') {
        notifications.push({
          id: `notif_txn_${txn.id}`,
          title: `${txn.type.toUpperCase()} · ${txn.status.toUpperCase()}`,
          detail: `${txn.note} (₹${txn.amount})`,
          tone: txn.status === 'rejected' ? 'warning' : txn.status === 'pending' ? 'info' : 'success',
          createdAt: txn.resolvedAt || txn.createdAt,
        });
      }
    }

    // Recent support specialist replies
    for (const ticket of store.supportTickets.filter((tk) => tk.userId === player.id).slice(0, 4)) {
      const lastMsg = ticket.messages[ticket.messages.length - 1];
      if (lastMsg && lastMsg.senderRole !== 'player') {
        notifications.push({
          id: `notif_sup_${ticket.id}_${lastMsg.id}`,
          title: `Support Reply · ${ticket.category}`,
          detail: `${lastMsg.senderName}: ${lastMsg.text.slice(0, 80)}`,
          tone: 'info',
          createdAt: lastMsg.createdAt,
        });
      }
    }

    notifications.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json({ notifications: notifications.slice(0, 12) });
  });

  // 11. Player Actions: Join Tournament with Slot Selection
  app.post('/api/tournaments/:id/join', requireAuth, (req: AuthedRequest, res: Response) => {
    if (req.session?.role !== 'player' || !req.currentPlayer) {
      res.status(403).json({ error: 'Only player accounts can join matches.' });
      return;
    }
    const tournament = store.tournaments.find((t) => t.id === req.params.id);
    if (!tournament) {
      res.status(404).json({ error: 'Tournament not found.' });
      return;
    }
    if (tournament.status !== 'upcoming') {
      res.status(400).json({ error: 'Registration is closed for this match.' });
      return;
    }

    const player = req.currentPlayer;
    if (tournament.slots.some((s) => s.userId === player.id)) {
      res.status(400).json({ error: 'You have already joined this tournament.' });
      return;
    }
    if (tournament.slots.length >= tournament.maxSlots) {
      res.status(400).json({ error: 'All slots in this tournament are full.' });
      return;
    }

    const { slotNumber, ign } = req.body ?? {};
    const parsedSlot = Number(slotNumber);
    if (!Number.isInteger(parsedSlot) || parsedSlot < 1 || parsedSlot > tournament.maxSlots) {
      res.status(400).json({ error: `Choose a valid slot number between 1 and ${tournament.maxSlots}.` });
      return;
    }
    if (tournament.slots.some((s) => s.slotNumber === parsedSlot)) {
      res.status(409).json({ error: `Slot #${parsedSlot} was just taken. Pick another available slot.` });
      return;
    }

    const cleanIgn = typeof ign === 'string' && ign.trim().length >= 2 ? ign.trim() : player.ign;
    if (cleanIgn.length > 30) {
      res.status(400).json({ error: 'In-Game Name must be 30 characters or less.' });
      return;
    }

    if (player.walletBalance < tournament.entryFee) {
      res.status(400).json({
        error: `Insufficient wallet balance. Required ₹${tournament.entryFee}, available ₹${player.walletBalance}.`,
      });
      return;
    }

    player.walletBalance -= tournament.entryFee;
    player.matchesPlayed += 1;
    tournament.slots.push({
      slotNumber: parsedSlot,
      userId: player.id,
      ign: cleanIgn,
      ffUid: player.ffUid,
      joinedAt: new Date().toISOString(),
    });

    store.transactions.unshift({
      id: generateId('txn'),
      userId: player.id,
      userName: player.fullName,
      userIgn: cleanIgn,
      userContact: player.contact,
      type: 'entry_fee',
      amount: tournament.entryFee,
      status: 'completed',
      note: `Entry fee for ${tournament.title} (Slot #${parsedSlot})`,
      createdAt: new Date().toISOString(),
      resolvedAt: new Date().toISOString(),
    });

    saveStore(store);
    res.json({
      user: sanitizePlayer(player),
      tournament: sanitizeTournamentForViewer(tournament, req.session),
    });
  });

  // 12. Player Wallet: Transactions, Deposit Request, Withdrawal Request
  app.get('/api/wallet/transactions', requireAuth, (req: AuthedRequest, res: Response) => {
    if (req.session?.role !== 'player' || !req.currentPlayer) {
      res.status(403).json({ error: 'Player access only.' });
      return;
    }
    const list = store.transactions.filter((t) => t.userId === req.currentPlayer!.id);
    res.json({ transactions: list });
  });

  app.post('/api/wallet/deposit', requireAuth, (req: AuthedRequest, res: Response) => {
    if (req.session?.role !== 'player' || !req.currentPlayer) {
      res.status(403).json({ error: 'Player access only.' });
      return;
    }
    const { amount, utr, screenshotDataUrl } = req.body ?? {};
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount < 10 || numAmount > 50000) {
      res.status(400).json({ error: 'Deposit amount must be between ₹10 and ₹50,000.' });
      return;
    }
    if (typeof utr !== 'string' || !/^\d{12}$/.test(utr.trim())) {
      res.status(400).json({ error: 'Please enter a valid 12-digit UTR / Transaction ID.' });
      return;
    }
    const cleanUtr = utr.trim();
    if (store.transactions.some((t) => t.utr === cleanUtr && t.status !== 'rejected')) {
      res.status(409).json({ error: 'This UTR / Transaction ID has already been submitted.' });
      return;
    }
    if (!isValidImageDataUrl(screenshotDataUrl)) {
      res.status(400).json({ error: 'Please upload a valid payment screenshot (PNG, JPG, or WEBP under 1.5MB).' });
      return;
    }

    const player = req.currentPlayer;
    const txn: WalletTransaction = {
      id: generateId('dep'),
      userId: player.id,
      userName: player.fullName,
      userIgn: player.ign,
      userContact: player.contact,
      type: 'deposit',
      amount: Math.round(numAmount),
      status: 'pending',
      utr: cleanUtr,
      screenshotDataUrl,
      note: `Manual UPI Deposit · UTR ${cleanUtr}`,
      createdAt: new Date().toISOString(),
    };
    store.transactions.unshift(txn);
    saveStore(store);
    res.status(201).json({ transaction: txn });
  });

  app.post('/api/wallet/withdraw', requireAuth, (req: AuthedRequest, res: Response) => {
    if (req.session?.role !== 'player' || !req.currentPlayer) {
      res.status(403).json({ error: 'Player access only.' });
      return;
    }
    const { amount, payoutDestination, paymentMethod } = req.body ?? {};
    const numAmount = Math.round(Number(amount));
    if (!Number.isFinite(numAmount) || numAmount < 20 || numAmount > 50000) {
      res.status(400).json({ error: 'Withdrawal amount must be between ₹20 and ₹50,000.' });
      return;
    }
    if (typeof payoutDestination !== 'string' || payoutDestination.trim().length < 5) {
      res.status(400).json({ error: 'Enter a valid UPI ID, PhonePe, or GPay number.' });
      return;
    }
    const player = req.currentPlayer;
    if (player.walletBalance < numAmount) {
      res.status(400).json({ error: `Insufficient balance. Available ₹${player.walletBalance}.` });
      return;
    }

    player.walletBalance -= numAmount;
    player.winningBalance = Math.max(0, player.winningBalance - numAmount);

    const method =
      typeof paymentMethod === 'string' && ['UPI ID', 'PhonePe', 'Google Pay', 'Paytm'].includes(paymentMethod)
        ? paymentMethod
        : 'UPI ID';

    const txn: WalletTransaction = {
      id: generateId('wdl'),
      userId: player.id,
      userName: player.fullName,
      userIgn: player.ign,
      userContact: player.contact,
      type: 'withdrawal',
      amount: numAmount,
      status: 'pending',
      paymentMethod: method,
      payoutDestination: payoutDestination.trim(),
      note: `Withdrawal via ${method} (${payoutDestination.trim()})`,
      createdAt: new Date().toISOString(),
    };
    store.transactions.unshift(txn);
    saveStore(store);
    res.status(201).json({ transaction: txn, user: sanitizePlayer(player) });
  });

  // 13. Support Specialist Chat & Tickets (Player + Master Admin + Manager Admin)
  app.get('/api/support/tickets', requireAuth, (req: AuthedRequest, res: Response) => {
    if (!req.session) {
      res.status(401).json({ error: 'Not authenticated.' });
      return;
    }
    if (req.session.role === 'player' && req.currentPlayer) {
      const ownTickets = store.supportTickets.filter((t) => t.userId === req.currentPlayer!.id);
      res.json({ tickets: ownTickets });
      return;
    }
    if (req.session.role === 'manager_admin' && req.currentManager) {
      if (!req.currentManager.permissions.canReplySupport) {
        res.status(403).json({ error: 'Support desk access is disabled for your Manager account.' });
        return;
      }
      res.json({ tickets: store.supportTickets });
      return;
    }
    if (req.session.role === 'master_admin') {
      res.json({ tickets: store.supportTickets });
      return;
    }
    res.status(403).json({ error: 'Access denied.' });
  });

  app.post('/api/support/tickets', requireAuth, (req: AuthedRequest, res: Response) => {
    if (req.session?.role !== 'player' || !req.currentPlayer) {
      res.status(403).json({ error: 'Only players can open support tickets.' });
      return;
    }
    const { category, subject, message, attachmentDataUrl } = req.body ?? {};
    const validCategories: SupportCategory[] = [
      'Payment Issue',
      'Room ID Issue',
      'Hacker Report',
      'Account Help',
      'General Query',
    ];
    if (!validCategories.includes(category)) {
      res.status(400).json({ error: 'Select a valid support issue category.' });
      return;
    }
    if (typeof subject !== 'string' || subject.trim().length < 3 || subject.trim().length > 100) {
      res.status(400).json({ error: 'Subject must be between 3 and 100 characters.' });
      return;
    }
    if (typeof message !== 'string' || message.trim().length < 3 || message.trim().length > 1500) {
      res.status(400).json({ error: 'Message must be between 3 and 1500 characters.' });
      return;
    }
    if (attachmentDataUrl && !isValidImageDataUrl(attachmentDataUrl)) {
      res.status(400).json({ error: 'Attachment must be a valid PNG, JPG, or WEBP image under 1.5MB.' });
      return;
    }

    const player = req.currentPlayer;
    const nowIso = new Date().toISOString();
    const ticket: SupportTicket = {
      id: generateId('sup'),
      userId: player.id,
      userIgn: player.ign,
      userUid: player.ffUid,
      userContact: player.contact,
      category,
      subject: subject.trim(),
      status: 'open',
      messages: [
        {
          id: generateId('msg'),
          senderRole: 'player',
          senderName: player.ign,
          text: message.trim(),
          attachmentDataUrl: attachmentDataUrl || undefined,
          createdAt: nowIso,
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    store.supportTickets.unshift(ticket);
    saveStore(store);
    res.status(201).json({ ticket });
  });

  app.post('/api/support/tickets/:id/messages', requireAuth, (req: AuthedRequest, res: Response) => {
    const ticket = store.supportTickets.find((t) => t.id === req.params.id);
    if (!ticket) {
      res.status(404).json({ error: 'Support ticket not found.' });
      return;
    }
    if (!req.session) {
      res.status(401).json({ error: 'Not authenticated.' });
      return;
    }

    let senderName = 'Support Specialist';
    if (req.session.role === 'player') {
      if (!req.currentPlayer || ticket.userId !== req.currentPlayer.id) {
        res.status(403).json({ error: 'You can only reply to your own support tickets.' });
        return;
      }
      senderName = req.currentPlayer.ign;
    } else if (req.session.role === 'manager_admin') {
      if (!req.currentManager || !req.currentManager.permissions.canReplySupport) {
        res.status(403).json({ error: 'Support reply permission is disabled for your Manager account.' });
        return;
      }
      senderName = `${req.currentManager.name} (Manager Support)`;
    } else if (req.session.role === 'master_admin') {
      senderName = 'Support Specialist (Master Admin)';
    }

    const { text, attachmentDataUrl } = req.body ?? {};
    if (typeof text !== 'string' || text.trim().length < 1 || text.trim().length > 1500) {
      res.status(400).json({ error: 'Message text must be between 1 and 1500 characters.' });
      return;
    }
    if (attachmentDataUrl && !isValidImageDataUrl(attachmentDataUrl)) {
      res.status(400).json({ error: 'Attachment must be a valid PNG, JPG, or WEBP image.' });
      return;
    }

    const msg: SupportMessage = {
      id: generateId('msg'),
      senderRole: req.session.role,
      senderName,
      text: text.trim(),
      attachmentDataUrl: attachmentDataUrl || undefined,
      createdAt: new Date().toISOString(),
    };

    ticket.messages.push(msg);
    ticket.updatedAt = msg.createdAt;
    if (req.session.role === 'player') {
      if (ticket.status === 'resolved') ticket.status = 'open';
    } else {
      ticket.status = 'in_progress';
    }

    saveStore(store);
    res.status(201).json({ ticket });
  });

  app.patch('/api/support/tickets/:id/status', requireAuth, (req: AuthedRequest, res: Response) => {
    const ticket = store.supportTickets.find((t) => t.id === req.params.id);
    if (!ticket) {
      res.status(404).json({ error: 'Support ticket not found.' });
      return;
    }
    if (!req.session) {
      res.status(401).json({ error: 'Not authenticated.' });
      return;
    }
    if (req.session.role === 'player') {
      if (!req.currentPlayer || ticket.userId !== req.currentPlayer.id) {
        res.status(403).json({ error: 'Access denied.' });
        return;
      }
    } else if (req.session.role === 'manager_admin') {
      if (!req.currentManager || !req.currentManager.permissions.canReplySupport) {
        res.status(403).json({ error: 'Support permission disabled.' });
        return;
      }
    }

    const status = req.body?.status as SupportTicketStatus;
    if (!['open', 'in_progress', 'resolved'].includes(status)) {
      res.status(400).json({ error: 'Invalid ticket status.' });
      return;
    }

    ticket.status = status;
    ticket.updatedAt = new Date().toISOString();
    saveStore(store);
    res.json({ ticket });
  });

  // 14. Shared Admin/Manager Operations: Room ID & Password + Match Results Submission
  app.patch('/api/admin/tournaments/:id/room', requireAuth, requireManagerOrMaster, (req: AuthedRequest, res: Response) => {
    const tournament = store.tournaments.find((t) => t.id === req.params.id);
    if (!tournament) {
      res.status(404).json({ error: 'Tournament not found.' });
      return;
    }

    if (req.session?.role === 'manager_admin' && req.currentManager) {
      if (!req.currentManager.permissions.canManageRooms) {
        res.status(403).json({ error: 'Your Manager account does not have permission to update Room details.' });
        return;
      }
      if (!canManagerAccessTournament(req.currentManager, tournament.id)) {
        res.status(403).json({ error: 'This match is not assigned to your Manager account.' });
        return;
      }
    }

    const { roomId, roomPassword, status } = req.body ?? {};
    if (typeof roomId !== 'string' || typeof roomPassword !== 'string') {
      res.status(400).json({ error: 'Room ID and Room Password must be provided.' });
      return;
    }
    tournament.roomId = roomId.trim();
    tournament.roomPassword = roomPassword.trim();
    tournament.roomPublishedAt = new Date().toISOString();
    if (status === 'upcoming' || status === 'live') {
      tournament.status = status;
    }

    saveStore(store);
    res.json({ tournament });
  });

  app.post('/api/admin/tournaments/:id/submit-results', requireAuth, requireManagerOrMaster, (req: AuthedRequest, res: Response) => {
    const tournament = store.tournaments.find((t) => t.id === req.params.id);
    if (!tournament) {
      res.status(404).json({ error: 'Tournament not found.' });
      return;
    }

    if (req.session?.role === 'manager_admin' && req.currentManager) {
      if (!req.currentManager.permissions.canSubmitResults) {
        res.status(403).json({ error: 'Your Manager account does not have permission to submit results.' });
        return;
      }
      if (!canManagerAccessTournament(req.currentManager, tournament.id)) {
        res.status(403).json({ error: 'This match is not assigned to your Manager account.' });
        return;
      }
    }

    const { entries } = req.body ?? {};
    if (!Array.isArray(entries) || entries.length === 0) {
      res.status(400).json({ error: 'Provide at least one player result entry.' });
      return;
    }

    const normalized: MatchResultEntry[] = [];
    for (const item of entries) {
      const slot = tournament.slots.find((s) => s.userId === item.userId);
      if (!slot) continue;
      const kills = Math.max(0, Math.round(Number(item.kills) || 0));
      const rank = Math.max(1, Math.round(Number(item.rank) || 1));
      const rankPrize = Math.max(0, Math.round(Number(item.rankPrize) || 0));
      const killPrize = kills * tournament.perKillPrize;
      normalized.push({
        userId: slot.userId,
        ign: slot.ign,
        ffUid: slot.ffUid,
        slotNumber: slot.slotNumber,
        rank,
        kills,
        killPrize,
        rankPrize,
        totalPrize: killPrize + rankPrize,
      });
    }

    if (normalized.length === 0) {
      res.status(400).json({ error: 'No matching joined players found in the submitted results.' });
      return;
    }

    normalized.sort((a, b) => a.rank - b.rank);
    tournament.pendingResults = normalized;
    tournament.pendingSubmittedBy =
      req.session?.role === 'manager_admin' && req.currentManager
        ? req.currentManager.name
        : 'Master Admin';
    tournament.pendingSubmittedAt = new Date().toISOString();
    saveStore(store);

    res.json({ tournament });
  });

  // 15. Master Admin Only Routes (Strictly guarded by requireMasterAdmin)
  app.post('/api/admin/tournaments', requireAuth, requireMasterAdmin, (req: AuthedRequest, res: Response) => {
    const {
      title,
      category,
      format,
      map,
      bannerImageUrl,
      startsAt,
      entryFee,
      perKillPrize,
      prizePool,
      maxSlots,
    } = req.body ?? {};
    if (typeof title !== 'string' || title.trim().length < 3) {
      res.status(400).json({ error: 'Tournament title must be at least 3 characters.' });
      return;
    }

    const validCategories: TournamentCategory[] = ['Battle Royale', 'Clash Squad', 'Lone Wolf'];
    const validFormats: TournamentFormat[] = ['Solo', 'Duo', 'Squad', '1v1', '2v2', '4v4'];
    const validMaps: TournamentMap[] = ['Bermuda', 'Purgatory', 'Kalahari', 'Alpine', 'NeXTerra'];

    if (!validCategories.includes(category) || !validFormats.includes(format) || !validMaps.includes(map)) {
      res.status(400).json({ error: 'Invalid category, format, or map.' });
      return;
    }

    if (bannerImageUrl !== undefined && !isValidBannerImage(bannerImageUrl)) {
      res.status(400).json({ error: 'Banner image must be an https:// URL or valid PNG/JPG/WEBP image.' });
      return;
    }

    const parsedDate = new Date(String(startsAt));
    if (Number.isNaN(parsedDate.getTime())) {
      res.status(400).json({ error: 'Please select a valid match date and time.' });
      return;
    }

    const slotsCount = Math.max(2, Math.min(48, Math.round(Number(maxSlots) || 48)));
    const newTournament: Tournament = {
      id: generateId('trn'),
      title: title.trim(),
      category,
      format,
      map,
      bannerImageUrl: typeof bannerImageUrl === 'string' && bannerImageUrl.trim() ? bannerImageUrl.trim() : undefined,
      startsAt: parsedDate.toISOString(),
      entryFee: Math.max(0, Math.round(Number(entryFee) || 0)),
      perKillPrize: Math.max(0, Math.round(Number(perKillPrize) || 0)),
      prizePool: Math.max(0, Math.round(Number(prizePool) || 0)),
      maxSlots: slotsCount,
      status: 'upcoming',
      roomId: '',
      roomPassword: '',
      slots: [],
      results: [],
      prizesDistributed: false,
      createdAt: new Date().toISOString(),
    };

    store.tournaments.unshift(newTournament);
    saveStore(store);
    res.status(201).json({ tournament: newTournament });
  });

  app.put('/api/admin/tournaments/:id', requireAuth, requireMasterAdmin, (req: AuthedRequest, res: Response) => {
    const tournament = store.tournaments.find((t) => t.id === req.params.id);
    if (!tournament) {
      res.status(404).json({ error: 'Tournament not found.' });
      return;
    }
    const {
      title,
      category,
      format,
      map,
      bannerImageUrl,
      startsAt,
      entryFee,
      perKillPrize,
      prizePool,
      maxSlots,
      status,
    } = req.body ?? {};
    if (typeof title === 'string' && title.trim().length >= 3) tournament.title = title.trim();
    if (category) tournament.category = category;
    if (format) tournament.format = format;
    if (map) tournament.map = map;
    if (bannerImageUrl !== undefined) {
      if (!isValidBannerImage(bannerImageUrl)) {
        res.status(400).json({ error: 'Banner image must be an https:// URL or valid PNG/JPG/WEBP image.' });
        return;
      }
      tournament.bannerImageUrl =
        typeof bannerImageUrl === 'string' && bannerImageUrl.trim() ? bannerImageUrl.trim() : undefined;
    }
    if (startsAt && !Number.isNaN(new Date(String(startsAt)).getTime())) {
      tournament.startsAt = new Date(String(startsAt)).toISOString();
    }
    if (entryFee !== undefined) tournament.entryFee = Math.max(0, Math.round(Number(entryFee) || 0));
    if (perKillPrize !== undefined) tournament.perKillPrize = Math.max(0, Math.round(Number(perKillPrize) || 0));
    if (prizePool !== undefined) tournament.prizePool = Math.max(0, Math.round(Number(prizePool) || 0));
    if (maxSlots !== undefined) {
      tournament.maxSlots = Math.max(tournament.slots.length || 2, Math.min(48, Math.round(Number(maxSlots) || 48)));
    }
    if (status === 'upcoming' || status === 'live' || status === 'completed') {
      tournament.status = status;
    }

    saveStore(store);
    res.json({ tournament });
  });

  app.delete('/api/admin/tournaments/:id', requireAuth, requireMasterAdmin, (req: AuthedRequest, res: Response) => {
    const index = store.tournaments.findIndex((t) => t.id === req.params.id);
    if (index === -1) {
      res.status(404).json({ error: 'Tournament not found.' });
      return;
    }
    store.tournaments.splice(index, 1);
    saveStore(store);
    res.json({ ok: true });
  });

  // One-Click Prize Distribution (Master Admin Only)
  app.post('/api/admin/tournaments/:id/distribute-prizes', requireAuth, requireMasterAdmin, (req: AuthedRequest, res: Response) => {
    const tournament = store.tournaments.find((t) => t.id === req.params.id);
    if (!tournament) {
      res.status(404).json({ error: 'Tournament not found.' });
      return;
    }
    if (tournament.prizesDistributed) {
      res.status(400).json({ error: 'Prizes have already been distributed for this match.' });
      return;
    }

    const incoming = req.body?.entries;
    let finalEntries: MatchResultEntry[] = [];

    if (Array.isArray(incoming) && incoming.length > 0) {
      for (const item of incoming) {
        const slot = tournament.slots.find((s) => s.userId === item.userId);
        if (!slot) continue;
        const kills = Math.max(0, Math.round(Number(item.kills) || 0));
        const rank = Math.max(1, Math.round(Number(item.rank) || 1));
        const rankPrize = Math.max(0, Math.round(Number(item.rankPrize) || 0));
        const killPrize = kills * tournament.perKillPrize;
        finalEntries.push({
          userId: slot.userId,
          ign: slot.ign,
          ffUid: slot.ffUid,
          slotNumber: slot.slotNumber,
          rank,
          kills,
          killPrize,
          rankPrize,
          totalPrize: killPrize + rankPrize,
        });
      }
    } else if (tournament.pendingResults && tournament.pendingResults.length > 0) {
      finalEntries = tournament.pendingResults;
    }

    if (finalEntries.length === 0) {
      res.status(400).json({ error: 'No match results provided or pending approval.' });
      return;
    }

    finalEntries.sort((a, b) => a.rank - b.rank);

    for (const entry of finalEntries) {
      const player = store.players.find((p) => p.id === entry.userId);
      if (!player) continue;
      player.totalKills += entry.kills;
      if (entry.rank === 1) {
        player.matchesWon += 1;
      } else {
        player.matchesLost += 1;
      }
      if (entry.totalPrize > 0) {
        player.walletBalance += entry.totalPrize;
        player.winningBalance += entry.totalPrize;
        player.totalWinnings += entry.totalPrize;
        store.transactions.unshift({
          id: generateId('win'),
          userId: player.id,
          userName: player.fullName,
          userIgn: player.ign,
          userContact: player.contact,
          type: 'winning',
          amount: entry.totalPrize,
          status: 'completed',
          note: `${tournament.title} · Rank #${entry.rank} (${entry.kills} Kills)`,
          createdAt: new Date().toISOString(),
          resolvedAt: new Date().toISOString(),
        });
      }
    }

    tournament.results = finalEntries;
    tournament.pendingResults = undefined;
    tournament.pendingSubmittedBy = undefined;
    tournament.pendingSubmittedAt = undefined;
    tournament.status = 'completed';
    tournament.prizesDistributed = true;

    saveStore(store);
    res.json({ tournament });
  });

  // Master Admin Overview Data (Transactions, Players, Managers, Support Tickets, Settings)
  app.get('/api/admin/overview', requireAuth, requireMasterAdmin, (_req: AuthedRequest, res: Response) => {
    res.json({
      transactions: store.transactions,
      players: store.players.map(sanitizePlayer),
      managers: store.managers.map(sanitizeManager),
      supportTickets: store.supportTickets,
      settings: store.settings,
    });
  });

  // Approve / Reject Deposit or Withdrawal (Master Admin Only)
  app.post('/api/admin/transactions/:id/decision', requireAuth, requireMasterAdmin, (req: AuthedRequest, res: Response) => {
    const txn = store.transactions.find((t) => t.id === req.params.id);
    if (!txn) {
      res.status(404).json({ error: 'Transaction not found.' });
      return;
    }
    if (txn.status !== 'pending') {
      res.status(400).json({ error: 'This transaction has already been processed.' });
      return;
    }

    const { decision, adminNote } = req.body ?? {};
    if (decision !== 'approve' && decision !== 'reject') {
      res.status(400).json({ error: 'Decision must be approve or reject.' });
      return;
    }

    const player = store.players.find((p) => p.id === txn.userId);
    txn.adminNote = typeof adminNote === 'string' ? adminNote.trim() : undefined;
    txn.resolvedAt = new Date().toISOString();

    if (txn.type === 'deposit') {
      if (decision === 'approve') {
        txn.status = 'approved';
        if (player) {
          player.walletBalance += txn.amount;
        }
      } else {
        txn.status = 'rejected';
      }
    } else if (txn.type === 'withdrawal') {
      if (decision === 'approve') {
        txn.status = 'approved';
      } else {
        txn.status = 'rejected';
        if (player) {
          player.walletBalance += txn.amount;
          player.winningBalance += txn.amount;
        }
      }
    }

    saveStore(store);
    res.json({ transaction: txn });
  });

  // Manager Account Management (Master Admin Only)
  app.post('/api/admin/managers', requireAuth, requireMasterAdmin, (req: AuthedRequest, res: Response) => {
    const { name, username, password, permissions, assignedTournamentIds, assignAllMatches } = req.body ?? {};
    if (typeof name !== 'string' || typeof username !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Manager name, username/email, and password are required.' });
      return;
    }
    const cleanUsername = username.trim().toLowerCase();
    if (cleanUsername.length < 3) {
      res.status(400).json({ error: 'Manager username/email must be at least 3 characters.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Manager password must be at least 6 characters.' });
      return;
    }
    if (store.managers.some((m) => m.username.toLowerCase() === cleanUsername)) {
      res.status(409).json({ error: 'A Manager with this username/email already exists.' });
      return;
    }

    const manager: StoredManager = {
      id: generateId('mgr'),
      name: name.trim(),
      username: cleanUsername,
      passwordHash: hashPassword(password),
      status: 'active',
      permissions: {
        canManageRooms: Boolean(permissions?.canManageRooms ?? true),
        canSubmitResults: Boolean(permissions?.canSubmitResults ?? true),
        canReplySupport: Boolean(permissions?.canReplySupport ?? true),
      },
      assignedTournamentIds: Array.isArray(assignedTournamentIds)
        ? assignedTournamentIds.filter((id): id is string => typeof id === 'string')
        : [],
      assignAllMatches: Boolean(assignAllMatches),
      createdAt: new Date().toISOString(),
    };

    store.managers.unshift(manager);
    saveStore(store);
    res.status(201).json({ manager: sanitizeManager(manager) });
  });

  app.put('/api/admin/managers/:id', requireAuth, requireMasterAdmin, (req: AuthedRequest, res: Response) => {
    const manager = store.managers.find((m) => m.id === req.params.id);
    if (!manager) {
      res.status(404).json({ error: 'Manager account not found.' });
      return;
    }
    const { name, status, password, permissions, assignedTournamentIds, assignAllMatches } = req.body ?? {};
    if (typeof name === 'string' && name.trim().length >= 2) manager.name = name.trim();
    if (status === 'active' || status === 'suspended') manager.status = status;
    if (typeof password === 'string' && password.trim().length >= 6) {
      manager.passwordHash = hashPassword(password.trim());
    }
    if (permissions) {
      manager.permissions = {
        canManageRooms: Boolean(permissions.canManageRooms),
        canSubmitResults: Boolean(permissions.canSubmitResults),
        canReplySupport: Boolean(permissions.canReplySupport ?? true),
      };
    }
    if (Array.isArray(assignedTournamentIds)) {
      manager.assignedTournamentIds = assignedTournamentIds.filter((id): id is string => typeof id === 'string');
    }
    if (typeof assignAllMatches === 'boolean') {
      manager.assignAllMatches = assignAllMatches;
    }

    saveStore(store);
    res.json({ manager: sanitizeManager(manager) });
  });

  app.delete('/api/admin/managers/:id', requireAuth, requireMasterAdmin, (req: AuthedRequest, res: Response) => {
    const index = store.managers.findIndex((m) => m.id === req.params.id);
    if (index === -1) {
      res.status(404).json({ error: 'Manager account not found.' });
      return;
    }
    const [removed] = store.managers.splice(index, 1);
    for (const [token, sess] of sessions.entries()) {
      if (sess.role === 'manager_admin' && sess.subjectId === removed.id) {
        sessions.delete(token);
      }
    }
    saveSessions(sessions);
    saveStore(store);
    res.json({ ok: true });
  });

  // Player Ban / Unban (Master Admin Only)
  app.post('/api/admin/players/:id/ban', requireAuth, requireMasterAdmin, (req: AuthedRequest, res: Response) => {
    const player = store.players.find((p) => p.id === req.params.id);
    if (!player) {
      res.status(404).json({ error: 'Player not found.' });
      return;
    }
    player.isBanned = Boolean(req.body?.isBanned);
    if (player.isBanned) {
      for (const [token, sess] of sessions.entries()) {
        if (sess.role === 'player' && sess.subjectId === player.id) {
          sessions.delete(token);
        }
      }
      saveSessions(sessions);
    }
    saveStore(store);
    res.json({ player: sanitizePlayer(player) });
  });

  // App Settings & Master Admin Password Reset (Master Admin Only)
  app.put('/api/admin/settings', requireAuth, requireMasterAdmin, (req: AuthedRequest, res: Response) => {
    const {
      upiId,
      upiMerchantName,
      customQrDataUrl,
      bannerTextHindi,
      bannerTextEnglish,
      telegramUrl,
      supportLabel,
    } = req.body ?? {};

    if (typeof upiId === 'string' && upiId.trim().length >= 3) {
      store.settings.upiId = upiId.trim();
    }
    if (typeof upiMerchantName === 'string' && upiMerchantName.trim().length >= 2) {
      store.settings.upiMerchantName = upiMerchantName.trim();
    }
    if (customQrDataUrl === '') {
      store.settings.customQrDataUrl = '';
    } else if (customQrDataUrl !== undefined) {
      if (!isValidImageDataUrl(customQrDataUrl)) {
        res.status(400).json({ error: 'Custom QR must be a valid PNG, JPG, or WEBP image.' });
        return;
      }
      store.settings.customQrDataUrl = customQrDataUrl;
    }
    if (typeof bannerTextHindi === 'string') {
      store.settings.bannerTextHindi = bannerTextHindi.trim();
    }
    if (typeof bannerTextEnglish === 'string') {
      store.settings.bannerTextEnglish = bannerTextEnglish.trim();
    }
    if (typeof telegramUrl === 'string' && telegramUrl.trim()) {
      if (!isValidHttpUrl(telegramUrl.trim())) {
        res.status(400).json({ error: 'Telegram Support URL must start with https:// or http://' });
        return;
      }
      store.settings.telegramUrl = telegramUrl.trim();
    }
    if (typeof supportLabel === 'string' && supportLabel.trim()) {
      store.settings.supportLabel = supportLabel.trim();
    }

    saveStore(store);
    res.json({ settings: store.settings });
  });

  app.post('/api/admin/master/reset-password', requireAuth, requireMasterAdmin, (req: AuthedRequest, res: Response) => {
    if (!store.masterAdmin) {
      res.status(400).json({ error: 'Master Admin not configured.' });
      return;
    }
    const { currentPassword, newPassword, newEmail } = req.body ?? {};
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
      res.status(400).json({ error: 'Current password and new password are required.' });
      return;
    }
    if (!verifyPassword(currentPassword, store.masterAdmin.passwordHash)) {
      res.status(401).json({ error: 'Current Master Admin password is incorrect.' });
      return;
    }
    if (newPassword.length < 6 || newPassword.length > 100) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }

    if (typeof newEmail === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail.trim())) {
      store.masterAdmin.email = newEmail.trim().toLowerCase();
    }
    store.masterAdmin.passwordHash = hashPassword(newPassword);
    store.masterAdmin.updatedAt = new Date().toISOString();
    saveStore(store);

    res.json({
      message: 'Master Admin password updated securely.',
      email: store.masterAdmin.email,
    });
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, masterAdminClaimed: store.masterAdmin !== null });
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Vite Dev Middleware or Static Production Build
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sports Tournament server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
