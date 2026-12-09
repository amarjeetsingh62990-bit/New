import React, { useMemo, useState } from 'react';
import { X, Lock, Check, Wallet } from 'lucide-react';
import type { PlayerAccount, Tournament } from '../types';
import { formatCurrency, formatMatchDateTime } from '../utils/format';

interface SlotSelectionModalProps {
  tournament: Tournament;
  player: PlayerAccount;
  onClose: () => void;
  onConfirmJoin: (slotNumber: number, ign: string) => Promise<void>;
  onGoToWallet: () => void;
}

export function SlotSelectionModal({
  tournament,
  player,
  onClose,
  onConfirmJoin,
  onGoToWallet,
}: SlotSelectionModalProps) {
  const takenMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const slot of tournament.slots) {
      map.set(slot.slotNumber, slot.ign);
    }
    return map;
  }, [tournament.slots]);

  const firstAvailable = useMemo(() => {
    for (let i = 1; i <= tournament.maxSlots; i += 1) {
      if (!takenMap.has(i)) return i;
    }
    return null;
  }, [takenMap, tournament.maxSlots]);

  const [selectedSlot, setSelectedSlot] = useState<number | null>(firstAvailable);
  const [ign, setIgn] = useState(player.ign);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const insufficientBalance = player.walletBalance < tournament.entryFee;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!selectedSlot) {
      setError('Please pick an available slot number.');
      return;
    }
    if (ign.trim().length < 2) {
      setError('Enter your exact Free Fire In-Game Name (IGN).');
      return;
    }
    setSubmitting(true);
    try {
      await onConfirmJoin(selectedSlot, ign.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to join match.');
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="slot-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-white/10 bg-[#11151E] sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h2 id="slot-modal-title" className="font-display text-lg font-bold text-white">
              Select Match Slot
            </h2>
            <p className="text-xs text-slate-400">
              {tournament.title} · {tournament.map} · {formatMatchDateTime(tournament.startsAt)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label="Close slot selection"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-y-auto p-5 space-y-5">
          {/* Slot Legend */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
            <span>
              Available:{' '}
              <strong className="font-mono text-white tabular-nums">
                {tournament.maxSlots - tournament.slots.length}
              </strong>{' '}
              / {tournament.maxSlots}
            </span>
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded border border-white/20 bg-[#090B10]" /> Open
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded bg-orange-500" /> Selected
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded bg-slate-800" /> Taken
              </span>
            </div>
          </div>

          {/* Slot Grid (1 to maxSlots) */}
          <div className="grid grid-cols-6 gap-2 sm:grid-cols-8">
            {Array.from({ length: tournament.maxSlots }, (_, idx) => {
              const num = idx + 1;
              const takenIgn = takenMap.get(num);
              const isTaken = Boolean(takenIgn);
              const isSelected = selectedSlot === num;
              return (
                <button
                  key={num}
                  type="button"
                  disabled={isTaken}
                  onClick={() => setSelectedSlot(num)}
                  title={isTaken ? `Taken by ${takenIgn}` : `Select Slot #${num}`}
                  className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl border text-xs font-mono font-semibold tabular-nums transition-colors ${
                    isTaken
                      ? 'cursor-not-allowed border-white/5 bg-[#0A0D13] text-slate-600'
                      : isSelected
                        ? 'border-orange-400 bg-orange-500 text-white shadow-sm'
                        : 'border-white/10 bg-[#090B10] text-slate-200 hover:border-orange-500/60 hover:text-white'
                  }`}
                >
                  <span>#{num}</span>
                  {isTaken ? (
                    <Lock className="mt-0.5 h-2.5 w-2.5 text-slate-600" />
                  ) : isSelected ? (
                    <Check className="mt-0.5 h-2.5 w-2.5 text-white" />
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Player IGN Confirmation */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="slot-ign" className="block text-xs font-medium text-slate-300 mb-1.5">
                In-Game Name (Exact Match IGN)
              </label>
              <input
                id="slot-ign"
                type="text"
                value={ign}
                onChange={(e) => setIgn(e.target.value)}
                placeholder="Enter exact Free Fire IGN"
                className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Registered Free Fire UID
              </label>
              <div className="flex min-h-[44px] items-center rounded-xl border border-white/10 bg-[#090B10]/60 px-3.5 font-mono text-sm text-slate-300 tabular-nums">
                {player.ffUid}
              </div>
            </div>
          </div>

          {/* Entry Fee Summary */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#090B10] px-4 py-3 text-sm">
            <div>
              <div className="text-xs text-slate-400">Entry Fee</div>
              <div className="font-mono text-base font-bold text-amber-400 tabular-nums">
                {formatCurrency(tournament.entryFee)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-400">Your Wallet Balance</div>
              <div
                className={`font-mono text-base font-bold tabular-nums ${
                  insufficientBalance ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {formatCurrency(player.walletBalance)}
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          {insufficientBalance ? (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5">
              <p className="text-xs text-amber-200">
                Add at least {formatCurrency(tournament.entryFee - player.walletBalance)} to join this match.
              </p>
              <button
                type="button"
                onClick={onGoToWallet}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0"
              >
                <Wallet className="h-4 w-4" />
                <span>Add Money</span>
              </button>
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-white/10 px-5 py-2 text-sm font-medium text-slate-300 hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || insufficientBalance || !selectedSlot}
              className="min-h-[44px] rounded-xl bg-orange-500 px-6 py-2 text-sm font-semibold text-white transition-colors hover:bg-orange-400 disabled:opacity-50"
            >
              {submitting
                ? 'Confirming...'
                : `Confirm Slot #${selectedSlot ?? '-'} (${formatCurrency(tournament.entryFee)})`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
