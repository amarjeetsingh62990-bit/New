import React, { useMemo, useState } from 'react';
import { X, KeyRound, Trophy } from 'lucide-react';
import type { Tournament } from '../types';
import { formatCurrency } from '../utils/format';

interface EditableResultRow {
  userId: string;
  ign: string;
  ffUid: string;
  slotNumber: number;
  rank: number;
  kills: number;
  rankPrize: number;
}

interface MatchRoomAndResultModalProps {
  tournament: Tournament;
  role: 'master_admin' | 'manager_admin';
  canManageRooms: boolean;
  canSubmitResults: boolean;
  initialTab?: 'room' | 'results';
  onClose: () => void;
  onSaveRoom: (roomId: string, roomPassword: string, status: 'upcoming' | 'live') => Promise<void>;
  onSubmitResults: (entries: Array<{ userId: string; rank: number; kills: number; rankPrize: number }>) => Promise<void>;
}

export function MatchRoomAndResultModal({
  tournament,
  role,
  canManageRooms,
  canSubmitResults,
  initialTab = 'room',
  onClose,
  onSaveRoom,
  onSubmitResults,
}: MatchRoomAndResultModalProps) {
  const [tab, setTab] = useState<'room' | 'results'>(
    initialTab === 'results' && canSubmitResults ? 'results' : canManageRooms ? 'room' : 'results'
  );

  // Room State
  const [roomId, setRoomId] = useState(tournament.roomId || '');
  const [roomPassword, setRoomPassword] = useState(tournament.roomPassword || '');
  const [matchStatus, setMatchStatus] = useState<'upcoming' | 'live'>(
    tournament.status === 'live' ? 'live' : 'upcoming'
  );
  const [savingRoom, setSavingRoom] = useState(false);

  // Results State
  const initialRows = useMemo<EditableResultRow[]>(() => {
    const source =
      tournament.results.length > 0
        ? tournament.results
        : tournament.pendingResults && tournament.pendingResults.length > 0
          ? tournament.pendingResults
          : null;

    return tournament.slots.map((slot, index) => {
      const existing = source?.find((r) => r.userId === slot.userId);
      return {
        userId: slot.userId,
        ign: slot.ign,
        ffUid: slot.ffUid,
        slotNumber: slot.slotNumber,
        rank: existing ? existing.rank : index + 1,
        kills: existing ? existing.kills : 0,
        rankPrize: existing ? existing.rankPrize : 0,
      };
    });
  }, [tournament]);

  const [rows, setRows] = useState<EditableResultRow[]>(initialRows);
  const [savingResults, setSavingResults] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateRow = (userId: string, field: 'rank' | 'kills' | 'rankPrize', val: number) => {
    setRows((prev) =>
      prev.map((row) =>
        row.userId === userId ? { ...row, [field]: Math.max(0, Math.round(val || 0)) } : row
      )
    );
  };

  const handleRoomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!roomId.trim() || !roomPassword.trim()) {
      setError('Enter both Room ID and Room Password.');
      return;
    }
    setSavingRoom(true);
    try {
      await onSaveRoom(roomId.trim(), roomPassword.trim(), matchStatus);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update Room details.');
      setSavingRoom(false);
    }
  };

  const handleResultsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (rows.length === 0) {
      setError('No joined players to score.');
      return;
    }
    setSavingResults(true);
    try {
      await onSubmitResults(
        rows.map((r) => ({
          userId: r.userId,
          rank: Math.max(1, r.rank),
          kills: Math.max(0, r.kills),
          rankPrize: Math.max(0, r.rankPrize),
        }))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit results.');
      setSavingResults(false);
    }
  };

  const totalPayoutPreview = rows.reduce(
    (sum, r) => sum + r.kills * tournament.perKillPrize + r.rankPrize,
    0
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl border border-white/10 bg-[#11151E] sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-white">{tournament.title}</h2>
            <p className="text-xs text-slate-400">
              {tournament.category} · {tournament.format} · {tournament.map} · Per Kill:{' '}
              {formatCurrency(tournament.perKillPrize)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex items-center gap-2 border-b border-white/10 bg-[#090B10] px-5 py-2.5">
          {canManageRooms && (
            <button
              type="button"
              onClick={() => {
                setTab('room');
                setError(null);
              }}
              className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
                tab === 'room' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>Room ID &amp; Password</span>
            </button>
          )}
          {canSubmitResults && (
            <button
              type="button"
              onClick={() => {
                setTab('results');
                setError(null);
              }}
              className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
                tab === 'results' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Trophy className="h-3.5 w-3.5" />
              <span>
                {role === 'master_admin' ? 'Distribute Winnings & Kills' : 'Submit Results for Approval'}
              </span>
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {error && (
            <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          {tab === 'room' && canManageRooms && (
            <form onSubmit={handleRoomSubmit} className="space-y-4 max-w-lg">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Custom Room ID
                </label>
                <input
                  type="text"
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value)}
                  placeholder="e.g. 88420915"
                  className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2 font-mono text-sm text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Room Password
                </label>
                <input
                  type="text"
                  value={roomPassword}
                  onChange={(e) => setRoomPassword(e.target.value)}
                  placeholder="e.g. FFPRIME77"
                  className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2 font-mono text-sm text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Match Status
                </label>
                <select
                  value={matchStatus}
                  onChange={(e) => setMatchStatus(e.target.value as 'upcoming' | 'live')}
                  className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
                >
                  <option value="upcoming">Upcoming (Unlocks 15m before start)</option>
                  <option value="live">Live Now (Unlocks immediately for joined players)</option>
                </select>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={savingRoom}
                  className="min-h-[44px] rounded-xl bg-cyan-500 px-6 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                >
                  {savingRoom ? 'Publishing...' : 'Publish Room Credentials'}
                </button>
              </div>
            </form>
          )}

          {tab === 'results' && canSubmitResults && (
            <form onSubmit={handleResultsSubmit} className="space-y-4">
              {tournament.pendingResults && tournament.pendingResults.length > 0 && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
                  Pending submission by <strong>{tournament.pendingSubmittedBy}</strong> loaded below. Review and{' '}
                  {role === 'master_admin'
                    ? 'click Approve & Distribute Prizes to credit player wallets.'
                    : 'update if needed.'}
                </div>
              )}

              {tournament.prizesDistributed ? (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-200">
                  Prizes for this match have already been distributed to player wallets.
                </div>
              ) : rows.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#090B10] p-6 text-center text-xs text-slate-400">
                  No players joined this tournament yet.
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#090B10]">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-white/10 text-slate-400">
                        <tr>
                          <th className="px-3 py-2.5 font-medium">Slot</th>
                          <th className="px-3 py-2.5 font-medium">IGN</th>
                          <th className="px-3 py-2.5 font-medium">UID</th>
                          <th className="px-3 py-2.5 font-medium">Rank</th>
                          <th className="px-3 py-2.5 font-medium">Kills</th>
                          <th className="px-3 py-2.5 font-medium">Rank Prize (₹)</th>
                          <th className="px-3 py-2.5 text-right font-medium">Total Credit</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {rows.map((row) => {
                          const total = row.kills * tournament.perKillPrize + row.rankPrize;
                          return (
                            <tr key={row.userId}>
                              <td className="px-3 py-2 font-mono text-slate-400 tabular-nums">
                                #{row.slotNumber}
                              </td>
                              <td className="px-3 py-2 font-semibold text-white">{row.ign}</td>
                              <td className="px-3 py-2 font-mono text-slate-400 tabular-nums">
                                {row.ffUid}
                              </td>
                              <td className="px-3 py-2">
                                <input
                                  type="number"
                                  min={1}
                                  max={48}
                                  value={row.rank}
                                  onChange={(e) => updateRow(row.userId, 'rank', Number(e.target.value))}
                                  className="w-16 rounded-lg border border-white/10 bg-[#11151E] px-2 py-1 font-mono text-xs text-white"
                                />
                              </td>
                              <td className="px-3 py-2">
                                <input
                                  type="number"
                                  min={0}
                                  max={48}
                                  value={row.kills}
                                  onChange={(e) => updateRow(row.userId, 'kills', Number(e.target.value))}
                                  className="w-16 rounded-lg border border-white/10 bg-[#11151E] px-2 py-1 font-mono text-xs text-white"
                                />
                              </td>
                              <td className="px-3 py-2">
                                <input
                                  type="number"
                                  min={0}
                                  value={row.rankPrize}
                                  onChange={(e) =>
                                    updateRow(row.userId, 'rankPrize', Number(e.target.value))
                                  }
                                  className="w-24 rounded-lg border border-white/10 bg-[#11151E] px-2 py-1 font-mono text-xs text-white"
                                />
                              </td>
                              <td className="px-3 py-2 text-right font-mono font-bold text-emerald-400 tabular-nums">
                                {formatCurrency(total)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <div className="text-xs text-slate-300">
                      Total Payout:{' '}
                      <strong className="font-mono text-sm text-amber-400 tabular-nums">
                        {formatCurrency(totalPayoutPreview)}
                      </strong>
                    </div>
                    <button
                      type="submit"
                      disabled={savingResults}
                      className="min-h-[44px] rounded-xl bg-amber-500 px-6 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                    >
                      {savingResults
                        ? 'Processing...'
                        : role === 'master_admin'
                          ? 'Approve & Distribute Prizes to Wallets'
                          : 'Submit Results for Master Approval'}
                    </button>
                  </div>
                </>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
