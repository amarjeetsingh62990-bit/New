import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Send,
  Paperclip,
  Headphones,
  CheckCircle2,
  Clock,
  MessageSquarePlus,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import type {
  AppSettings,
  SupportCategory,
  SupportTicket,
  SupportTicketStatus,
  UserRole,
} from '../types';
import { formatMatchDateTime, isSafeImageSrc, readImageFileAsDataUrl } from '../utils/format';
import { useToast } from './ToastProvider';

interface SupportChatViewProps {
  role: UserRole;
  settings: AppSettings;
  onTicketsChanged?: () => void;
}

const CATEGORIES: SupportCategory[] = [
  'Payment Issue',
  'Room ID Issue',
  'Hacker Report',
  'Account Help',
  'General Query',
];

export function SupportChatView({ role, settings, onTicketsChanged }: SupportChatViewProps) {
  const { showToast } = useToast();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | SupportTicketStatus>('all');
  const [showNewForm, setShowNewForm] = useState(false);

  // New Ticket Form
  const [newCategory, setNewCategory] = useState<SupportCategory>('Payment Issue');
  const [newSubject, setNewSubject] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [newAttachment, setNewAttachment] = useState('');
  const [newAttachmentName, setNewAttachmentName] = useState('');
  const [creating, setCreating] = useState(false);

  // Reply Box
  const [replyText, setReplyText] = useState('');
  const [replyAttachment, setReplyAttachment] = useState('');
  const [replyAttachmentName, setReplyAttachmentName] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  const loadTickets = useCallback(async () => {
    try {
      const res = await api.getSupportTickets();
      setTickets(res.tickets);
      setSelectedTicketId((curr) => {
        if (curr && res.tickets.some((t) => t.id === curr)) return curr;
        return res.tickets[0]?.id ?? null;
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load support chats.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  const filteredTickets = useMemo(() => {
    if (statusFilter === 'all') return tickets;
    return tickets.filter((t) => t.status === statusFilter);
  }, [tickets, statusFilter]);

  const activeTicket = useMemo(() => {
    return tickets.find((t) => t.id === selectedTicketId) ?? filteredTickets[0] ?? null;
  }, [tickets, selectedTicketId, filteredTickets]);

  const handleAttach = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'new' | 'reply'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      if (target === 'new') {
        setNewAttachment(dataUrl);
        setNewAttachmentName(file.name);
      } else {
        setReplyAttachment(dataUrl);
        setReplyAttachmentName(file.name);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Invalid screenshot file.', 'error');
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newSubject.trim().length < 3 || newMessage.trim().length < 3) {
      showToast('Enter a subject and message (min 3 characters).', 'error');
      return;
    }
    setCreating(true);
    try {
      const res = await api.createSupportTicket({
        category: newCategory,
        subject: newSubject.trim(),
        message: newMessage.trim(),
        attachmentDataUrl: newAttachment || undefined,
      });
      setTickets((prev) => [res.ticket, ...prev]);
      setSelectedTicketId(res.ticket.id);
      setShowNewForm(false);
      setNewSubject('');
      setNewMessage('');
      setNewAttachment('');
      setNewAttachmentName('');
      showToast('Support chat started. A Support Specialist will reply shortly.', 'success');
      onTicketsChanged?.();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create ticket.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket) return;
    if (!replyText.trim()) {
      showToast('Type a message to send.', 'error');
      return;
    }
    setSendingReply(true);
    try {
      const res = await api.sendSupportMessage(activeTicket.id, {
        text: replyText.trim(),
        attachmentDataUrl: replyAttachment || undefined,
      });
      setTickets((prev) => prev.map((t) => (t.id === res.ticket.id ? res.ticket : t)));
      setReplyText('');
      setReplyAttachment('');
      setReplyAttachmentName('');
      onTicketsChanged?.();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Message failed to send.', 'error');
    } finally {
      setSendingReply(false);
    }
  };

  const handleToggleStatus = async (ticket: SupportTicket) => {
    const next: SupportTicketStatus = ticket.status === 'resolved' ? 'open' : 'resolved';
    try {
      const res = await api.updateSupportStatus(ticket.id, next);
      setTickets((prev) => prev.map((t) => (t.id === res.ticket.id ? res.ticket : t)));
      showToast(
        next === 'resolved' ? 'Ticket marked as Resolved.' : 'Ticket reopened.',
        next === 'resolved' ? 'success' : 'info'
      );
      onTicketsChanged?.();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update ticket status.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Strip */}
      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#11151E] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-white">
            {role === 'player' ? 'Chat Support & Support Specialist' : 'Support Specialist Desk'}
          </h1>
          <p className="mt-0.5 text-xs text-slate-400">
            {role === 'player'
              ? 'Message our Support Specialist for payment checks, room help, or hacker reports.'
              : 'Respond to player support queries and attach clarifications in real time.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {role === 'player' && (
            <button
              type="button"
              onClick={() => setShowNewForm((v) => !v)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-orange-500 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-400 whitespace-nowrap"
            >
              <MessageSquarePlus className="h-4 w-4" />
              <span>{showNewForm ? 'Close Form' : 'New Support Chat'}</span>
            </button>
          )}
          <a
            href={settings.telegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-4 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 whitespace-nowrap"
          >
            <Headphones className="h-4 w-4" />
            <span>{settings.supportLabel}</span>
          </a>
        </div>
      </div>

      {/* Player New Ticket Form */}
      {role === 'player' && showNewForm && (
        <form
          onSubmit={handleCreateTicket}
          className="rounded-2xl border border-orange-500/30 bg-[#11151E] p-5 space-y-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Issue Category
              </label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as SupportCategory)}
                className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Subject
              </label>
              <input
                type="text"
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
                placeholder="e.g. Deposit UTR pending or Match #48 Room Issue"
                className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Describe Your Issue
            </label>
            <textarea
              rows={3}
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="Include UTR number, match title, or suspected hacker UID..."
              className="w-full rounded-xl border border-white/10 bg-[#090B10] p-3 text-sm text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-[#090B10] px-3.5 py-2 text-xs text-slate-300 hover:border-white/30">
              <Paperclip className="h-4 w-4 text-cyan-400" />
              <span>{newAttachmentName || 'Attach Screenshot (Optional)'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleAttach(e, 'new')}
                className="sr-only"
              />
            </label>

            <button
              type="submit"
              disabled={creating}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-orange-500 px-5 py-2 text-xs font-semibold text-white hover:bg-orange-400 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{creating ? 'Sending...' : 'Start Support Chat'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Split Ticket List + Chat Thread */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left List */}
        <section className="rounded-2xl border border-white/10 bg-[#11151E] p-4 lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white">Conversations</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | SupportTicketStatus)}
              className="rounded-lg border border-white/10 bg-[#090B10] px-2.5 py-1 text-xs text-slate-300"
            >
              <option value="all">All ({tickets.length})</option>
              <option value="open">Open</option>
              <option value="in_progress">Specialist Replied</option>
              <option value="resolved">Resolved</option>
            </select>
          </div>

          {loading ? (
            <div className="py-8 text-center text-xs text-slate-400">Loading tickets...</div>
          ) : filteredTickets.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-[#090B10] p-6 text-center space-y-2">
              <p className="text-xs font-semibold text-slate-200">No support conversations</p>
              <p className="text-[11px] text-slate-400">
                {role === 'player'
                  ? 'Click "New Support Chat" above to message a Support Specialist.'
                  : 'Player support tickets will appear here.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
              {filteredTickets.map((ticket) => {
                const isSelected = activeTicket?.id === ticket.id;
                return (
                  <button
                    key={ticket.id}
                    type="button"
                    onClick={() => setSelectedTicketId(ticket.id)}
                    className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                      isSelected
                        ? 'border-orange-500/60 bg-orange-500/10'
                        : 'border-white/10 bg-[#090B10] hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-cyan-300">{ticket.category}</span>
                      <span
                        className={`font-semibold capitalize ${
                          ticket.status === 'resolved'
                            ? 'text-emerald-400'
                            : ticket.status === 'in_progress'
                              ? 'text-amber-400'
                              : 'text-orange-400'
                        }`}
                      >
                        {ticket.status === 'in_progress' ? 'Replied' : ticket.status}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-xs font-semibold text-white">
                      {ticket.subject}
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                      <span>{role === 'player' ? `${ticket.messages.length} msgs` : ticket.userIgn}</span>
                      <span>{formatMatchDateTime(ticket.updatedAt)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Live Chat Window */}
        <section className="flex flex-col rounded-2xl border border-white/10 bg-[#11151E] lg:col-span-8 min-h-[440px] max-h-[600px]">
          {!activeTicket ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <Headphones className="h-10 w-10 text-slate-600 mb-3" />
              <p className="font-display text-base font-semibold text-white">
                Select or Start a Support Conversation
              </p>
              <p className="mt-1 max-w-sm text-xs text-slate-400">
                Our Support Specialists assist with UPI deposit verification, Room ID issues, and fair-play reports.
              </p>
            </div>
          ) : (
            <>
              {/* Chat Thread Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
                <div className="min-w-0">
                  <div className="text-xs text-cyan-300">
                    {activeTicket.category} · {activeTicket.userIgn} (UID {activeTicket.userUid})
                  </div>
                  <h2 className="truncate font-display text-base font-bold text-white">
                    {activeTicket.subject}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleStatus(activeTicket)}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                    activeTicket.status === 'resolved'
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                      : 'border-white/15 bg-[#090B10] text-slate-200 hover:bg-white/5'
                  }`}
                >
                  {activeTicket.status === 'resolved' ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Resolved (Reopen)</span>
                    </>
                  ) : (
                    <>
                      <Clock className="h-3.5 w-3.5" />
                      <span>Mark Resolved</span>
                    </>
                  )}
                </button>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#090B10]/50">
                {activeTicket.messages.map((msg) => {
                  const isMine =
                    (role === 'player' && msg.senderRole === 'player') ||
                    (role !== 'player' && msg.senderRole !== 'player');
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl border px-4 py-3 text-xs leading-relaxed ${
                          msg.senderRole === 'player'
                            ? 'border-white/10 bg-[#181E2A] text-slate-100'
                            : 'border-cyan-500/30 bg-cyan-500/10 text-cyan-50'
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between gap-4 text-[11px] font-semibold text-slate-400">
                          <span className={msg.senderRole !== 'player' ? 'text-cyan-300' : 'text-amber-300'}>
                            {msg.senderName}
                          </span>
                          <span>{formatMatchDateTime(msg.createdAt)}</span>
                        </div>
                        <p className="whitespace-pre-wrap text-sm text-white">{msg.text}</p>
                        {msg.attachmentDataUrl && isSafeImageSrc(msg.attachmentDataUrl) && (
                          <button
                            type="button"
                            onClick={() => setLightboxImage(msg.attachmentDataUrl!)}
                            className="mt-2 block overflow-hidden rounded-lg border border-white/15"
                          >
                            <img
                              src={msg.attachmentDataUrl}
                              alt="Support attachment"
                              className="max-h-40 w-auto object-cover"
                            />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Reply Input */}
              <form
                onSubmit={handleSendReply}
                className="border-t border-white/10 p-3.5 flex flex-col gap-2 sm:flex-row sm:items-center"
              >
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a message to support..."
                  className="flex-1 min-h-[42px] rounded-xl border border-white/10 bg-[#090B10] px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
                />
                <div className="flex items-center gap-2">
                  <label className="inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-[#090B10] px-3 text-xs text-slate-300 hover:border-white/25">
                    <Paperclip className="h-4 w-4" />
                    <span className="ml-1.5 max-w-[90px] truncate hidden sm:inline">
                      {replyAttachmentName || 'Image'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleAttach(e, 'reply')}
                      className="sr-only"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={sendingReply}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-400 disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>{sendingReply ? 'Sending...' : 'Send'}</span>
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>

      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
        >
          <div className="max-w-xl w-full rounded-2xl border border-white/15 bg-[#11151E] p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-white">Attachment Preview</span>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img src={lightboxImage} alt="Support proof" className="max-h-[75vh] w-full rounded-xl object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}
