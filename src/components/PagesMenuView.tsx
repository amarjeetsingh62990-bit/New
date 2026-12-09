import React, { useMemo, useState } from 'react';
import {
  User,
  Trophy,
  Share2,
  ShieldAlert,
  FileText,
  Lock,
  ChevronRight,
  Copy,
  Headphones,
} from 'lucide-react';
import { api } from '../services/api';
import type { AppSettings, LeaderboardEntry, PlayerAccount, Tournament } from '../types';
import { formatCurrency, formatMatchDateTime } from '../utils/format';
import { useToast } from './ToastProvider';

export type SubPageKey = 'menu' | 'profile' | 'results' | 'refer' | 'rules' | 'privacy' | 'terms';

interface PagesMenuViewProps {
  player: PlayerAccount;
  settings: AppSettings;
  tournaments: Tournament[];
  leaderboard: LeaderboardEntry[];
  initialPage?: SubPageKey;
  onPlayerUpdated: (player: PlayerAccount) => void;
}

export function PagesMenuView({
  player,
  settings,
  tournaments,
  leaderboard,
  initialPage = 'menu',
  onPlayerUpdated,
}: PagesMenuViewProps) {
  const { showToast } = useToast();
  const [subPage, setSubPage] = useState<SubPageKey>(initialPage);
  const [resultsTab, setResultsTab] = useState<'completed' | 'leaderboard'>('completed');

  // Edit Profile State
  const [fullName, setFullName] = useState(player.fullName);
  const [ign, setIgn] = useState(player.ign);
  const [ffUid, setFfUid] = useState(player.ffUid);
  const [savingProfile, setSavingProfile] = useState(false);

  const personalMatches = useMemo(
    () => tournaments.filter((t) => t.slots.some((s) => s.userId === player.id)),
    [tournaments, player.id]
  );

  const completedMatches = useMemo(
    () => tournaments.filter((t) => t.status === 'completed'),
    [tournaments]
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2 || ign.trim().length < 2) {
      showToast('Name and IGN must be at least 2 characters.', 'error');
      return;
    }
    if (!/^\d{6,14}$/.test(ffUid.trim())) {
      showToast('Free Fire UID must be 6 to 14 digits.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await api.updateProfile({
        fullName: fullName.trim(),
        ign: ign.trim(),
        ffUid: ffUid.trim(),
      });
      onPlayerUpdated(res.user);
      showToast('Player profile & Free Fire UID updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const copyReferral = async () => {
    try {
      await navigator.clipboard.writeText(player.referralCode);
      showToast('Referral code copied!', 'success');
    } catch {
      showToast('Copy failed. Select code manually.', 'error');
    }
  };

  const menuCards: Array<{
    id: SubPageKey;
    title: string;
    desc: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'profile',
      title: 'Player Profile & Match History',
      desc: 'Edit Free Fire UID, IGN, and review every tournament you joined.',
      icon: <User className="h-5 w-5 text-orange-400" />,
    },
    {
      id: 'results',
      title: 'Results & Leaderboard',
      desc: 'View rank-wise Booyah winners, kills, and top season players.',
      icon: <Trophy className="h-5 w-5 text-amber-400" />,
    },
    {
      id: 'refer',
      title: 'Refer & Earn',
      desc: `Share code ${player.referralCode} and earn ${formatCurrency(settings.referralBonusReferrer)} per invite.`,
      icon: <Share2 className="h-5 w-5 text-cyan-400" />,
    },
    {
      id: 'rules',
      title: 'Rules & Anti-Hack Policy',
      desc: 'Fair play, zero-tolerance ban terms, and room timing policies.',
      icon: <ShieldAlert className="h-5 w-5 text-rose-400" />,
    },
    {
      id: 'privacy',
      title: 'Privacy Policy',
      desc: 'How Free Fire UIDs, contact info, and UTR payment proofs are protected.',
      icon: <Lock className="h-5 w-5 text-emerald-400" />,
    },
    {
      id: 'terms',
      title: 'Terms & Conditions',
      desc: 'Eligibility, entry fees, prize distribution, and dispute resolution.',
      icon: <FileText className="h-5 w-5 text-slate-300" />,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Sub-navigation bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            {subPage === 'menu'
              ? 'Pages & Player Profile'
              : menuCards.find((m) => m.id === subPage)?.title}
          </h1>
          <p className="text-xs text-slate-400">
            {player.ign} · UID {player.ffUid} · {player.contact}
          </p>
        </div>
        {subPage !== 'menu' && (
          <button
            type="button"
            onClick={() => setSubPage('menu')}
            className="min-h-[40px] rounded-xl border border-white/15 bg-[#11151E] px-4 py-2 text-xs font-semibold text-white hover:bg-white/5"
          >
            All Pages Menu
          </button>
        )}
      </div>

      {/* MENU DIRECTORY */}
      {subPage === 'menu' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {menuCards.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => setSubPage(card.id)}
              className="flex items-start justify-between gap-4 rounded-2xl border border-white/10 bg-[#11151E] p-5 text-left transition-colors hover:border-orange-500/40"
            >
              <div className="space-y-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#090B10] border border-white/10">
                  {card.icon}
                </div>
                <h2 className="font-display text-base font-bold text-white">{card.title}</h2>
                <p className="text-xs text-slate-400 leading-relaxed">{card.desc}</p>
              </div>
              <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-slate-500" />
            </button>
          ))}
        </div>
      )}

      {/* PLAYER PROFILE & PERSONAL MATCH HISTORY */}
      {subPage === 'profile' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSaveProfile}
            className="rounded-2xl border border-white/10 bg-[#11151E] p-6 lg:col-span-5 space-y-4 self-start"
          >
            <h2 className="font-display text-lg font-bold text-white">Edit Free Fire Profile</h2>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                In-Game Name (IGN)
              </label>
              <input
                type="text"
                value={ign}
                onChange={(e) => setIgn(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Free Fire UID
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={ffUid}
                onChange={(e) => setFfUid(e.target.value.replace(/\D/g, ''))}
                className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2 font-mono text-sm text-white focus:border-orange-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="min-h-[44px] w-full rounded-xl bg-orange-500 px-5 py-2 text-sm font-semibold text-white hover:bg-orange-400 disabled:opacity-50"
            >
              {savingProfile ? 'Saving...' : 'Save Profile Changes'}
            </button>
          </form>

          <section className="rounded-2xl border border-white/10 bg-[#11151E] p-6 lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">Personal Match History</h2>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {personalMatches.length} matches
              </span>
            </div>

            {personalMatches.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-[#090B10] p-6 text-center text-xs text-slate-400">
                You have not joined any tournaments yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {personalMatches.map((m) => {
                  const slot = m.slots.find((s) => s.userId === player.id);
                  const res = m.results.find((r) => r.userId === player.id);
                  return (
                    <div
                      key={m.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#090B10] p-3.5 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-white">{m.title}</div>
                        <div className="text-slate-400">
                          {m.map} · {m.format} · Slot #{slot?.slotNumber} ·{' '}
                          {formatMatchDateTime(m.startsAt)}
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        {res ? (
                          <div className="text-emerald-400 font-bold">
                            Rank #{res.rank} · {res.kills} Kills · +{formatCurrency(res.totalPrize)}
                          </div>
                        ) : (
                          <div className="capitalize text-cyan-300">{m.status}</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* RESULTS & LEADERBOARD */}
      {subPage === 'results' && (
        <div className="space-y-5">
          <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#11151E] p-1 w-fit">
            <button
              type="button"
              onClick={() => setResultsTab('completed')}
              className={`min-h-[38px] rounded-lg px-4 py-1.5 text-xs font-semibold ${
                resultsTab === 'completed' ? 'bg-orange-500 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Completed Matches
            </button>
            <button
              type="button"
              onClick={() => setResultsTab('leaderboard')}
              className={`min-h-[38px] rounded-lg px-4 py-1.5 text-xs font-semibold ${
                resultsTab === 'leaderboard'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Top Players Leaderboard
            </button>
          </div>

          {resultsTab === 'completed' ? (
            <div className="space-y-4">
              {completedMatches.map((match) => (
                <section
                  key={match.id}
                  className="overflow-hidden rounded-2xl border border-white/10 bg-[#11151E]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
                    <div>
                      <h2 className="font-display text-base font-bold text-white">{match.title}</h2>
                      <p className="text-xs text-slate-400">
                        {match.category} · {match.format} · {match.map} ·{' '}
                        {formatMatchDateTime(match.startsAt)}
                      </p>
                    </div>
                    <div className="font-mono text-sm font-bold text-amber-400 tabular-nums">
                      Pool {formatCurrency(match.prizePool)}
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-white/10 bg-[#090B10] text-slate-400">
                        <tr>
                          <th className="px-5 py-3 font-medium">Rank</th>
                          <th className="px-5 py-3 font-medium">Player</th>
                          <th className="px-5 py-3 text-right font-medium">Kills</th>
                          <th className="px-5 py-3 text-right font-medium">Total Won</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {match.results.map((row) => (
                          <tr key={`${match.id}_${row.userId}`}>
                            <td className="px-5 py-3 font-mono font-bold text-amber-400 tabular-nums">
                              #{row.rank} {row.rank === 1 ? 'BOOYAH' : ''}
                            </td>
                            <td className="px-5 py-3 font-semibold text-white">{row.ign}</td>
                            <td className="px-5 py-3 text-right font-mono text-cyan-300 tabular-nums">
                              {row.kills}
                            </td>
                            <td className="px-5 py-3 text-right font-mono font-bold text-emerald-400 tabular-nums">
                              {formatCurrency(row.totalPrize)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#11151E]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="border-b border-white/10 bg-[#090B10] text-slate-400">
                    <tr>
                      <th className="px-5 py-3.5 font-medium">Rank</th>
                      <th className="px-5 py-3.5 font-medium">Player IGN</th>
                      <th className="px-5 py-3.5 text-right font-medium">Booyahs</th>
                      <th className="px-5 py-3.5 text-right font-medium">Kills</th>
                      <th className="px-5 py-3.5 text-right font-medium">Winnings</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {leaderboard.map((entry, idx) => (
                      <tr key={entry.id} className={entry.id === player.id ? 'bg-orange-500/10' : ''}>
                        <td className="px-5 py-3.5 font-mono font-bold text-amber-400 tabular-nums">
                          #{idx + 1}
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-white">
                          {entry.ign} {entry.id === player.id ? '(You)' : ''}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono text-cyan-300 tabular-nums">
                          {entry.matchesWon}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono text-white tabular-nums">
                          {entry.totalKills}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono font-bold text-emerald-400 tabular-nums">
                          {formatCurrency(entry.totalWinnings)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {/* REFER & EARN */}
      {subPage === 'refer' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="rounded-2xl border border-white/10 bg-[#11151E] p-6 lg:col-span-7 space-y-5">
            <h2 className="font-display text-xl font-bold text-white">
              Earn {formatCurrency(settings.referralBonusReferrer)} Per Friend
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Share your unique referral code. New players receive{' '}
              {formatCurrency(settings.referralBonusNewUser)} welcome bonus on registration, and you receive{' '}
              {formatCurrency(settings.referralBonusReferrer)} immediately in your tournament wallet.
            </p>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#090B10] p-4">
              <div>
                <div className="text-xs text-slate-400">Your Referral Code</div>
                <div className="font-mono text-xl font-bold text-amber-400">{player.referralCode}</div>
              </div>
              <button
                type="button"
                onClick={copyReferral}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-orange-500 px-5 py-2 text-xs font-semibold text-white hover:bg-orange-400"
              >
                <Copy className="h-4 w-4" />
                <span>Copy &amp; Share</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-xl border border-white/10 bg-[#090B10] p-4">
                <div className="text-xs text-slate-400">Friends Invited</div>
                <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                  {player.referralCount}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#090B10] p-4">
                <div className="text-xs text-slate-400">Total Earned</div>
                <div className="mt-1 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
                  {formatCurrency(player.referralEarnings)}
                </div>
              </div>
            </div>
          </section>
          <section className="rounded-2xl border border-white/10 bg-[#11151E] p-6 lg:col-span-5 flex flex-col justify-between space-y-4">
            <div>
              <h3 className="font-display text-lg font-bold text-white">Telegram Community</h3>
              <p className="mt-2 text-xs text-slate-400 leading-relaxed">
                Join our official Telegram channel for daily custom room announcements, match highlights, and live specialist help.
              </p>
            </div>
            <a
              href={settings.telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-cyan-500 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              <Headphones className="h-4 w-4" />
              <span>{settings.supportLabel}</span>
            </a>
          </section>
        </div>
      )}

      {/* RULES & ANTI-HACK POLICY */}
      {subPage === 'rules' && (
        <article className="rounded-2xl border border-white/10 bg-[#11151E] p-6 sm:p-8 space-y-4 text-sm text-slate-300 leading-relaxed">
          <h2 className="font-display text-xl font-bold text-white">
            Tournament Rules &amp; Zero-Tolerance Anti-Hack Policy
          </h2>
          <p className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-4 text-xs text-amber-200">
            {settings.bannerTextHindi}
          </p>
          <ul className="list-disc pl-5 space-y-2 text-xs sm:text-sm">
            <li>
              <strong>Zero Hack / Panel Policy:</strong> Any player caught using aimbots, wallhacks, panel scripts, config mods, emulator bypass, or teaming up in Solo/Duo rooms will be permanently banned without prize or entry fee refund.
            </li>
            <li>
              <strong>Slot &amp; IGN Discipline:</strong> Sit only in the exact slot number you selected (1–48). Sitting in another squad&apos;s slot or entering with an unregistered IGN may result in room kick without refund.
            </li>
            <li>
              <strong>15-Minute Room Window:</strong> Custom Room ID &amp; Password become visible inside My Matches 15 minutes before scheduled start time. Do not share Room credentials outside the lobby.
            </li>
            <li>
              <strong>Prize Verification:</strong> Per-kill and Booyah rank prizes are distributed directly to your Sports Tournament wallet after result verification.
            </li>
          </ul>
        </article>
      )}

      {/* PRIVACY POLICY */}
      {subPage === 'privacy' && (
        <article className="rounded-2xl border border-white/10 bg-[#11151E] p-6 sm:p-8 space-y-4 text-xs sm:text-sm text-slate-300 leading-relaxed">
          <h2 className="font-display text-xl font-bold text-white">Privacy Policy</h2>
          <p>
            Sports Tournament collects only the details needed to run fair esports rooms and verify manual UPI wallet transactions: your Full Name, Free Fire UID, In-Game Name (IGN), Email/Mobile contact, 12-digit UTR reference, and deposit screenshots.
          </p>
          <p>
            Passwords are encrypted using salted cryptographic hashing on the server and are never exposed or stored in plain text. Payment screenshots and support attachments are reviewed strictly by authorized Master Admin personnel for UTR verification and dispute resolution.
          </p>
        </article>
      )}

      {/* TERMS & CONDITIONS */}
      {subPage === 'terms' && (
        <article className="rounded-2xl border border-white/10 bg-[#11151E] p-6 sm:p-8 space-y-4 text-xs sm:text-sm text-slate-300 leading-relaxed">
          <h2 className="font-display text-xl font-bold text-white">Terms &amp; Conditions</h2>
          <p>
            By registering on Sports Tournament, players confirm their Free Fire UID and IGN are accurate and belong to them. Entry fees are deducted immediately upon slot selection and cannot be refunded once a room starts unless a match is canceled by Master Admin.
          </p>
          <p>
            Manual UPI deposits require an accurate 12-digit UTR and screenshot proof. Submitting duplicate, edited, or fraudulent UTRs will lead to immediate account suspension. Withdrawals are processed to verified UPI IDs, PhonePe, or Google Pay numbers.
          </p>
        </article>
      )}
    </div>
  );
}
