import type {
  AppSettings,
  AuthSession,
  BootstrapStatus,
  LeaderboardEntry,
  ManagerAdminAccount,
  ManagerPermissions,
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
  TournamentStatus,
  UserRole,
  WalletTransaction,
} from '../types';
import {
  BATTLE_ROYALE_BANNER,
  CLASH_SQUAD_BANNER,
  HERO_BANNER_IMAGE,
  MAP_IMAGES,
} from '../utils/format';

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

interface LocalDb {
  masterAdmin: StoredMasterAdmin | null;
  managers: StoredManager[];
  players: StoredPlayer[];
  tournaments: Tournament[];
  transactions: WalletTransaction[];
  supportTickets: SupportTicket[];
  settings: AppSettings;
}

interface MemorySession {
  token: string;
  role: UserRole;
  subjectId: string;
  expiresAt: number;
}

const DB_STORAGE_KEY = 'sports_tournament_local_db_v1';
const memorySessions = new Map<string, MemorySession>();

function randomHex(bytes = 12): string {
  const arr = new Uint8Array(bytes);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < bytes; i += 1) {
      arr[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function hashSecret(secret: string, existingSalt?: string): Promise<string> {
  const salt = existingSalt || randomHex(12);
  const input = `${salt}:${secret}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    return `${salt}:${hex}`;
  }
  // Fallback deterministic digest if crypto.subtle is unavailable
  let acc = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    acc ^= input.charCodeAt(i);
    acc = Math.imul(acc, 16777619);
  }
  return `${salt}:${(acc >>> 0).toString(16)}`;
}

async function verifySecret(secret: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return false;
  const computed = await hashSecret(secret, parts[0]);
  return computed === storedHash;
}

function createSeedDb(): LocalDb {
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
      passwordHash: 'seed:locked',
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
      passwordHash: 'seed:locked',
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
      passwordHash: 'seed:locked',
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
      passwordHash: 'seed:locked',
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
      passwordHash: 'seed:locked',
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
      bannerImageUrl: BATTLE_ROYALE_BANNER,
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
      bannerImageUrl: MAP_IMAGES.Purgatory,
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
      bannerImageUrl: MAP_IMAGES.Kalahari,
      startsAt: new Date(now + 150 * min).toISOString(),
      entryFee: 25,
      perKillPrize: 12,
      prizePool: 1000,
      maxSlots: 48,
      status: 'upcoming',
      roomId: '',
      roomPassword: '',
      slots: [],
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
      bannerImageUrl: CLASH_SQUAD_BANNER,
      startsAt: new Date(now + 45 * min).toISOString(),
      entryFee: 100,
      perKillPrize: 0,
      prizePool: 700,
      maxSlots: 8,
      status: 'upcoming',
      roomId: '',
      roomPassword: '',
      slots: [],
      results: [],
      prizesDistributed: false,
      createdAt: new Date(now - 3 * hour).toISOString(),
    },
    {
      id: 'trn_lw_1v1_iron',
      title: 'Lone Wolf 1v1 Headshot Duel',
      category: 'Lone Wolf',
      format: '1v1',
      map: 'Alpine',
      bannerImageUrl: HERO_BANNER_IMAGE,
      startsAt: new Date(now + 25 * min).toISOString(),
      entryFee: 50,
      perKillPrize: 0,
      prizePool: 90,
      maxSlots: 2,
      status: 'upcoming',
      roomId: '',
      roomPassword: '',
      slots: [],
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
      bannerImageUrl: MAP_IMAGES.Bermuda,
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
      ],
      prizesDistributed: true,
      createdAt: new Date(now - 8 * hour).toISOString(),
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

function readDb(): LocalDb {
  try {
    const raw = window.localStorage.getItem(DB_STORAGE_KEY);
    if (!raw) {
      const seed = createSeedDb();
      writeDb(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as LocalDb;
    if (!Array.isArray(parsed.supportTickets)) parsed.supportTickets = [];
    return parsed;
  } catch {
    return createSeedDb();
  }
}

function writeDb(db: LocalDb): void {
  try {
    window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors
  }
}

function createSession(role: UserRole, subjectId: string): string {
  const token = `loc_${randomHex(16)}`;
  memorySessions.set(token, {
    token,
    role,
    subjectId,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
  });
  return token;
}

function requireSession(token: string | null, db: LocalDb): {
  session: MemorySession;
  player?: StoredPlayer;
  manager?: StoredManager;
} {
  if (!token) throw new Error('Authentication required.');
  const sess = memorySessions.get(token);
  if (!sess || sess.expiresAt <= Date.now()) {
    throw new Error('Session expired. Please sign in again.');
  }
  if (sess.role === 'player') {
    const player = db.players.find((p) => p.id === sess.subjectId);
    if (!player) throw new Error('Player account not found.');
    if (player.isBanned) throw new Error('Account suspended for fair-play violation.');
    return { session: sess, player };
  }
  if (sess.role === 'manager_admin') {
    const manager = db.managers.find((m) => m.id === sess.subjectId);
    if (!manager) throw new Error('Manager account not found.');
    if (manager.status !== 'active') throw new Error('Manager account is suspended.');
    return { session: sess, manager };
  }
  return { session: sess };
}

function cleanPlayer(p: StoredPlayer): PlayerAccount {
  const { passwordHash: _ignored, ...rest } = p;
  return rest;
}

function cleanManager(m: StoredManager): ManagerAdminAccount {
  const { passwordHash: _ignored, ...rest } = m;
  return rest;
}

function sanitizeTournament(t: Tournament, sess?: MemorySession): Tournament {
  if (sess && (sess.role === 'master_admin' || sess.role === 'manager_admin')) return t;
  const playerId = sess?.role === 'player' ? sess.subjectId : null;
  const isJoined = playerId ? t.slots.some((s) => s.userId === playerId) : false;
  const minsLeft = (new Date(t.startsAt).getTime() - Date.now()) / 60000;
  const canSeeRoom = isJoined && Boolean(t.roomId) && (t.status === 'live' || minsLeft <= 15);
  return {
    ...t,
    roomId: canSeeRoom ? t.roomId : '',
    roomPassword: canSeeRoom ? t.roomPassword : '',
    pendingResults: undefined,
    pendingSubmittedBy: undefined,
    pendingSubmittedAt: undefined,
  };
}

export const localFallback = {
  async getBootstrapStatus(): Promise<BootstrapStatus> {
    const db = readDb();
    return {
      masterAdminClaimed: db.masterAdmin !== null,
      settings: db.settings,
    };
  },

  async setupMasterAdmin(body: { email: string; password: string }): Promise<AuthSession> {
    const db = readDb();
    if (db.masterAdmin !== null) {
      throw new Error('Master Admin has already been configured. Setup is locked.');
    }
    const cleanEmail = body.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Please enter a valid Master Admin email address.');
    }
    if (body.password.length < 6) {
      throw new Error('Master Password / PIN must be at least 6 characters.');
    }
    db.masterAdmin = {
      email: cleanEmail,
      passwordHash: await hashSecret(body.password),
      updatedAt: new Date().toISOString(),
    };
    writeDb(db);
    return {
      token: createSession('master_admin', 'master'),
      role: 'master_admin',
      masterAdmin: { email: db.masterAdmin.email },
    };
  },

  async loginMasterAdmin(body: { email: string; password: string }): Promise<AuthSession> {
    const db = readDb();
    if (!db.masterAdmin) {
      throw new Error('Master Admin is not set up yet. Complete first-time setup.');
    }
    const ok =
      body.email.trim().toLowerCase() === db.masterAdmin.email.toLowerCase() &&
      (await verifySecret(body.password, db.masterAdmin.passwordHash));
    if (!ok) throw new Error('Invalid Master Admin credentials.');
    return {
      token: createSession('master_admin', 'master'),
      role: 'master_admin',
      masterAdmin: { email: db.masterAdmin.email },
    };
  },

  async loginManagerAdmin(body: { username: string; password: string }): Promise<AuthSession> {
    const db = readDb();
    const mgr = db.managers.find((m) => m.username.toLowerCase() === body.username.trim().toLowerCase());
    if (!mgr || !(await verifySecret(body.password, mgr.passwordHash))) {
      throw new Error('Invalid Manager Admin credentials.');
    }
    if (mgr.status !== 'active') throw new Error('Your Manager account is suspended.');
    return {
      token: createSession('manager_admin', mgr.id),
      role: 'manager_admin',
      managerAdmin: cleanManager(mgr),
    };
  },

  async registerPlayer(body: {
    fullName: string;
    ffUid: string;
    ign: string;
    contact: string;
    password: string;
    referralCode?: string;
  }): Promise<AuthSession> {
    const db = readDb();
    const cleanContact = body.contact.trim().toLowerCase();
    const cleanUid = body.ffUid.trim();
    if (db.players.some((p) => p.contact.toLowerCase() === cleanContact)) {
      throw new Error('An account with this Email or Mobile Number already exists.');
    }
    if (db.players.some((p) => p.ffUid === cleanUid)) {
      throw new Error('This Free Fire UID is already registered.');
    }
    let referrer: StoredPlayer | undefined;
    if (body.referralCode?.trim()) {
      const code = body.referralCode.trim().toUpperCase();
      referrer = db.players.find((p) => p.referralCode.toUpperCase() === code && !p.isBanned);
      if (!referrer) throw new Error('Invalid referral code.');
    }
    const base = body.ign.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 5) || 'PLAYER';
    const generatedCode = `ST${base}${Math.floor(10 + Math.random() * 89)}`;
    const welcome = referrer ? db.settings.referralBonusNewUser : 0;
    const player: StoredPlayer = {
      id: `plr_${randomHex(6)}`,
      fullName: body.fullName.trim(),
      ffUid: cleanUid,
      ign: body.ign.trim(),
      contact: cleanContact,
      passwordHash: await hashSecret(body.password),
      walletBalance: welcome,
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
    db.players.push(player);
    if (referrer) {
      referrer.walletBalance += db.settings.referralBonusReferrer;
      referrer.referralCount += 1;
      referrer.referralEarnings += db.settings.referralBonusReferrer;
    }
    writeDb(db);
    return {
      token: createSession('player', player.id),
      role: 'player',
      user: cleanPlayer(player),
    };
  },

  async loginPlayer(body: { contact: string; password: string }): Promise<AuthSession> {
    const db = readDb();
    const player = db.players.find((p) => p.contact.toLowerCase() === body.contact.trim().toLowerCase());
    if (!player || !(await verifySecret(body.password, player.passwordHash))) {
      throw new Error('Invalid Email/Mobile or password.');
    }
    if (player.isBanned) throw new Error('Your account has been banned for fair-play violation.');
    return {
      token: createSession('player', player.id),
      role: 'player',
      user: cleanPlayer(player),
    };
  },

  async forgotPassword(body: { contact: string; ffUid: string; newPassword: string }): Promise<{ message: string }> {
    const db = readDb();
    const player = db.players.find(
      (p) => p.contact.toLowerCase() === body.contact.trim().toLowerCase() && p.ffUid === body.ffUid.trim()
    );
    if (!player) throw new Error('No player found matching both Email/Mobile and Free Fire UID.');
    player.passwordHash = await hashSecret(body.newPassword);
    writeDb(db);
    return { message: 'Password updated successfully. You can now log in.' };
  },

  async logout(token: string | null): Promise<{ ok: boolean }> {
    if (token) memorySessions.delete(token);
    return { ok: true };
  },

  async getMe(token: string | null): Promise<Omit<AuthSession, 'token'>> {
    const db = readDb();
    const { session, player, manager } = requireSession(token, db);
    if (session.role === 'player' && player) return { role: 'player', user: cleanPlayer(player) };
    if (session.role === 'manager_admin' && manager) return { role: 'manager_admin', managerAdmin: cleanManager(manager) };
    if (session.role === 'master_admin' && db.masterAdmin) {
      return { role: 'master_admin', masterAdmin: { email: db.masterAdmin.email } };
    }
    throw new Error('Session invalid.');
  },

  async updateProfile(token: string | null, body: { fullName?: string; ign?: string; ffUid?: string }): Promise<{ user: PlayerAccount }> {
    const db = readDb();
    const { player } = requireSession(token, db);
    if (!player) throw new Error('Player access only.');
    if (body.fullName) player.fullName = body.fullName.trim();
    if (body.ign) player.ign = body.ign.trim();
    if (body.ffUid) {
      const uid = body.ffUid.trim();
      if (db.players.some((p) => p.id !== player.id && p.ffUid === uid)) {
        throw new Error('This Free Fire UID is already linked to another player.');
      }
      player.ffUid = uid;
    }
    writeDb(db);
    return { user: cleanPlayer(player) };
  },

  async getNotifications(token: string | null): Promise<{ notifications: NotificationItem[] }> {
    const db = readDb();
    const { player } = requireSession(token, db);
    if (!player) return { notifications: [] };
    const notifications: NotificationItem[] = [];
    for (const t of db.tournaments) {
      const joined = t.slots.find((s) => s.userId === player.id);
      if (!joined || t.status === 'completed') continue;
      const minsLeft = (new Date(t.startsAt).getTime() - Date.now()) / 60000;
      if (t.roomId && (t.status === 'live' || minsLeft <= 15)) {
        notifications.push({
          id: `notif_room_${t.id}`,
          title: `Room ID Ready · ${t.title}`,
          detail: `Slot #${joined.slotNumber} unlocked inside My Matches.`,
          tone: 'info',
          createdAt: t.roomPublishedAt || t.startsAt,
        });
      }
    }
    return { notifications };
  },

  async getTournaments(token: string | null): Promise<{ tournaments: Tournament[]; settings: AppSettings }> {
    const db = readDb();
    const sess = token ? memorySessions.get(token) : undefined;
    let list = db.tournaments;
    if (sess?.role === 'manager_admin') {
      const mgr = db.managers.find((m) => m.id === sess.subjectId);
      list = mgr ? list.filter((t) => mgr.assignAllMatches || mgr.assignedTournamentIds.includes(t.id)) : [];
    }
    return {
      tournaments: list.map((t) => sanitizeTournament(t, sess)),
      settings: db.settings,
    };
  },

  async getLeaderboard(): Promise<{ leaderboard: LeaderboardEntry[] }> {
    const db = readDb();
    const leaderboard = db.players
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
    return { leaderboard };
  },

  async joinTournament(token: string | null, tournamentId: string, body: { slotNumber: number; ign: string }): Promise<{ user: PlayerAccount; tournament: Tournament }> {
    const db = readDb();
    const { session, player } = requireSession(token, db);
    if (!player) throw new Error('Only player accounts can join matches.');
    const t = db.tournaments.find((x) => x.id === tournamentId);
    if (!t) throw new Error('Tournament not found.');
    if (t.slots.some((s) => s.userId === player.id)) throw new Error('You have already joined this tournament.');
    if (t.slots.some((s) => s.slotNumber === body.slotNumber)) throw new Error(`Slot #${body.slotNumber} is already taken.`);
    if (player.walletBalance < t.entryFee) throw new Error('Insufficient wallet balance.');

    player.walletBalance -= t.entryFee;
    player.matchesPlayed += 1;
    t.slots.push({
      slotNumber: body.slotNumber,
      userId: player.id,
      ign: body.ign.trim() || player.ign,
      ffUid: player.ffUid,
      joinedAt: new Date().toISOString(),
    });
    db.transactions.unshift({
      id: `txn_${randomHex(5)}`,
      userId: player.id,
      userName: player.fullName,
      userIgn: body.ign.trim() || player.ign,
      userContact: player.contact,
      type: 'entry_fee',
      amount: t.entryFee,
      status: 'completed',
      note: `Entry fee for ${t.title} (Slot #${body.slotNumber})`,
      createdAt: new Date().toISOString(),
      resolvedAt: new Date().toISOString(),
    });
    writeDb(db);
    return { user: cleanPlayer(player), tournament: sanitizeTournament(t, session) };
  },

  async getMyTransactions(token: string | null): Promise<{ transactions: WalletTransaction[] }> {
    const db = readDb();
    const { player } = requireSession(token, db);
    if (!player) return { transactions: [] };
    return { transactions: db.transactions.filter((t) => t.userId === player.id) };
  },

  async submitDeposit(token: string | null, body: { amount: number; utr: string; screenshotDataUrl: string }): Promise<{ transaction: WalletTransaction }> {
    const db = readDb();
    const { player } = requireSession(token, db);
    if (!player) throw new Error('Player access only.');
    const txn: WalletTransaction = {
      id: `dep_${randomHex(5)}`,
      userId: player.id,
      userName: player.fullName,
      userIgn: player.ign,
      userContact: player.contact,
      type: 'deposit',
      amount: Math.round(body.amount),
      status: 'pending',
      utr: body.utr.trim(),
      screenshotDataUrl: body.screenshotDataUrl,
      note: `Manual UPI Deposit · UTR ${body.utr.trim()}`,
      createdAt: new Date().toISOString(),
    };
    db.transactions.unshift(txn);
    writeDb(db);
    return { transaction: txn };
  },

  async submitWithdrawal(token: string | null, body: { amount: number; payoutDestination: string; paymentMethod: string }): Promise<{ transaction: WalletTransaction; user: PlayerAccount }> {
    const db = readDb();
    const { player } = requireSession(token, db);
    if (!player) throw new Error('Player access only.');
    const amt = Math.round(body.amount);
    if (player.walletBalance < amt) throw new Error('Insufficient balance.');
    player.walletBalance -= amt;
    player.winningBalance = Math.max(0, player.winningBalance - amt);
    const txn: WalletTransaction = {
      id: `wdl_${randomHex(5)}`,
      userId: player.id,
      userName: player.fullName,
      userIgn: player.ign,
      userContact: player.contact,
      type: 'withdrawal',
      amount: amt,
      status: 'pending',
      paymentMethod: body.paymentMethod,
      payoutDestination: body.payoutDestination.trim(),
      note: `Withdrawal via ${body.paymentMethod} (${body.payoutDestination.trim()})`,
      createdAt: new Date().toISOString(),
    };
    db.transactions.unshift(txn);
    writeDb(db);
    return { transaction: txn, user: cleanPlayer(player) };
  },

  async getSupportTickets(token: string | null): Promise<{ tickets: SupportTicket[] }> {
    const db = readDb();
    const { session, player, manager } = requireSession(token, db);
    if (session.role === 'player' && player) {
      return { tickets: db.supportTickets.filter((t) => t.userId === player.id) };
    }
    if (session.role === 'manager_admin' && manager && !manager.permissions.canReplySupport) {
      throw new Error('Support desk access disabled.');
    }
    return { tickets: db.supportTickets };
  },

  async createSupportTicket(token: string | null, body: { category: SupportCategory; subject: string; message: string; attachmentDataUrl?: string }): Promise<{ ticket: SupportTicket }> {
    const db = readDb();
    const { player } = requireSession(token, db);
    if (!player) throw new Error('Only players can open support tickets.');
    const nowIso = new Date().toISOString();
    const ticket: SupportTicket = {
      id: `sup_${randomHex(5)}`,
      userId: player.id,
      userIgn: player.ign,
      userUid: player.ffUid,
      userContact: player.contact,
      category: body.category,
      subject: body.subject.trim(),
      status: 'open',
      messages: [
        {
          id: `msg_${randomHex(4)}`,
          senderRole: 'player',
          senderName: player.ign,
          text: body.message.trim(),
          attachmentDataUrl: body.attachmentDataUrl,
          createdAt: nowIso,
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.supportTickets.unshift(ticket);
    writeDb(db);
    return { ticket };
  },

  async sendSupportMessage(token: string | null, ticketId: string, body: { text: string; attachmentDataUrl?: string }): Promise<{ ticket: SupportTicket }> {
    const db = readDb();
    const { session, player, manager } = requireSession(token, db);
    const ticket = db.supportTickets.find((t) => t.id === ticketId);
    if (!ticket) throw new Error('Ticket not found.');
    const msg: SupportMessage = {
      id: `msg_${randomHex(4)}`,
      senderRole: session.role,
      senderName:
        session.role === 'player'
          ? player?.ign || 'Player'
          : session.role === 'manager_admin'
            ? `${manager?.name || 'Manager'} (Manager Support)`
            : 'Support Specialist (Master Admin)',
      text: body.text.trim(),
      attachmentDataUrl: body.attachmentDataUrl,
      createdAt: new Date().toISOString(),
    };
    ticket.messages.push(msg);
    ticket.updatedAt = msg.createdAt;
    if (session.role !== 'player') ticket.status = 'in_progress';
    writeDb(db);
    return { ticket };
  },

  async updateSupportStatus(token: string | null, ticketId: string, status: SupportTicketStatus): Promise<{ ticket: SupportTicket }> {
    const db = readDb();
    requireSession(token, db);
    const ticket = db.supportTickets.find((t) => t.id === ticketId);
    if (!ticket) throw new Error('Ticket not found.');
    ticket.status = status;
    ticket.updatedAt = new Date().toISOString();
    writeDb(db);
    return { ticket };
  },

  async updateRoomDetails(token: string | null, tournamentId: string, body: { roomId: string; roomPassword: string; status?: 'upcoming' | 'live' }): Promise<{ tournament: Tournament }> {
    const db = readDb();
    const { session } = requireSession(token, db);
    if (session.role === 'player') throw new Error('Admin privileges required.');
    const t = db.tournaments.find((x) => x.id === tournamentId);
    if (!t) throw new Error('Tournament not found.');
    t.roomId = body.roomId.trim();
    t.roomPassword = body.roomPassword.trim();
    t.roomPublishedAt = new Date().toISOString();
    if (body.status) t.status = body.status;
    writeDb(db);
    return { tournament: t };
  },

  async submitMatchResultsForApproval(token: string | null, tournamentId: string, entries: Array<{ userId: string; rank: number; kills: number; rankPrize: number }>): Promise<{ tournament: Tournament }> {
    const db = readDb();
    const { session, manager } = requireSession(token, db);
    if (session.role === 'player') throw new Error('Admin privileges required.');
    const t = db.tournaments.find((x) => x.id === tournamentId);
    if (!t) throw new Error('Tournament not found.');
    t.pendingResults = entries
      .map((e): MatchResultEntry | null => {
        const slot = t.slots.find((s) => s.userId === e.userId);
        if (!slot) return null;
        const killPrize = e.kills * t.perKillPrize;
        return {
          userId: slot.userId,
          ign: slot.ign,
          ffUid: slot.ffUid,
          slotNumber: slot.slotNumber,
          rank: e.rank,
          kills: e.kills,
          killPrize,
          rankPrize: e.rankPrize,
          totalPrize: killPrize + e.rankPrize,
        };
      })
      .filter((x): x is MatchResultEntry => x !== null);
    t.pendingSubmittedBy = manager ? manager.name : 'Master Admin';
    t.pendingSubmittedAt = new Date().toISOString();
    writeDb(db);
    return { tournament: t };
  },

  async createTournament(token: string | null, body: {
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
    const db = readDb();
    const { session } = requireSession(token, db);
    if (session.role !== 'master_admin') throw new Error('Restricted to Master Admin only.');
    const t: Tournament = {
      id: `trn_${randomHex(5)}`,
      title: body.title.trim(),
      category: body.category,
      format: body.format,
      map: body.map,
      bannerImageUrl: body.bannerImageUrl,
      startsAt: body.startsAt,
      entryFee: body.entryFee,
      perKillPrize: body.perKillPrize,
      prizePool: body.prizePool,
      maxSlots: body.maxSlots,
      status: 'upcoming',
      roomId: '',
      roomPassword: '',
      slots: [],
      results: [],
      prizesDistributed: false,
      createdAt: new Date().toISOString(),
    };
    db.tournaments.unshift(t);
    writeDb(db);
    return { tournament: t };
  },

  async updateTournament(token: string | null, id: string, body: Partial<Tournament>): Promise<{ tournament: Tournament }> {
    const db = readDb();
    const { session } = requireSession(token, db);
    if (session.role !== 'master_admin') throw new Error('Restricted to Master Admin only.');
    const t = db.tournaments.find((x) => x.id === id);
    if (!t) throw new Error('Tournament not found.');
    Object.assign(t, body);
    writeDb(db);
    return { tournament: t };
  },

  async deleteTournament(token: string | null, id: string): Promise<{ ok: boolean }> {
    const db = readDb();
    const { session } = requireSession(token, db);
    if (session.role !== 'master_admin') throw new Error('Restricted to Master Admin only.');
    db.tournaments = db.tournaments.filter((x) => x.id !== id);
    writeDb(db);
    return { ok: true };
  },

  async distributePrizes(token: string | null, tournamentId: string, entries?: Array<{ userId: string; rank: number; kills: number; rankPrize: number }>): Promise<{ tournament: Tournament }> {
    const db = readDb();
    const { session } = requireSession(token, db);
    if (session.role !== 'master_admin') throw new Error('Restricted to Master Admin only.');
    const t = db.tournaments.find((x) => x.id === tournamentId);
    if (!t) throw new Error('Tournament not found.');
    const finalEntries: MatchResultEntry[] = entries
      ? entries
          .map((e): MatchResultEntry | null => {
            const slot = t.slots.find((s) => s.userId === e.userId);
            if (!slot) return null;
            const killPrize = e.kills * t.perKillPrize;
            return {
              userId: slot.userId,
              ign: slot.ign,
              ffUid: slot.ffUid,
              slotNumber: slot.slotNumber,
              rank: e.rank,
              kills: e.kills,
              killPrize,
              rankPrize: e.rankPrize,
              totalPrize: killPrize + e.rankPrize,
            };
          })
          .filter((x): x is MatchResultEntry => x !== null)
      : t.pendingResults || [];
    for (const entry of finalEntries) {
      const p = db.players.find((x) => x.id === entry.userId);
      if (!p) continue;
      p.totalKills += entry.kills;
      if (entry.rank === 1) p.matchesWon += 1;
      else p.matchesLost += 1;
      p.walletBalance += entry.totalPrize;
      p.winningBalance += entry.totalPrize;
      p.totalWinnings += entry.totalPrize;
    }
    t.results = finalEntries;
    t.pendingResults = undefined;
    t.status = 'completed' as TournamentStatus;
    t.prizesDistributed = true;
    writeDb(db);
    return { tournament: t };
  },

  async getMasterOverview(token: string | null): Promise<{
    transactions: WalletTransaction[];
    players: PlayerAccount[];
    managers: ManagerAdminAccount[];
    supportTickets: SupportTicket[];
    settings: AppSettings;
  }> {
    const db = readDb();
    const { session } = requireSession(token, db);
    if (session.role !== 'master_admin') throw new Error('Restricted to Master Admin only.');
    return {
      transactions: db.transactions,
      players: db.players.map(cleanPlayer),
      managers: db.managers.map(cleanManager),
      supportTickets: db.supportTickets,
      settings: db.settings,
    };
  },

  async decideTransaction(token: string | null, id: string, decision: 'approve' | 'reject'): Promise<{ transaction: WalletTransaction }> {
    const db = readDb();
    const { session } = requireSession(token, db);
    if (session.role !== 'master_admin') throw new Error('Restricted to Master Admin only.');
    const txn = db.transactions.find((t) => t.id === id);
    if (!txn) throw new Error('Transaction not found.');
    const player = db.players.find((p) => p.id === txn.userId);
    txn.status = decision === 'approve' ? 'approved' : 'rejected';
    txn.resolvedAt = new Date().toISOString();
    if (txn.type === 'deposit' && decision === 'approve' && player) {
      player.walletBalance += txn.amount;
    } else if (txn.type === 'withdrawal' && decision === 'reject' && player) {
      player.walletBalance += txn.amount;
      player.winningBalance += txn.amount;
    }
    writeDb(db);
    return { transaction: txn };
  },

  async createManager(token: string | null, body: {
    name: string;
    username: string;
    password: string;
    permissions: ManagerPermissions;
    assignedTournamentIds: string[];
    assignAllMatches: boolean;
  }): Promise<{ manager: ManagerAdminAccount }> {
    const db = readDb();
    const { session } = requireSession(token, db);
    if (session.role !== 'master_admin') throw new Error('Restricted to Master Admin only.');
    const mgr: StoredManager = {
      id: `mgr_${randomHex(5)}`,
      name: body.name.trim(),
      username: body.username.trim().toLowerCase(),
      passwordHash: await hashSecret(body.password),
      status: 'active',
      permissions: body.permissions,
      assignedTournamentIds: body.assignedTournamentIds,
      assignAllMatches: body.assignAllMatches,
      createdAt: new Date().toISOString(),
    };
    db.managers.unshift(mgr);
    writeDb(db);
    return { manager: cleanManager(mgr) };
  },

  async updateManager(token: string | null, id: string, body: Partial<{
    name: string;
    status: 'active' | 'suspended';
    password: string;
    permissions: ManagerPermissions;
    assignedTournamentIds: string[];
    assignAllMatches: boolean;
  }>): Promise<{ manager: ManagerAdminAccount }> {
    const db = readDb();
    const { session } = requireSession(token, db);
    if (session.role !== 'master_admin') throw new Error('Restricted to Master Admin only.');
    const mgr = db.managers.find((m) => m.id === id);
    if (!mgr) throw new Error('Manager not found.');
    if (body.name) mgr.name = body.name;
    if (body.status) mgr.status = body.status;
    if (body.password) mgr.passwordHash = await hashSecret(body.password);
    if (body.permissions) mgr.permissions = body.permissions;
    if (body.assignedTournamentIds) mgr.assignedTournamentIds = body.assignedTournamentIds;
    if (typeof body.assignAllMatches === 'boolean') mgr.assignAllMatches = body.assignAllMatches;
    writeDb(db);
    return { manager: cleanManager(mgr) };
  },

  async deleteManager(token: string | null, id: string): Promise<{ ok: boolean }> {
    const db = readDb();
    const { session } = requireSession(token, db);
    if (session.role !== 'master_admin') throw new Error('Restricted to Master Admin only.');
    db.managers = db.managers.filter((m) => m.id !== id);
    writeDb(db);
    return { ok: true };
  },

  async toggleBanPlayer(token: string | null, id: string, isBanned: boolean): Promise<{ player: PlayerAccount }> {
    const db = readDb();
    const { session } = requireSession(token, db);
    if (session.role !== 'master_admin') throw new Error('Restricted to Master Admin only.');
    const p = db.players.find((x) => x.id === id);
    if (!p) throw new Error('Player not found.');
    p.isBanned = isBanned;
    writeDb(db);
    return { player: cleanPlayer(p) };
  },

  async updateSettings(token: string | null, body: Partial<AppSettings>): Promise<{ settings: AppSettings }> {
    const db = readDb();
    const { session } = requireSession(token, db);
    if (session.role !== 'master_admin') throw new Error('Restricted to Master Admin only.');
    db.settings = { ...db.settings, ...body };
    writeDb(db);
    return { settings: db.settings };
  },

  async resetMasterPassword(token: string | null, body: { currentPassword: string; newPassword: string; newEmail?: string }): Promise<{ message: string; email: string }> {
    const db = readDb();
    const { session } = requireSession(token, db);
    if (session.role !== 'master_admin' || !db.masterAdmin) throw new Error('Restricted to Master Admin only.');
    if (!(await verifySecret(body.currentPassword, db.masterAdmin.passwordHash))) {
      throw new Error('Current Master Admin password is incorrect.');
    }
    if (body.newEmail) db.masterAdmin.email = body.newEmail.trim().toLowerCase();
    db.masterAdmin.passwordHash = await hashSecret(body.newPassword);
    db.masterAdmin.updatedAt = new Date().toISOString();
    writeDb(db);
    return { message: 'Master Admin password updated securely.', email: db.masterAdmin.email };
  },
};
