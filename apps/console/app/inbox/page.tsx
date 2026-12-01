'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  FileText,
  MessageSquarePlus,
  Paperclip,
  Save,
  Search,
  Send,
  User,
  X,
} from 'lucide-react';
import {
  LEAD_STATUSES,
  type ConversationDTO,
  type DeliveryStatus,
  type LeadStatus,
  type MessageDTO,
} from '@messagebridge/contracts';
import { api, fetchAuthorizedMediaBlobUrl } from '@/lib/api';
import {
  cn,
  formatDateSeparator,
  formatDateTime,
  formatTime,
  getDisplayName,
} from '@/lib/utils';
import { useConsole } from '@/components/providers/ConsoleProviders';

function AuthorizedMedia({ msg }: { msg: MessageDTO }) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!msg.mediaId) return;
    let revoked = false;
    let url: string | null = null;
    fetchAuthorizedMediaBlobUrl(msg.mediaId)
      .then((u) => {
        if (revoked) URL.revokeObjectURL(u);
        else {
          url = u;
          setBlobUrl(u);
        }
      })
      .catch(() => undefined);
    return () => {
      revoked = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [msg.mediaId]);

  if (!msg.mediaId || !blobUrl) return null;

  if (msg.messageType === 'image') {
    return (
      <img
        src={blobUrl}
        alt={msg.content || 'Media'}
        className="mb-2 max-h-64 w-auto rounded border border-slate-200 object-contain"
      />
    );
  }
  if (msg.messageType === 'video') {
    return <video controls src={blobUrl} className="mb-2 max-h-64 w-full rounded" />;
  }
  if (msg.messageType === 'audio') {
    return <audio controls src={blobUrl} className="mb-2 w-64 max-w-full" />;
  }
  return (
    <a
      href={blobUrl}
      download={msg.mediaFileName || 'attachment'}
      className="mb-2 flex items-center gap-2 rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
    >
      <FileText className="h-4 w-4 text-slate-500" />
      <span className="truncate">{msg.mediaFileName || 'Document'}</span>
      <Download className="ml-auto h-3.5 w-3.5 text-slate-400" />
    </a>
  );
}

function DeliveryText({ status }: { status: DeliveryStatus }) {
  if (status === 'read') return <span className="font-medium text-emerald-700">Read</span>;
  if (status === 'delivered') return <span className="text-slate-600">Delivered</span>;
  if (status === 'sent') return <span className="text-slate-500">Sent</span>;
  if (status === 'failed') return <span className="text-rose-600">Failed</span>;
  if (status === 'pending') return <span className="text-amber-600">Pending</span>;
  return <span className="text-slate-400">Unknown</span>;
}

