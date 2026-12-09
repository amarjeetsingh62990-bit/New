import React, { useState } from 'react';
import { KeyRound, Trophy, LogOut, ShieldAlert, MessageSquare } from 'lucide-react';
import { api } from '../services/api';
import type { AppSettings, ManagerAdminAccount, Tournament } from '../types';
import { formatCurrency, formatMatchDateTime } from '../utils/format';
import { MatchRoomAndResultModal } from './MatchRoomAndResultModal';
import { SupportChatView } from './SupportChatView';
import { useToast } from './ToastProvider';

interface ManagerAdminDashboardProps {
  manager: ManagerAdminAccount;
  settings: AppSettings;
  tournaments: Tournament[];
  onRefresh: () => Promise<void>;
  onLogout: () => void;
}

export function ManagerAdminDashboard({
  manager,
  settings,
  tournaments,
  onRefresh,
  onLogout,
}: ManagerAdminDashboardProps) {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'matches' | 'support'>('matches');
  const [selectedMatch, setSelectedMatch] = useState<{
    match: Tournament;
    tab: 'room' | 'results';
  } | null>(null);

  const handleSaveRoom = async (roomId: string, roomPassword: string, status: 'upcoming' | 'live') => {
    if (!selectedMatch) return;
    await api.updateRoomDetails(selectedMatch.match.id, { roomId, roomPassword, status });
    showToast('Room ID and Password updated.', 'success');
    setSelectedMatch(null);
    await onRefresh();
  };

  const handleSubmitResults = async (
    entries: Array<{ userId: string; rank: number; kills: number; rankPrize: number }>
  ) => {
    if (!selectedMatch) return;
    await api.submitMatchResultsForApproval(selectedMatch.match.id, entries);
    showToast('Results submitted to Master Admin for approval.', 'success');
    setSelectedMatch(null);
    await onRefresh();
  };

  return (
    <div className="min-h-screen bg-[#090B10] text-slate-100">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#090B10]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-6 px-4 sm:px-6">
          <div className="font-display text-lg font-bold text-white whitespace-nowrap shrink-0">
            Sports Tournament
          </div>
          <div className="hidden sm:block text-xs text-slate-400 truncate">
            Manager Panel · {manager.name} ({manager.username})
          </div>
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

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
        <section className="rounded-2xl border border-white/10 bg-[#11151E] p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-xl font-bold text-white">Manager Control Desk</h1>
            <p className="mt-1 text-xs text-slate-400">
              Permissions:{' '}
              {manager.permissions.canManageRooms ? 'Room ID/Pass' : 'No Room Edit'} ·{' '}
              {manager.permissions.canSubmitResults ? 'Submit Results' : 'No Results'} ·{' '}
              {manager.permissions.canReplySupport ? 'Support Queries' : 'No Support'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('matches')}
              className={`min-h-[40px] rounded-xl px-4 py-2 text-xs font-semibold ${
                tab === 'matches' ? 'bg-cyan-500 text-slate-950' : 'border border-white/10 text-slate-300'
              }`}
            >
              Assigned Matches
            </button>
            {manager.permissions.canReplySupport && (
              <button
                type="button"
                onClick={() => setTab('support')}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
                  tab === 'support' ? 'bg-orange-500 text-white' : 'border border-white/10 text-slate-300'
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>Support Desk</span>
              </button>
            )}
          </div>
        </section>

        <div className="flex items-center gap-2 text-xs text-cyan-300 px-1">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>Wallet approvals, UPI/QR settings, tournament deletion, and Admin accounts remain restricted to Master Admin.</span>
        </div>

        {tab === 'matches' ? (
          tournaments.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#11151E] p-10 text-center">
              <p className="font-display text-base font-semibold text-white">No matches assigned</p>
              <p className="mt-1 text-xs text-slate-400">
                Ask Master Admin to assign tournaments to your Manager account.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {tournaments.map((match) => (
                <article
                  key={match.id}
                  className="rounded-2xl border border-white/10 bg-[#11151E] p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-slate-400">
                        {match.category} · {match.format} · {match.map}
                      </div>
                      <h2 className="mt-0.5 font-display text-base font-bold text-white">
                        {match.title}
                      </h2>
                      <div className="mt-1 text-xs text-slate-400">
                        {formatMatchDateTime(match.startsAt)} ·{' '}
                        <span className="font-mono text-white tabular-nums">
                          {match.slots.length}/{match.maxSlots} Joined
                        </span>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-semibold capitalize text-amber-400">
                      {match.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 rounded-xl border border-white/10 bg-[#090B10] p-3 text-xs">
                    <div>
                      <div className="text-slate-400">Room ID</div>
                      <div className="mt-0.5 font-mono font-semibold text-white">
                        {match.roomId || 'Not published'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Prize Pool / Per Kill</div>
                      <div className="mt-0.5 font-mono font-semibold text-amber-400 tabular-nums">
                        {formatCurrency(match.prizePool)} / {formatCurrency(match.perKillPrize)}
                      </div>
                    </div>
                  </div>

                  {match.pendingResults && match.pendingResults.length > 0 && (
                    <div className="text-xs text-amber-300">
                      Results submitted ({match.pendingResults.length} entries) · Awaiting Master Admin approval
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {manager.permissions.canManageRooms && match.status !== 'completed' && (
                      <button
                        type="button"
                        onClick={() => setSelectedMatch({ match, tab: 'room' })}
                        className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-cyan-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 whitespace-nowrap"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        <span>Room ID / Pass</span>
                      </button>
                    )}
                    {manager.permissions.canSubmitResults && !match.prizesDistributed && (
                      <button
                        type="button"
                        onClick={() => setSelectedMatch({ match, tab: 'results' })}
                        className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 whitespace-nowrap"
                      >
                        <Trophy className="h-3.5 w-3.5" />
                        <span>Submit Results</span>
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )
        ) : (
          <SupportChatView role="manager_admin" settings={settings} />
        )}
      </main>

      {selectedMatch && (
        <MatchRoomAndResultModal
          tournament={selectedMatch.match}
          role="manager_admin"
          canManageRooms={manager.permissions.canManageRooms}
          canSubmitResults={manager.permissions.canSubmitResults}
          initialTab={selectedMatch.tab}
          onClose={() => setSelectedMatch(null)}
          onSaveRoom={handleSaveRoom}
          onSubmitResults={handleSubmitResults}
        />
      )}
    </div>
  );
}
