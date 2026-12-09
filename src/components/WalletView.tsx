import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Copy,
  Upload,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  CheckCircle2,
  XCircle,
  QrCode,
} from 'lucide-react';
import { api } from '../services/api';
import type { AppSettings, PlayerAccount, WalletTransaction } from '../types';
import { formatCurrency, formatMatchDateTime, readImageFileAsDataUrl } from '../utils/format';
import { useToast } from './ToastProvider';

interface WalletViewProps {
  player: PlayerAccount;
  settings: AppSettings;
  transactions: WalletTransaction[];
  onPlayerUpdated: (player: PlayerAccount) => void;
  onTransactionsUpdated: (txns: WalletTransaction[]) => void;
}

export function WalletView({
  player,
  settings,
  transactions,
  onPlayerUpdated,
  onTransactionsUpdated,
}: WalletViewProps) {
  const { showToast } = useToast();
  const [mode, setMode] = useState<'deposit' | 'withdraw'>('deposit');

  // Deposit Form
  const [depAmount, setDepAmount] = useState('100');
  const [depUtr, setDepUtr] = useState('');
  const [depScreenshot, setDepScreenshot] = useState('');
  const [depFileName, setDepFileName] = useState('');
  const [depSubmitting, setDepSubmitting] = useState(false);

  // Withdraw Form
  const [wdAmount, setWdAmount] = useState('');
  const [wdMethod, setWdMethod] = useState('UPI ID');
  const [wdDestination, setWdDestination] = useState('');
  const [wdSubmitting, setWdSubmitting] = useState(false);

  // Live QR data URL generated from Admin UPI ID
  const [generatedQrUrl, setGeneratedQrUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    const numericAmount = Number(depAmount);
    const amountParam = Number.isFinite(numericAmount) && numericAmount >= 10 ? `&am=${Math.round(numericAmount)}` : '';
    const upiUri = `upi://pay?pa=${encodeURIComponent(settings.upiId)}&pn=${encodeURIComponent(
      settings.upiMerchantName
    )}${amountParam}&cu=INR`;

    QRCode.toDataURL(upiUri, {
      width: 240,
      margin: 2,
      color: { dark: '#090B10', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setGeneratedQrUrl(url);
      })
      .catch(() => {
        if (active) setGeneratedQrUrl('');
      });
    return () => {
      active = false;
    };
  }, [settings.upiId, settings.upiMerchantName, depAmount]);

  const copyUpiId = async () => {
    try {
      await navigator.clipboard.writeText(settings.upiId);
      showToast('UPI ID copied to clipboard.', 'success');
    } catch {
      showToast('Copy failed. Select the UPI ID manually.', 'error');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      setDepScreenshot(dataUrl);
      setDepFileName(file.name);
      showToast('Payment screenshot attached.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Invalid image file.', 'error');
    }
  };

  const handleDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(depAmount);
    if (!Number.isFinite(numAmount) || numAmount < 10) {
      showToast('Minimum deposit amount is ₹10.', 'error');
      return;
    }
    if (!/^\d{12}$/.test(depUtr.trim())) {
      showToast('Enter the exact 12-digit UTR / Transaction ID.', 'error');
      return;
    }
    if (!depScreenshot) {
      showToast('Upload your UPI payment screenshot for verification.', 'error');
      return;
    }

    setDepSubmitting(true);
    try {
      const res = await api.submitDeposit({
        amount: Math.round(numAmount),
        utr: depUtr.trim(),
        screenshotDataUrl: depScreenshot,
      });
      onTransactionsUpdated([res.transaction, ...transactions]);
      setDepUtr('');
      setDepScreenshot('');
      setDepFileName('');
      showToast('Deposit request submitted. Master Admin will verify UTR shortly.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Deposit submission failed.', 'error');
    } finally {
      setDepSubmitting(false);
    }
  };

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(wdAmount);
    if (!Number.isFinite(numAmount) || numAmount < 20) {
      showToast('Minimum withdrawal amount is ₹20.', 'error');
      return;
    }
    if (numAmount > player.walletBalance) {
      showToast(`Insufficient balance. Available: ${formatCurrency(player.walletBalance)}`, 'error');
      return;
    }
    if (wdDestination.trim().length < 5) {
      showToast('Enter a valid UPI ID, PhonePe, or Google Pay number.', 'error');
      return;
    }

    setWdSubmitting(true);
    try {
      const res = await api.submitWithdrawal({
        amount: Math.round(numAmount),
        payoutDestination: wdDestination.trim(),
        paymentMethod: wdMethod,
      });
      onPlayerUpdated(res.user);
      onTransactionsUpdated([res.transaction, ...transactions]);
      setWdAmount('');
      setWdDestination('');
      showToast('Withdrawal request submitted for Master Admin payout.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Withdrawal failed.', 'error');
    } finally {
      setWdSubmitting(false);
    }
  };

  const qrSrc = settings.customQrDataUrl || generatedQrUrl;

  return (
    <div className="space-y-6">
      {/* Wallet Balances */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-[#11151E] p-5">
          <div className="text-xs font-medium text-slate-400">Available Wallet Balance</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-white tabular-nums">
            {formatCurrency(player.walletBalance)}
          </div>
          <div className="mt-1 text-xs text-slate-500">Usable for match entry &amp; withdrawals</div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#11151E] p-5">
          <div className="text-xs font-medium text-slate-400">Total Winnings Earned</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-amber-400 tabular-nums">
            {formatCurrency(player.totalWinnings)}
          </div>
          <div className="mt-1 text-xs text-slate-500">Rank &amp; per-kill rewards combined</div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#11151E] p-5">
          <div className="text-xs font-medium text-slate-400">Referral Earnings</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-cyan-400 tabular-nums">
            {formatCurrency(player.referralEarnings)}
          </div>
          <div className="mt-1 text-xs text-slate-500">{player.referralCount} players invited</div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Add Money / Withdraw Panel */}
        <section className="rounded-2xl border border-white/10 bg-[#11151E] p-5 sm:p-6 lg:col-span-6">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-[#090B10] p-1">
            <button
              type="button"
              onClick={() => setMode('deposit')}
              className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'deposit' ? 'bg-orange-500 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <ArrowDownLeft className="h-4 w-4" />
              <span>Add Money (UPI)</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('withdraw')}
              className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'withdraw' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              <ArrowUpRight className="h-4 w-4" />
              <span>Withdraw Winnings</span>
            </button>
          </div>

          {mode === 'deposit' ? (
            <form onSubmit={handleDepositSubmit} className="mt-5 space-y-4">
              {/* UPI QR Box */}
              <div className="flex flex-col items-center gap-4 rounded-xl border border-white/10 bg-[#090B10] p-4 sm:flex-row">
                <div className="flex h-36 w-36 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-2">
                  {qrSrc ? (
                    <img
                      src={qrSrc}
                      alt="Official UPI QR Code"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <QrCode className="h-16 w-16 text-slate-800" />
                  )}
                </div>
                <div className="flex-1 space-y-2 text-center sm:text-left">
                  <div className="text-xs font-medium text-slate-400">
                    Scan with PhonePe, GPay, Paytm, or BHIM
                  </div>
                  <div className="text-sm font-semibold text-white">{settings.upiMerchantName}</div>
                  <div className="flex items-center justify-center gap-2 sm:justify-start">
                    <code className="rounded-lg border border-white/10 bg-[#11151E] px-2.5 py-1.5 font-mono text-xs text-cyan-300">
                      {settings.upiId}
                    </code>
                    <button
                      type="button"
                      onClick={copyUpiId}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/10"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Quick Amount Presets */}
              <div>
                <label htmlFor="dep-amount" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Deposit Amount (INR)
                </label>
                <div className="grid grid-cols-4 gap-2 mb-2">
                  {[50, 100, 200, 500].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDepAmount(String(preset))}
                      className={`min-h-[38px] rounded-lg border font-mono text-xs font-semibold tabular-nums transition-colors ${
                        depAmount === String(preset)
                          ? 'border-orange-500 bg-orange-500/20 text-orange-300'
                          : 'border-white/10 bg-[#090B10] text-slate-300 hover:border-white/25'
                      }`}
                    >
                      ₹{preset}
                    </button>
                  ))}
                </div>
                <input
                  id="dep-amount"
                  type="number"
                  min={10}
                  max={50000}
                  value={depAmount}
                  onChange={(e) => setDepAmount(e.target.value)}
                  placeholder="Enter amount (Min ₹10)"
                  className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2 font-mono text-sm text-white focus:border-orange-500 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="dep-utr" className="block text-xs font-medium text-slate-300 mb-1.5">
                  12-Digit UTR / Reference Number
                </label>
                <input
                  id="dep-utr"
                  type="text"
                  inputMode="numeric"
                  maxLength={12}
                  value={depUtr}
                  onChange={(e) => setDepUtr(e.target.value.replace(/\D/g, '').slice(0, 12))}
                  placeholder="e.g. 431209876543"
                  className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2 font-mono text-sm text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Payment Screenshot Proof
                </label>
                <label className="flex min-h-[52px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed border-white/20 bg-[#090B10] px-4 py-3 text-xs text-slate-300 hover:border-orange-500/60">
                  <span className="flex items-center gap-2 truncate">
                    <Upload className="h-4 w-4 shrink-0 text-orange-400" />
                    <span className="truncate">
                      {depFileName ? `Attached: ${depFileName}` : 'Upload PNG / JPG payment screenshot'}
                    </span>
                  </span>
                  <span className="rounded-md bg-white/10 px-2.5 py-1 text-xs font-medium text-white shrink-0">
                    Choose File
                  </span>
                  <input type="file" accept="image/*" onChange={handleFileChange} className="sr-only" />
                </label>
                {depScreenshot && (
                  <img
                    src={depScreenshot}
                    alt="Uploaded payment proof preview"
                    className="mt-2.5 h-28 w-auto rounded-lg border border-white/10 object-cover"
                  />
                )}
              </div>

              <button
                type="submit"
                disabled={depSubmitting}
                className="flex min-h-[46px] w-full items-center justify-center rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-orange-400 disabled:opacity-50"
              >
                {depSubmitting ? 'Submitting Proof...' : 'Submit Deposit Request'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleWithdrawSubmit} className="mt-5 space-y-4">
              <div className="rounded-xl border border-white/10 bg-[#090B10] p-4 text-xs text-slate-300">
                Withdrawals are processed manually by Master Admin to your UPI ID, PhonePe, or Google Pay number. Minimum withdrawal is ₹20.
              </div>

              <div>
                <label htmlFor="wd-method" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Payout Method
                </label>
                <select
                  id="wd-method"
                  value={wdMethod}
                  onChange={(e) => setWdMethod(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
                >
                  <option value="UPI ID">UPI ID</option>
                  <option value="PhonePe">PhonePe Number</option>
                  <option value="Google Pay">Google Pay Number</option>
                  <option value="Paytm">Paytm Wallet / UPI</option>
                </select>
              </div>

              <div>
                <label htmlFor="wd-dest" className="block text-xs font-medium text-slate-300 mb-1.5">
                  UPI ID or Mobile Number
                </label>
                <input
                  id="wd-dest"
                  type="text"
                  value={wdDestination}
                  onChange={(e) => setWdDestination(e.target.value)}
                  placeholder="player@ybl or 9876543210"
                  className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="wd-amt" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Withdrawal Amount (Available: {formatCurrency(player.walletBalance)})
                </label>
                <input
                  id="wd-amt"
                  type="number"
                  min={20}
                  max={player.walletBalance}
                  value={wdAmount}
                  onChange={(e) => setWdAmount(e.target.value)}
                  placeholder="Enter amount (Min ₹20)"
                  className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2 font-mono text-sm text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={wdSubmitting || player.walletBalance < 20}
                className="flex min-h-[46px] w-full items-center justify-center rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-50"
              >
                {wdSubmitting ? 'Requesting Payout...' : 'Request Withdrawal'}
              </button>
            </form>
          )}
        </section>

        {/* Right: Transaction History */}
        <section className="rounded-2xl border border-white/10 bg-[#11151E] p-5 sm:p-6 lg:col-span-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-lg font-bold text-white">Transaction History</h3>
              <p className="text-xs text-slate-400">Deposits, withdrawals, entry fees, and match winnings</p>
            </div>
            <span className="font-mono text-xs text-slate-400 tabular-nums">{transactions.length} records</span>
          </div>

          {transactions.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-[#090B10] p-8 text-center">
              <p className="text-sm font-medium text-slate-300">No wallet transactions yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Add money via UPI QR or join a tournament to see your transaction ledger here.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
              {transactions.map((txn) => {
                const isCredit =
                  txn.type === 'deposit' ||
                  txn.type === 'winning' ||
                  txn.type === 'referral' ||
                  txn.type === 'refund';

                return (
                  <div
                    key={txn.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-[#090B10] p-3.5"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold capitalize text-white">
                          {txn.type.replace('_', ' ')}
                        </span>
                        <span className="text-slate-600" aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-medium">
                          {txn.status === 'pending' && (
                            <span className="inline-flex items-center gap-1 text-amber-400">
                              <Clock className="h-3 w-3" /> Pending
                            </span>
                          )}
                          {(txn.status === 'approved' || txn.status === 'completed') && (
                            <span className="inline-flex items-center gap-1 text-emerald-400">
                              <CheckCircle2 className="h-3 w-3" />{' '}
                              {txn.status === 'approved' ? 'Approved' : 'Completed'}
                            </span>
                          )}
                          {txn.status === 'rejected' && (
                            <span className="inline-flex items-center gap-1 text-rose-400">
                              <XCircle className="h-3 w-3" /> Rejected
                            </span>
                          )}
                        </span>
                      </div>
                      <p className="truncate text-xs text-slate-400">{txn.note}</p>
                      <p className="text-[11px] text-slate-500">{formatMatchDateTime(txn.createdAt)}</p>
                      {txn.adminNote && (
                        <p className="text-[11px] text-amber-300">Note: {txn.adminNote}</p>
                      )}
                    </div>
                    <div
                      className={`font-mono text-sm font-bold tabular-nums shrink-0 ${
                        txn.status === 'rejected'
                          ? 'text-slate-500 line-through'
                          : isCredit
                            ? 'text-emerald-400'
                            : 'text-rose-400'
                      }`}
                    >
                      {isCredit ? '+' : '-'}
                      {formatCurrency(txn.amount)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