function InboxContent() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { connections, demoMode } = useConsole();
  const activeConn = connections.find((c) => c.status === 'CONNECTED') || connections[0];
  const isConnected = activeConn?.status === 'CONNECTED';
  const canSendText = isConnected || demoMode;

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileShowContact, setMobileShowContact] = useState(false);
  const [search, setSearch] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [newPhone, setNewPhone] = useState('');
  const [newText, setNewText] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const p = searchParams.get('conversationId');
    if (p) setSelectedId(p);
  }, [searchParams]);

  const conversationsQuery = useQuery({
    queryKey: ['conversations', search, unreadOnly],
    queryFn: () => api.listConversations({ search: search || undefined, unreadOnly }),
  });

  const conversations = conversationsQuery.data ?? [];

  const detailQuery = useQuery({
    queryKey: ['conversation', selectedId],
    queryFn: () => api.getConversation(selectedId!),
    enabled: selectedId !== null,
  });

  useEffect(() => {
    if (selectedId && detailQuery.data && detailQuery.data.conversation.unreadCount > 0) {
      void api.markConversationRead(selectedId)
        .then(() => queryClient.invalidateQueries({ queryKey: ['conversations'] }))
        .catch(() => undefined);
    }
  }, [selectedId, detailQuery.data, queryClient]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [detailQuery.data?.messages.length, selectedId]);

  const sendMut = useMutation({
    mutationFn: async () => {
      if (!selectedId) throw new Error('Select a conversation');
      if (file) return api.sendMedia(selectedId, file, text.trim() || undefined);
      return api.sendText(selectedId, text.trim());
    },
    onMutate: () => setSendError(null),
    onSuccess: () => {
      setText('');
      setFile(null);
      queryClient.invalidateQueries({ queryKey: ['conversation', selectedId] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
    onError: (e: Error) => setSendError(e.message),
  });

  const startMut = useMutation({
    mutationFn: () =>
      api.startConversation(activeConn!.id, newPhone.trim(), newText.trim()),
    onSuccess: (res) => {
      setNewChatOpen(false);
      setNewPhone('');
      setNewText('');
      setSelectedId(res.conversation.id);
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
  });

  const activeConv = detailQuery.data?.conversation;
  const messages = detailQuery.data?.messages ?? [];

  return (
    <div className="flex h-[calc(100vh-3.5rem)] overflow-hidden lg:h-screen">
      {/* LEFT: Conversation List (hidden on mobile when a conversation is open) */}
      <aside
        className={cn(
          'flex h-full w-full flex-col border-r border-slate-200 bg-white md:w-80 md:shrink-0',
          selectedId ? 'hidden md:flex' : 'flex',
        )}
      >
        <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
          <h1 className="text-sm font-semibold text-slate-900">Inbox</h1>
          <button
            type="button"
            disabled={!isConnected}
            onClick={() => setNewChatOpen(true)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            New
          </button>
        </div>

        <div className="space-y-2 border-b border-slate-200 p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search conversations..."
              className="w-full rounded-md border border-slate-300 bg-slate-50 py-1.5 pl-8 pr-3 text-xs focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setUnreadOnly(false)}
              className={cn(
                'flex-1 rounded px-2 py-1 text-xs font-medium',
                !unreadOnly ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600',
              )}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setUnreadOnly(true)}
              className={cn(
                'flex-1 rounded px-2 py-1 text-xs font-medium',
                unreadOnly ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600',
              )}
            >
              Unread
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {conversationsQuery.isLoading ? (
            <div className="space-y-2 p-3">
              <div className="h-14 animate-pulse rounded bg-slate-100" />
              <div className="h-14 animate-pulse rounded bg-slate-100" />
            </div>
          ) : conversations.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No conversations found.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {conversations.map((conv) => (
                <li key={conv.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(conv.id);
                      setMobileShowContact(false);
                    }}
                    className={cn(
                      'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors',
                      conv.id === selectedId ? 'bg-emerald-50/70' : 'hover:bg-slate-50',
                    )}
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700">
                      {getDisplayName(conv.contact).slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-medium text-slate-900">
                          {getDisplayName(conv.contact)}
                        </span>
                        <span className="shrink-0 text-[11px] text-slate-400">
                          {formatTime(conv.lastMessageAt)}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p className="truncate text-xs text-slate-500">
                          {conv.lastMessage || 'No messages yet'}
                        </p>
                        {conv.unreadCount > 0 && (
                          <span className="rounded-full bg-emerald-700 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            {conv.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>

      {/* CENTER: Chat View */}
      {selectedId && activeConv ? (
        <>
          <section
            className={cn(
              'flex h-full min-w-0 flex-1 flex-col bg-slate-50',
              mobileShowContact ? 'hidden xl:flex' : 'flex',
            )}
          >
            <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  aria-label="Back to conversations"
                  onClick={() => setSelectedId(null)}
                  className="rounded p-1 text-slate-500 hover:bg-slate-100 md:hidden"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-semibold text-slate-900">
                    {getDisplayName(activeConv.contact)}
                  </h2>
                  <p className="truncate text-xs text-slate-500">
                    {activeConv.contact.phoneNumber || activeConv.externalId}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileShowContact(!mobileShowContact)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 xl:hidden"
              >
                <User className="h-3.5 w-3.5" />
                Contact
              </button>
            </header>

            {!canSendText && (
              <div className="flex items-center justify-between border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800">
                <span className="flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                  Provider disconnected. Sending is disabled.
                </span>
                <Link href="/connections" className="font-medium underline">
                  Connect
                </Link>
              </div>
            )}

            <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
              {messages.map((msg, idx) => {
                const dateLabel = formatDateSeparator(msg.timestamp);
                const prevLabel = idx > 0 ? formatDateSeparator(messages[idx - 1].timestamp) : '';
                const isOutbound = msg.direction === 'outbound';
                return (
                  <div key={msg.id} className="space-y-3">
                    {dateLabel !== prevLabel && (
                      <div className="flex justify-center">
                        <span className="rounded-full border border-slate-200 bg-white px-3 py-0.5 text-[11px] font-medium text-slate-500">
                          {dateLabel}
                        </span>
                      </div>
                    )}
                    <div className={cn('flex', isOutbound ? 'justify-end' : 'justify-start')}>
                      <div
                        className={cn(
                          'max-w-[82%] rounded-lg border px-3.5 py-2.5 text-sm sm:max-w-[70%]',
                          isOutbound
                            ? 'border-emerald-200 bg-emerald-50 text-slate-900'
                            : 'border-slate-200 bg-white text-slate-900',
                        )}
                      >
                        <AuthorizedMedia msg={msg} />
                        {msg.content && (
                          <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                        )}
                        <div className="mt-1.5 flex items-center justify-end gap-2 text-[11px] text-slate-400">
                          <span>{formatTime(msg.timestamp)}</span>
                          {isOutbound && (
                            <>
                              <span>·</span>
                              <DeliveryText status={msg.deliveryStatus} />
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            <div className="border-t border-slate-200 bg-white p-3 sm:p-4">
              {sendError && (
                <div className="mb-2 rounded border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs text-rose-700">
                  {sendError}
                </div>
              )}
              {file && (
                <div className="mb-2 flex items-center justify-between rounded border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
                  <span className="truncate">{file.name}</span>
                  <button type="button" onClick={() => setFile(null)}>
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              <div className="flex items-end gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setFile(f);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  aria-label="Attach media"
                  disabled={!isConnected || sendMut.isPending}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-slate-300 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  <Paperclip className="h-4 w-4" />
                </button>
                <textarea
                  rows={1}
                  value={text}
                  disabled={!canSendText || sendMut.isPending}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      if (canSendText && (text.trim() || file)) sendMut.mutate();
                    }
                  }}
                  placeholder={
                    demoMode
                      ? 'Send a local demo reply (in-memory only)...'
                      : isConnected
                        ? 'Type a message...'
                        : 'Connect provider to reply'
                  }
                  className="min-h-[40px] min-w-0 flex-1 resize-none rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none disabled:bg-slate-50"
                />
                <button
                  type="button"
                  aria-label="Send"
                  disabled={!canSendText || sendMut.isPending || (!text.trim() && !file)}
                  onClick={() => sendMut.mutate()}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md bg-emerald-700 px-4 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </div>
            </div>
          </section>

          {/* RIGHT: Contact Context Panel */}
          <ContactContextPanel
            conversation={activeConv}
            visibleOnMobile={mobileShowContact}
            onCloseMobile={() => setMobileShowContact(false)}
          />
        </>
      ) : (
        <div className="hidden flex-1 items-center justify-center bg-slate-50 p-8 text-center md:flex">
          <div className="max-w-sm space-y-1.5">
            <h2 className="text-sm font-semibold text-slate-900">Select a conversation</h2>
            <p className="text-xs text-slate-500">
              Choose a thread on the left or click New to start a conversation.
            </p>
          </div>
        </div>
      )}

      {newChatOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">New Conversation</h3>
              <button type="button" onClick={() => setNewChatOpen(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <input
                type="text"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="Phone number (e.g. +14155551234)"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                rows={3}
                value={newText}
                onChange={(e) => setNewText(e.target.value)}
                placeholder="Initial message..."
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              {startMut.isError && (
                <p className="text-xs text-rose-600">{(startMut.error as Error).message}</p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewChatOpen(false)}
                  className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={startMut.isPending || !newPhone.trim() || !newText.trim()}
                  onClick={() => startMut.mutate()}
                  className="rounded-md bg-emerald-700 px-4 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                >
                  Send
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ContactContextPanel({
  conversation,
  visibleOnMobile,
  onCloseMobile,
}: {
  conversation: ConversationDTO;
  visibleOnMobile: boolean;
  onCloseMobile: () => void;
}) {
  const queryClient = useQueryClient();
  const c = conversation.contact;

  const [customName, setCustomName] = useState(c.customName || '');
  const [email, setEmail] = useState(c.email || '');
  const [leadStatus, setLeadStatus] = useState<LeadStatus>(c.leadStatus);
  const [assignedTo, setAssignedTo] = useState(c.assignedTo || '');
  const [notes, setNotes] = useState(c.notes || '');

  useEffect(() => {
    setCustomName(c.customName || '');
    setEmail(c.email || '');
    setLeadStatus(c.leadStatus);
    setAssignedTo(c.assignedTo || '');
    setNotes(c.notes || '');
  }, [c]);

  const saveMut = useMutation({
    mutationFn: () =>
      api.updateContact(c.id, {
        customName: customName.trim() || null,
        email: email.trim() || null,
        leadStatus,
        assignedTo: assignedTo.trim() || null,
        notes: notes.trim() || null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conversation', conversation.id] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
  });

  return (
    <aside
      className={cn(
        'h-full w-full shrink-0 flex-col overflow-y-auto border-l border-slate-200 bg-white p-5 xl:flex xl:w-80',
        visibleOnMobile ? 'flex' : 'hidden',
      )}
    >
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <h3 className="text-sm font-semibold text-slate-900">Contact Context</h3>
        <button type="button" onClick={onCloseMobile} className="xl:hidden">
          <X className="h-4 w-4 text-slate-500" />
        </button>
      </div>

      <dl className="mt-4 space-y-2 border-b border-slate-200 pb-4 text-xs">
        <div className="flex justify-between gap-2">
          <dt className="text-slate-500">External ID</dt>
          <dd className="truncate font-mono text-slate-700">{c.externalId}</dd>
        </div>
        {c.alternateExternalId && (
          <div className="flex justify-between gap-2">
            <dt className="text-slate-500">Alt ID (LID)</dt>
            <dd className="truncate font-mono text-slate-700">{c.alternateExternalId}</dd>
          </div>
        )}
        <div className="flex justify-between gap-2">
          <dt className="text-slate-500">Last Activity</dt>
          <dd className="text-slate-700">{formatDateTime(conversation.lastMessageAt)}</dd>
        </div>
      </dl>

      <div className="mt-4 space-y-3">
        <div>
          <label className="block text-xs font-medium text-slate-700">Customer Name</label>
          <input
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700">Lead Status</label>
          <select
            value={leadStatus}
            onChange={(e) => setLeadStatus(e.target.value as LeadStatus)}
            className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm capitalize"
          >
            {LEAD_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700">Assigned To</label>
          <input
            type="text"
            value={assignedTo}
            onChange={(e) => setAssignedTo(e.target.value)}
            placeholder="owner@company.com"
            className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700">Notes</label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
          />
        </div>
        <button
          type="button"
          disabled={saveMut.isPending}
          onClick={() => saveMut.mutate()}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
        >
          <Save className="h-3.5 w-3.5" />
          {saveMut.isPending ? 'Saving...' : 'Save CRM Fields'}
        </button>
      </div>
    </aside>
  );
}

export default function InboxPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading inbox...</div>}>
      <InboxContent />
    </Suspense>
  );
}
