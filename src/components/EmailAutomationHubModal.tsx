import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Mail,
  Calendar,
  Send,
  Clock,
  Sparkles,
  Paperclip,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Search,
  Plus,
  Trash2,
  FileText,
  User,
  GraduationCap,
  ExternalLink,
  X,
  MessageSquare,
  ShieldCheck,
  ChevronRight,
  Flame,
  Layers,
  Inbox,
  ArrowRight,
} from 'lucide-react';
import {
  getConnectedAccounts,
  hasTokenForRole,
  googleSignIn,
  disconnectGoogleAccount,
  getAccessToken,
  ConnectedGoogleAccount,
} from '../services/googleAuth';
import {
  getUnreadEmails,
  searchEmails,
  sendEmailMessage,
  getAiEmailInsights,
  searchPCFilesForAttachment,
  getCalendarEvents,
  createCalendarMeeting,
  syncTokensToServer,
  EmailItem,
  SearchedFile,
  CalendarEvent,
} from '../services/emailCalendarClient';
import { scheduledEmailManager, ScheduledTaskClient } from '../services/scheduledEmailManager';
import { toastManager } from '../services/toastService';

interface EmailAutomationHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'inbox' | 'compose' | 'scheduled' | 'calendar' | 'insights';
}

export const EmailAutomationHubModal: React.FC<EmailAutomationHubModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'inbox',
}) => {
  const [activeTab, setActiveTab] = useState<'inbox' | 'compose' | 'scheduled' | 'calendar' | 'insights'>(initialTab);
  const [selectedAccount, setSelectedAccount] = useState<'all' | 'personal' | 'university'>('all');
  const [connectedAccounts, setConnectedAccounts] = useState<ConnectedGoogleAccount[]>([]);
  const [isSigningIn, setIsSigningIn] = useState(false);

  // Inbox state
  const [emails, setEmails] = useState<EmailItem[]>([]);
  const [isLoadingEmails, setIsLoadingEmails] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEmail, setSelectedEmail] = useState<EmailItem | null>(null);

  // AI Summary & Smart Reply state
  const [aiInsights, setAiInsights] = useState<{
    summary?: string;
    category?: string;
    urgency?: string;
    suggestedReplies?: Array<{ title: string; text: string }>;
    suggestedAction?: string;
  } | null>(null);
  const [isLoadingInsights, setIsLoadingInsights] = useState(false);

  // Compose State
  const [composeTo, setComposeTo] = useState('');
  const [composeRecipientName, setComposeRecipientName] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [composeAccount, setComposeAccount] = useState<'personal' | 'university'>('personal');
  const [attachedFiles, setAttachedFiles] = useState<SearchedFile[]>([]);
  const [isScheduling, setIsScheduling] = useState(false);
  const [scheduleDateTime, setScheduleDateTime] = useState('');
  const [autoSendAuthorized, setAutoSendAuthorized] = useState(false);
  const [isSending, setIsSending] = useState(false);

  // PC File Search State
  const [pcSearchQuery, setPcSearchQuery] = useState('');
  const [pcSearchResults, setPcSearchResults] = useState<SearchedFile[]>([]);
  const [isSearchingPC, setIsSearchingPC] = useState(false);
  const [pcSearchMessage, setPcSearchMessage] = useState('');

  // Scheduled Tasks State
  const [scheduledTasks, setScheduledTasks] = useState<ScheduledTaskClient[]>([]);
  const [overdueTasks, setOverdueTasks] = useState<ScheduledTaskClient[]>([]);
  const [isLoadingTasks, setIsLoadingTasks] = useState(false);

  // Calendar State
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [isLoadingCalendar, setIsLoadingCalendar] = useState(false);
  const [isCreatingEvent, setIsCreatingEvent] = useState(false);
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventDate, setNewEventDate] = useState('');
  const [newEventTime, setNewEventTime] = useState('');

  // Sensitive Confirmation Modal
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [confirmPendingAction, setConfirmPendingAction] = useState<(() => void) | null>(null);
  const [confirmDetails, setConfirmDetails] = useState<{
    title: string;
    recipient: string;
    subject: string;
    attachmentsCount: number;
    isScheduled?: boolean;
    scheduledTime?: string;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      refreshAccounts();
      loadScheduledTasks();
      loadCalendarEvents();
      // Sync tokens to backend
      const pToken = getAccessToken('personal');
      const uToken = getAccessToken('university');
      syncTokensToServer(pToken, uToken);
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && activeTab === 'inbox') {
      loadEmails();
    }
  }, [isOpen, activeTab, selectedAccount]);

  const refreshAccounts = () => {
    const accs = getConnectedAccounts();
    setConnectedAccounts(accs);
  };

  const handleSignIn = async (role: 'personal' | 'university') => {
    setIsSigningIn(true);
    try {
      const result = await googleSignIn(role);
      if (result) {
        toastManager.show({
          title: 'Google Connected',
          message: `${role === 'university' ? 'University' : 'Personal'} account connected successfully.`,
          type: 'success',
        });
        refreshAccounts();
        const pToken = getAccessToken('personal');
        const uToken = getAccessToken('university');
        syncTokensToServer(pToken, uToken);
        loadEmails();
      }
    } catch (err: any) {
      toastManager.show({
        title: 'Sign In Failed',
        message: err?.message || 'Could not connect Google account.',
        type: 'error',
      });
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleDisconnect = async (role: 'personal' | 'university') => {
    await disconnectGoogleAccount(role);
    refreshAccounts();
    toastManager.show({
      title: 'Account Disconnected',
      message: `${role === 'university' ? 'University' : 'Personal'} account disconnected.`,
      type: 'info',
    });
  };

  const loadEmails = async () => {
    setIsLoadingEmails(true);
    try {
      const role = selectedAccount === 'university' ? 'university' : 'personal';
      const res = await getUnreadEmails(role);
      if (res.success) {
        setEmails(res.emails);
      } else if (res.error === 'not_authenticated') {
        setEmails([]);
      } else {
        toastManager.show({ title: 'Inbox Sync', message: res.error || 'Failed to load emails', type: 'warning' });
      }
    } finally {
      setIsLoadingEmails(false);
    }
  };

  const handleSearchEmails = async () => {
    if (!searchQuery.trim()) {
      return loadEmails();
    }
    setIsLoadingEmails(true);
    try {
      const role = selectedAccount === 'university' ? 'university' : 'personal';
      const res = await searchEmails(searchQuery, role);
      if (res.success) {
        setEmails(res.emails);
      }
    } finally {
      setIsLoadingEmails(false);
    }
  };

  const handleSelectEmail = async (email: EmailItem) => {
    setSelectedEmail(email);
    setIsLoadingInsights(true);
    setAiInsights(null);
    try {
      const insights = await getAiEmailInsights(email.subject, email.sender, email.snippet);
      setAiInsights(insights);
    } finally {
      setIsLoadingInsights(false);
    }
  };

  const handleApplySmartReply = (replyText: string) => {
    if (!selectedEmail) return;
    setComposeTo(selectedEmail.senderEmail);
    setComposeSubject(`Re: ${selectedEmail.subject}`);
    setComposeBody(`Dear ${selectedEmail.senderName},\n\n${replyText}\n\nBest regards,\nHannan`);
    setComposeAccount(selectedEmail.accountRole);
    setActiveTab('compose');
  };

  // Search PC files for attachments
  const handleSearchPC = async () => {
    if (!pcSearchQuery.trim()) return;
    setIsSearchingPC(true);
    try {
      const res = await searchPCFilesForAttachment(pcSearchQuery);
      setPcSearchResults(res.files);
      setPcSearchMessage(res.recommendationMessage);
    } finally {
      setIsSearchingPC(false);
    }
  };

  const handleAddAttachment = (file: SearchedFile) => {
    if (attachedFiles.some((f) => f.path === file.path)) return;
    setAttachedFiles([...attachedFiles, file]);
    toastManager.show({
      title: 'Attachment Added',
      message: `Attached ${file.name} (${file.sizeFormatted})`,
      type: 'success',
    });
  };

  const handleRemoveAttachment = (path: string) => {
    setAttachedFiles(attachedFiles.filter((f) => f.path !== path));
  };

  // Schedule or Send Email with Mandatory Confirmation
  const handleSubmitCompose = () => {
    if (!composeTo || !composeSubject || !composeBody) {
      toastManager.show({ title: 'Missing Fields', message: 'Recipient, Subject, and Body are required.', type: 'warning' });
      return;
    }

    if (isScheduling && !scheduleDateTime) {
      toastManager.show({ title: 'Schedule Time Required', message: 'Please select a date and time.', type: 'warning' });
      return;
    }

    // Set confirmation dialog details
    setConfirmDetails({
      title: isScheduling ? 'Confirm Scheduled Email' : 'Confirm Sending Email',
      recipient: composeTo,
      subject: composeSubject,
      attachmentsCount: attachedFiles.length,
      isScheduled: isScheduling,
      scheduledTime: scheduleDateTime,
    });

    setConfirmPendingAction(() => async () => {
      setIsSending(true);
      try {
        if (isScheduling) {
          const res = await scheduledEmailManager.scheduleEmail({
            recipient: composeTo,
            recipientName: composeRecipientName || composeTo.split('@')[0],
            subject: composeSubject,
            body: composeBody,
            account: composeAccount,
            scheduledTime: scheduleDateTime,
            attachments: attachedFiles.map((f) => f.path),
            autoSendAuthorized,
          });

          if (res.success) {
            toastManager.show({
              title: 'Email Scheduled',
              message: `Scheduled to send at ${new Date(scheduleDateTime).toLocaleString()}`,
              type: 'success',
            });
            resetCompose();
            loadScheduledTasks();
            setActiveTab('scheduled');
          } else {
            throw new Error(res.error || 'Failed to schedule');
          }
        } else {
          const res = await sendEmailMessage({
            to: composeTo,
            subject: composeSubject,
            body: composeBody,
            account: composeAccount,
            attachmentFilePaths: attachedFiles.map((f) => f.path),
            confirmed: true,
          });

          if (res.success) {
            toastManager.show({
              title: 'Email Dispatched',
              message: `Email successfully sent to ${composeTo}!`,
              type: 'success',
            });
            resetCompose();
          } else {
            throw new Error(res.error || 'Failed to send email');
          }
        }
      } catch (err: any) {
        toastManager.show({ title: 'Send Error', message: err.message, type: 'error' });
      } finally {
        setIsSending(false);
        setShowConfirmModal(false);
      }
    });

    setShowConfirmModal(true);
  };

  const resetCompose = () => {
    setComposeTo('');
    setComposeRecipientName('');
    setComposeSubject('');
    setComposeBody('');
    setAttachedFiles([]);
    setIsScheduling(false);
    setScheduleDateTime('');
    setAutoSendAuthorized(false);
  };

  const loadScheduledTasks = async () => {
    setIsLoadingTasks(true);
    try {
      const data = await scheduledEmailManager.fetchTasks();
      setScheduledTasks(data.pendingTasks);
      setOverdueTasks(data.overdueTasks);
    } finally {
      setIsLoadingTasks(false);
    }
  };

  const handleExecuteOverdueTask = async (task: ScheduledTaskClient) => {
    const token = getAccessToken(task.account);
    const res = await scheduledEmailManager.executeTask(task.id, token || undefined);
    if (res.success) {
      toastManager.show({ title: 'Overdue Task Executed', message: res.message, type: 'success' });
      loadScheduledTasks();
    } else {
      toastManager.show({ title: 'Execution Failed', message: res.message, type: 'error' });
    }
  };

  const loadCalendarEvents = async () => {
    setIsLoadingCalendar(true);
    try {
      const res = await getCalendarEvents();
      if (res.success) {
        setCalendarEvents(res.events);
      }
    } finally {
      setIsLoadingCalendar(false);
    }
  };

  const handleCreateCalendarEvent = async () => {
    if (!newEventTitle || !newEventDate || !newEventTime) {
      toastManager.show({ title: 'Fields Required', message: 'Title, Date, and Time are required.', type: 'warning' });
      return;
    }

    const startIso = `${newEventDate}T${newEventTime}:00Z`;
    // default 45 mins
    const endDate = new Date(new Date(startIso).getTime() + 45 * 60000);
    const endIso = endDate.toISOString();

    const res = await createCalendarMeeting({
      summary: newEventTitle,
      startDateTime: startIso,
      endDateTime: endIso,
    });

    if (res.success) {
      toastManager.show({ title: 'Calendar Event Created', message: newEventTitle, type: 'success' });
      setIsCreatingEvent(false);
      setNewEventTitle('');
      loadCalendarEvents();
    } else {
      toastManager.show({ title: 'Calendar Error', message: res.error || 'Failed to create event', type: 'error' });
    }
  };

  const hasPersonal = hasTokenForRole('personal');
  const hasUniversity = hasTokenForRole('university');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md overflow-hidden animate-fadeIn">
      <div className="relative w-full max-w-6xl h-[92vh] max-h-[850px] bg-[#0c0e14] border border-white/10 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-white/90">
        {/* Header Bar */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-gradient-to-br from-red-500/20 to-amber-500/20 border border-red-500/30 text-red-400">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold tracking-wide text-white">AI Email & Calendar Suite</h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-medium bg-red-500/20 text-red-300 border border-red-500/30">
                  Zero-Open Intelligence
                </span>
              </div>
              <p className="text-xs text-white/50">Personal & University Gmail Automation • Attachment AI • Calendar Sync</p>
            </div>
          </div>

          {/* Account Status Badges */}
          <div className="hidden md:flex items-center gap-2">
            <div
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-mono transition-all ${
                hasPersonal
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-white/[0.04] border-white/10 text-white/50'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>Personal: {hasPersonal ? 'Connected' : 'Not Connected'}</span>
            </div>

            <div
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-mono transition-all ${
                hasUniversity
                  ? 'bg-purple-500/10 border-purple-500/30 text-purple-300'
                  : 'bg-white/[0.04] border-white/10 text-white/50'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>University: {hasUniversity ? 'Connected' : 'Not Connected'}</span>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/60 hover:text-white transition-colors ml-2"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Overdue Task Banner (Matches user's exact specification) */}
        {overdueTasks.length > 0 && (
          <div className="bg-amber-500/15 border-b border-amber-500/30 px-5 py-2.5 flex items-center justify-between text-xs text-amber-200 animate-pulse">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0" />
              <span>
                <strong>Overdue Scheduled Task:</strong> You asked me to send{' '}
                <strong>{overdueTasks[0].recipientName || overdueTasks[0].recipient}</strong> the "
                {overdueTasks[0].subject}" at{' '}
                {new Date(overdueTasks[0].scheduledTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.
                It is now overdue. Should I send it?
              </span>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                onClick={() => handleExecuteOverdueTask(overdueTasks[0])}
                className="px-3 py-1 bg-amber-500 text-black font-semibold rounded-lg hover:bg-amber-400 transition-colors shadow-sm"
              >
                Send Now
              </button>
              <button
                onClick={() => scheduledEmailManager.deleteTask(overdueTasks[0].id).then(loadScheduledTasks)}
                className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white/80 rounded-lg transition-colors"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Tab Navigation */}
        <div className="flex items-center justify-between px-5 border-b border-white/10 bg-white/[0.01]">
          <div className="flex items-center gap-1">
            <button
              onClick={() => setActiveTab('inbox')}
              className={`flex items-center gap-2 px-4 py-3 text-xs font-medium border-b-2 transition-all ${
                activeTab === 'inbox'
                  ? 'border-red-500 text-red-400 font-semibold'
                  : 'border-transparent text-white/60 hover:text-white'
              }`}
            >
              <Inbox className="w-3.5 h-3.5" />
              <span>Inbox Intelligence</span>
              {emails.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-red-500 text-white font-mono font-bold">
                  {emails.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('compose')}
              className={`flex items-center gap-2 px-4 py-3 text-xs font-medium border-b-2 transition-all ${
                activeTab === 'compose'
                  ? 'border-red-500 text-red-400 font-semibold'
                  : 'border-transparent text-white/60 hover:text-white'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>Compose & Attachment AI</span>
            </button>

            <button
              onClick={() => setActiveTab('scheduled')}
              className={`flex items-center gap-2 px-4 py-3 text-xs font-medium border-b-2 transition-all ${
                activeTab === 'scheduled'
                  ? 'border-red-500 text-red-400 font-semibold'
                  : 'border-transparent text-white/60 hover:text-white'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Scheduled Queue</span>
              {scheduledTasks.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-white/20 text-white font-mono font-bold">
                  {scheduledTasks.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('calendar')}
              className={`flex items-center gap-2 px-4 py-3 text-xs font-medium border-b-2 transition-all ${
                activeTab === 'calendar'
                  ? 'border-red-500 text-red-400 font-semibold'
                  : 'border-transparent text-white/60 hover:text-white'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Google Calendar</span>
            </button>
          </div>

          {/* Account Filter Pill */}
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-white/40 text-[11px]">View:</span>
            <div className="flex bg-white/[0.05] p-0.5 rounded-lg border border-white/10">
              <button
                onClick={() => setSelectedAccount('all')}
                className={`px-2.5 py-1 rounded text-[11px] font-medium transition-all ${
                  selectedAccount === 'all' ? 'bg-white/20 text-white' : 'text-white/50 hover:text-white'
                }`}
              >
                All
              </button>
              <button
                onClick={() => setSelectedAccount('personal')}
                className={`px-2.5 py-1 rounded text-[11px] font-medium transition-all ${
                  selectedAccount === 'personal' ? 'bg-emerald-500/25 text-emerald-300' : 'text-white/50 hover:text-white'
                }`}
              >
                Personal
              </button>
              <button
                onClick={() => setSelectedAccount('university')}
                className={`px-2.5 py-1 rounded text-[11px] font-medium transition-all ${
                  selectedAccount === 'university' ? 'bg-purple-500/25 text-purple-300' : 'text-white/50 hover:text-white'
                }`}
              >
                University
              </button>
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-hidden p-4">
          {/* TAB 1: INBOX INTELLIGENCE */}
          {activeTab === 'inbox' && (
            <div className="h-full grid grid-cols-1 md:grid-cols-12 gap-4 overflow-hidden">
              {/* Left Column: Email List */}
              <div className="md:col-span-5 flex flex-col h-full bg-white/[0.02] border border-white/10 rounded-xl overflow-hidden">
                <div className="p-3 border-b border-white/10 flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-white/40 absolute left-2.5 top-2.5" />
                    <input
                      type="text"
                      placeholder="Search inbox or query..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSearchEmails()}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-white/30 focus:outline-none focus:border-red-500/50"
                    />
                  </div>
                  <button
                    onClick={loadEmails}
                    disabled={isLoadingEmails}
                    className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/10 text-white/70 transition-colors"
                    title="Refresh unread emails"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingEmails ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                {/* Email List Scrollable */}
                <div className="flex-1 overflow-y-auto divide-y divide-white/5 p-2 space-y-1">
                  {isLoadingEmails ? (
                    <div className="flex flex-col items-center justify-center h-48 text-white/40 text-xs">
                      <RefreshCw className="w-5 h-5 animate-spin mb-2 text-red-400" />
                      Scanning incoming mailboxes...
                    </div>
                  ) : emails.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-56 text-center px-4">
                      <Inbox className="w-8 h-8 text-white/20 mb-2" />
                      <p className="text-xs text-white/60 font-medium">No Unread Emails</p>
                      <p className="text-[11px] text-white/40 mt-1 max-w-[240px]">
                        Your inbox is completely clear! Sign in with your accounts or hit refresh to check for new mail.
                      </p>
                      {(!hasPersonal || !hasUniversity) && (
                        <div className="mt-4 flex flex-col gap-2 w-full max-w-[220px]">
                          {!hasPersonal && (
                            <button
                              onClick={() => handleSignIn('personal')}
                              disabled={isSigningIn}
                              className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 text-xs font-medium flex items-center justify-center gap-1.5"
                            >
                              <User className="w-3.5 h-3.5" />
                              Connect Personal Gmail
                            </button>
                          )}
                          {!hasUniversity && (
                            <button
                              onClick={() => handleSignIn('university')}
                              disabled={isSigningIn}
                              className="px-3 py-1.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/30 text-xs font-medium flex items-center justify-center gap-1.5"
                            >
                              <GraduationCap className="w-3.5 h-3.5" />
                              Connect University Email
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    emails.map((email) => {
                      const isSelected = selectedEmail?.id === email.id;
                      return (
                        <div
                          key={email.id}
                          onClick={() => handleSelectEmail(email)}
                          className={`p-2.5 rounded-lg cursor-pointer transition-all border ${
                            isSelected
                              ? 'bg-red-500/10 border-red-500/40 shadow-sm'
                              : 'bg-white/[0.01] hover:bg-white/[0.04] border-transparent'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2 mb-1">
                            <span className="text-xs font-semibold text-white truncate max-w-[170px]">
                              {email.senderName}
                            </span>
                            <span className="text-[10px] font-mono text-white/40 flex-shrink-0">
                              {new Date(email.date).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                            </span>
                          </div>

                          <div className="text-xs text-white/90 font-medium truncate mb-1">{email.subject}</div>
                          <div className="text-[11px] text-white/50 line-clamp-2 leading-relaxed">{email.snippet}</div>

                          <div className="flex items-center gap-1.5 mt-2">
                            <span
                              className={`text-[9px] font-mono font-semibold px-1.5 py-0.2 rounded border ${
                                email.accountRole === 'university'
                                  ? 'bg-purple-500/20 text-purple-300 border-purple-500/30'
                                  : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                              }`}
                            >
                              {email.accountRole}
                            </span>
                            {email.urgency === 'Urgent' && (
                              <span className="text-[9px] font-mono font-semibold px-1.5 py-0.2 rounded bg-red-500/20 text-red-300 border border-red-500/30 flex items-center gap-0.5">
                                <Flame className="w-2.5 h-2.5 text-red-400" /> Urgent
                              </span>
                            )}
                            {email.category && (
                              <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-white/[0.05] text-white/60">
                                {email.category}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Right Column: AI Executive Briefing & Actions */}
              <div className="md:col-span-7 flex flex-col h-full bg-white/[0.02] border border-white/10 rounded-xl p-4 overflow-y-auto">
                {selectedEmail ? (
                  <div className="space-y-4">
                    {/* Email Header */}
                    <div className="border-b border-white/10 pb-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-base font-semibold text-white">{selectedEmail.subject}</h3>
                          <div className="text-xs text-white/60 mt-1">
                            From: <span className="text-white/90">{selectedEmail.sender}</span>
                          </div>
                          <div className="text-[11px] font-mono text-white/40 mt-0.5">
                            Date: {new Date(selectedEmail.date).toLocaleString()}
                          </div>
                        </div>
                        <span
                          className={`text-xs font-mono px-2.5 py-1 rounded-full border ${
                            selectedEmail.accountRole === 'university'
                              ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                              : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                          }`}
                        >
                          {selectedEmail.accountRole.toUpperCase()}
                        </span>
                      </div>
                    </div>

                    {/* AI Executive Summary Card */}
                    <div className="bg-gradient-to-br from-red-500/10 via-white/[0.02] to-amber-500/10 border border-red-500/20 rounded-xl p-3.5 shadow-sm">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-red-300 mb-2">
                        <Sparkles className="w-3.5 h-3.5 text-red-400" />
                        <span>AI Executive Summary (Zero-Open Briefing)</span>
                      </div>
                      {isLoadingInsights ? (
                        <div className="flex items-center gap-2 text-xs text-white/50 py-2">
                          <RefreshCw className="w-3.5 h-3.5 animate-spin text-red-400" />
                          Synthesizing intelligence digest...
                        </div>
                      ) : (
                        <div>
                          <p className="text-xs text-white/90 leading-relaxed font-medium">
                            {aiInsights?.summary || selectedEmail.snippet}
                          </p>
                          {aiInsights?.suggestedAction && (
                            <div className="mt-2.5 flex items-center gap-2 text-[11px] bg-white/[0.04] p-2 rounded-lg border border-white/5 text-amber-200">
                              <span className="font-semibold text-amber-300">Recommended Action:</span>
                              <span>{aiInsights.suggestedAction}</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Smart Reply Suggestions */}
                    {aiInsights?.suggestedReplies && aiInsights.suggestedReplies.length > 0 && (
                      <div>
                        <span className="text-xs font-medium text-white/70 block mb-2">
                          1-Click AI Smart Replies:
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {aiInsights.suggestedReplies.map((reply, i) => (
                            <button
                              key={i}
                              onClick={() => handleApplySmartReply(reply.text)}
                              className="p-2.5 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 text-left transition-all group"
                            >
                              <div className="text-[11px] font-semibold text-red-300 group-hover:text-red-200 mb-1">
                                {reply.title}
                              </div>
                              <div className="text-[10px] text-white/60 line-clamp-2">{reply.text}</div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Email Snippet / Content Preview */}
                    <div>
                      <span className="text-xs font-medium text-white/70 block mb-1.5">Original Message Snippet:</span>
                      <div className="bg-black/30 p-3 rounded-lg border border-white/5 text-xs text-white/80 leading-relaxed font-mono whitespace-pre-wrap">
                        {selectedEmail.snippet}
                      </div>
                    </div>

                    {/* Action Bar */}
                    <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                      <button
                        onClick={() => {
                          setComposeTo(selectedEmail.senderEmail);
                          setComposeSubject(`Re: ${selectedEmail.subject}`);
                          setComposeBody(`\n\n--- On ${selectedEmail.date}, ${selectedEmail.sender} wrote:\n>${selectedEmail.snippet}`);
                          setComposeAccount(selectedEmail.accountRole);
                          setActiveTab('compose');
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500 hover:bg-red-600 text-white rounded-lg text-xs font-semibold transition-colors"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Reply to Email
                      </button>

                      <button
                        onClick={() => {
                          setNewEventTitle(`Meeting: ${selectedEmail.subject}`);
                          const today = new Date().toISOString().split('T')[0];
                          setNewEventDate(today);
                          setNewEventTime('11:00');
                          setActiveTab('calendar');
                          setIsCreatingEvent(true);
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-white/[0.05] hover:bg-white/[0.1] text-white/90 border border-white/10 rounded-lg text-xs font-medium transition-colors"
                      >
                        <Calendar className="w-3.5 h-3.5 text-cyan-400" />
                        Create Calendar Event
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-white/40 text-center">
                    <Mail className="w-10 h-10 mb-2 opacity-30" />
                    <p className="text-xs font-medium">Select an email to view AI Summary & Smart Replies</p>
                    <p className="text-[11px] text-white/30 max-w-sm mt-1">
                      Emails are read without marking as read or opening them, preserving your inbox unread state.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: COMPOSE & ATTACHMENT INTELLIGENCE */}
          {activeTab === 'compose' && (
            <div className="h-full grid grid-cols-1 md:grid-cols-12 gap-4 overflow-hidden">
              {/* Left Column: Email Composer */}
              <div className="md:col-span-7 flex flex-col h-full bg-white/[0.02] border border-white/10 rounded-xl p-4 overflow-y-auto space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Send className="w-4 h-4 text-red-400" />
                    New Email Dispatch
                  </h3>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-white/50">Send from:</span>
                    <select
                      value={composeAccount}
                      onChange={(e) => setComposeAccount(e.target.value as any)}
                      className="bg-white/[0.05] border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none"
                    >
                      <option value="personal">Personal Account</option>
                      <option value="university">University Account</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="email"
                      placeholder="Recipient Email (e.g. ahmed@example.com)"
                      value={composeTo}
                      onChange={(e) => setComposeTo(e.target.value)}
                      className="flex-1 bg-white/[0.04] border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white placeholder-white/30 focus:outline-none focus:border-red-500/50"
                    />
                    <input
                      type="text"
                      placeholder="Contact Name (e.g. Ahmed)"
                      value={composeRecipientName}
                      onChange={(e) => setComposeRecipientName(e.target.value)}
                      className="w-36 bg-white/[0.04] border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white placeholder-white/30 focus:outline-none focus:border-red-500/50"
                    />
                  </div>

                  <input
                    type="text"
                    placeholder="Subject Line (e.g. Updated Resume / Final Year Project Report)"
                    value={composeSubject}
                    onChange={(e) => setComposeSubject(e.target.value)}
                    className="w-full bg-white/[0.04] border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white placeholder-white/30 focus:outline-none focus:border-red-500/50 font-medium"
                  />

                  <textarea
                    rows={8}
                    placeholder="Type email body or let Ultron dictate..."
                    value={composeBody}
                    onChange={(e) => setComposeBody(e.target.value)}
                    className="w-full bg-white/[0.04] border border-white/10 rounded-lg p-3 text-xs text-white placeholder-white/30 focus:outline-none focus:border-red-500/50 leading-relaxed font-sans"
                  />
                </div>

                {/* Attached Files List */}
                {attachedFiles.length > 0 && (
                  <div>
                    <span className="text-[11px] font-medium text-white/60 block mb-1">Attached Files from PC:</span>
                    <div className="flex flex-wrap gap-2">
                      {attachedFiles.map((file) => (
                        <div
                          key={file.path}
                          className="flex items-center gap-1.5 bg-red-500/10 border border-red-500/30 px-2.5 py-1 rounded-lg text-xs text-red-200"
                        >
                          <Paperclip className="w-3 h-3 text-red-400" />
                          <span className="font-medium truncate max-w-[180px]">{file.name}</span>
                          <span className="text-[10px] text-white/50">({file.sizeFormatted})</span>
                          <button
                            onClick={() => handleRemoveAttachment(file.path)}
                            className="text-white/40 hover:text-white ml-1"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Scheduling & Auto-send Options */}
                <div className="bg-white/[0.02] border border-white/10 rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-xs font-medium text-white/80 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isScheduling}
                        onChange={(e) => setIsScheduling(e.target.checked)}
                        className="rounded border-white/20 text-red-500 focus:ring-0"
                      />
                      <span>Schedule for Later (e.g. Tomorrow 10 AM)</span>
                    </label>

                    {isScheduling && (
                      <input
                        type="datetime-local"
                        value={scheduleDateTime}
                        onChange={(e) => setScheduleDateTime(e.target.value)}
                        className="bg-white/[0.05] border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none"
                      />
                    )}
                  </div>

                  {isScheduling && (
                    <label className="flex items-center gap-2 text-xs text-white/70 cursor-pointer pt-1 border-t border-white/5">
                      <input
                        type="checkbox"
                        checked={autoSendAuthorized}
                        onChange={(e) => setAutoSendAuthorized(e.target.checked)}
                        className="rounded border-white/20 text-red-500 focus:ring-0"
                      />
                      <span>
                        Authorize Automatic Send (Dispatches on due time without confirmation, even if PC was restarted)
                      </span>
                    </label>
                  )}
                </div>

                {/* Submit Action Button */}
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    onClick={handleSubmitCompose}
                    disabled={isSending}
                    className="flex items-center gap-2 px-5 py-2 bg-gradient-to-r from-red-500 to-amber-500 hover:from-red-600 hover:to-amber-600 text-white rounded-xl text-xs font-semibold shadow-lg shadow-red-500/20 active:scale-95 transition-all"
                  >
                    {isSending ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        Dispatching...
                      </>
                    ) : isScheduling ? (
                      <>
                        <Clock className="w-3.5 h-3.5" />
                        Schedule Email Task
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        Review & Send Email
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Right Column: Intelligent PC Attachment Searcher */}
              <div className="md:col-span-5 flex flex-col h-full bg-white/[0.02] border border-white/10 rounded-xl p-4 overflow-hidden">
                <div className="flex items-center gap-2 text-xs font-semibold text-white mb-2">
                  <Paperclip className="w-4 h-4 text-amber-400" />
                  <span>PC File & Attachment Intelligence</span>
                </div>
                <p className="text-[11px] text-white/50 mb-3">
                  Search your entire computer for resumes, CVs, reports, and assignments. Ultron identifies the latest
                  version automatically.
                </p>

                {/* Search Bar */}
                <div className="flex gap-1.5 mb-3">
                  <input
                    type="text"
                    placeholder="Search PC (e.g. 'resume', 'cv', 'report')..."
                    value={pcSearchQuery}
                    onChange={(e) => setPcSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearchPC()}
                    className="flex-1 bg-white/[0.04] border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white placeholder-white/30 focus:outline-none focus:border-amber-500/50"
                  />
                  <button
                    onClick={handleSearchPC}
                    disabled={isSearchingPC}
                    className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-black font-semibold rounded-lg text-xs transition-colors flex items-center gap-1"
                  >
                    {isSearchingPC ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                    Find
                  </button>
                </div>

                {pcSearchMessage && (
                  <div className="text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-lg p-2 mb-3">
                    {pcSearchMessage}
                  </div>
                )}

                {/* Search Results List */}
                <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                  {pcSearchResults.map((file) => {
                    const isAttached = attachedFiles.some((f) => f.path === file.path);
                    return (
                      <div
                        key={file.path}
                        className={`p-2.5 rounded-lg border text-left transition-all ${
                          file.isLatestCandidate
                            ? 'bg-amber-500/10 border-amber-500/30'
                            : 'bg-white/[0.01] hover:bg-white/[0.04] border-white/5'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <FileText className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
                            <span className="text-xs font-semibold text-white truncate">{file.name}</span>
                          </div>
                          {file.isLatestCandidate && (
                            <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-amber-500 text-black font-bold flex-shrink-0">
                              LATEST VERSION
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between text-[10px] text-white/50 mt-1">
                          <span>{file.sizeFormatted}</span>
                          <span>Updated: {file.lastModifiedFormatted}</span>
                        </div>

                        <div className="mt-2 flex items-center justify-between">
                          <span className="text-[9px] font-mono text-white/30 truncate max-w-[180px]">
                            {file.directory}
                          </span>
                          <button
                            onClick={() => (isAttached ? handleRemoveAttachment(file.path) : handleAddAttachment(file))}
                            className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                              isAttached
                                ? 'bg-red-500/20 text-red-300 hover:bg-red-500/30'
                                : 'bg-white/10 hover:bg-white/20 text-white'
                            }`}
                          >
                            {isAttached ? 'Remove' : 'Attach'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: SCHEDULED QUEUE & OVERDUE RECOVERY */}
          {activeTab === 'scheduled' && (
            <div className="h-full flex flex-col space-y-4 overflow-y-auto">
              {/* Overdue Section */}
              {overdueTasks.length > 0 && (
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-amber-300 mb-2">
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                    <span>Overdue / Missed Scheduled Tasks (PC was offline during scheduled time)</span>
                  </div>
                  <div className="space-y-2">
                    {overdueTasks.map((t) => (
                      <div
                        key={t.id}
                        className="bg-black/40 border border-amber-500/20 p-3 rounded-lg flex items-center justify-between"
                      >
                        <div>
                          <div className="text-xs font-semibold text-white">
                            To: {t.recipientName || t.recipient} — "{t.subject}"
                          </div>
                          <div className="text-[11px] text-amber-200 mt-0.5">
                            Scheduled for: {new Date(t.scheduledTime).toLocaleString()} (OVERDUE)
                          </div>
                          <div className="text-[10px] text-white/50 mt-1">
                            Account: {t.account} • Auto-Send: {t.autoSendAuthorized ? 'Authorized' : 'Requires Approval'}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleExecuteOverdueTask(t)}
                            className="px-3 py-1.5 bg-amber-500 text-black font-semibold rounded-lg text-xs hover:bg-amber-400 transition-colors"
                          >
                            Send Now
                          </button>
                          <button
                            onClick={() => scheduledEmailManager.deleteTask(t.id).then(loadScheduledTasks)}
                            className="p-1.5 text-white/40 hover:text-white transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Pending Queue Section */}
              <div className="flex-1 bg-white/[0.02] border border-white/10 rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <Clock className="w-4 h-4 text-red-400" />
                    <span>Pending Scheduled Emails</span>
                  </div>
                  <button
                    onClick={loadScheduledTasks}
                    className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/10 text-white/70"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingTasks ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                {scheduledTasks.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-48 text-white/40 text-xs">
                    <Clock className="w-8 h-8 opacity-20 mb-2" />
                    No scheduled emails pending in the queue.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {scheduledTasks.map((t) => (
                      <div
                        key={t.id}
                        className="bg-white/[0.03] border border-white/5 p-3 rounded-lg flex items-center justify-between"
                      >
                        <div>
                          <div className="text-xs font-semibold text-white">
                            To: {t.recipientName || t.recipient} — "{t.subject}"
                          </div>
                          <div className="text-[11px] text-white/60 mt-0.5">
                            Scheduled: {new Date(t.scheduledTime).toLocaleString()}
                          </div>
                          <div className="text-[10px] text-white/40 mt-1">
                            Account: {t.account} • {t.attachments.length} attachment(s)
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleExecuteOverdueTask(t)}
                            className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white rounded text-xs transition-colors"
                          >
                            Send Early
                          </button>
                          <button
                            onClick={() => scheduledEmailManager.deleteTask(t.id).then(loadScheduledTasks)}
                            className="p-1.5 text-white/40 hover:text-white"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: GOOGLE CALENDAR */}
          {activeTab === 'calendar' && (
            <div className="h-full flex flex-col space-y-4 overflow-y-auto">
              <div className="flex items-center justify-between bg-white/[0.02] border border-white/10 rounded-xl p-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Calendar className="w-4 h-4 text-cyan-400" />
                  <span>Google Calendar Sync</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setIsCreatingEvent(!isCreatingEvent)}
                    className="flex items-center gap-1 px-3 py-1 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/30 rounded-lg text-xs font-medium transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    New Event
                  </button>
                  <button
                    onClick={loadCalendarEvents}
                    className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/10 text-white/70"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingCalendar ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {/* Event Creation Form */}
              {isCreatingEvent && (
                <div className="bg-cyan-500/10 border border-cyan-500/30 rounded-xl p-4 space-y-3">
                  <h4 className="text-xs font-semibold text-cyan-200">Create New Google Calendar Meeting / Deadline</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="Event Title (e.g. Project Review Meeting)"
                      value={newEventTitle}
                      onChange={(e) => setNewEventTitle(e.target.value)}
                      className="bg-white/[0.05] border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white placeholder-white/30 focus:outline-none"
                    />
                    <input
                      type="date"
                      value={newEventDate}
                      onChange={(e) => setNewEventDate(e.target.value)}
                      className="bg-white/[0.05] border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none"
                    />
                    <input
                      type="time"
                      value={newEventTime}
                      onChange={(e) => setNewEventTime(e.target.value)}
                      className="bg-white/[0.05] border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => setIsCreatingEvent(false)}
                      className="px-3 py-1 text-xs text-white/60 hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleCreateCalendarEvent}
                      className="px-4 py-1 bg-cyan-500 hover:bg-cyan-600 text-black font-semibold rounded-lg text-xs transition-colors"
                    >
                      Create Event
                    </button>
                  </div>
                </div>
              )}

              {/* Events List */}
              <div className="space-y-2">
                {calendarEvents.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-48 text-white/40 text-xs">
                    <Calendar className="w-8 h-8 opacity-20 mb-2" />
                    No upcoming calendar events scheduled.
                  </div>
                ) : (
                  calendarEvents.map((evt) => (
                    <div
                      key={evt.id}
                      className="bg-white/[0.02] border border-white/5 p-3 rounded-xl flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-cyan-500/20 text-cyan-300">
                          <Calendar className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-white">{evt.summary}</div>
                          <div className="text-[11px] text-white/50">
                            {evt.start.dateTime
                              ? new Date(evt.start.dateTime).toLocaleString([], {
                                  dateStyle: 'medium',
                                  timeStyle: 'short',
                                })
                              : evt.start.date}
                          </div>
                        </div>
                      </div>
                      {evt.htmlLink && (
                        <a
                          href={evt.htmlLink}
                          target="_blank"
                          rel="noreferrer"
                          className="text-white/40 hover:text-white p-1"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sensitive Action Confirmation Dialog (Mandatory per Google Workspace Skill) */}
        {showConfirmModal && confirmDetails && (
          <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
            <div className="bg-[#121520] border border-red-500/40 rounded-2xl max-w-md w-full p-5 shadow-2xl text-left">
              <div className="flex items-center gap-2 text-red-400 font-semibold text-sm mb-3">
                <ShieldCheck className="w-5 h-5 text-red-400" />
                <span>{confirmDetails.title}</span>
              </div>

              <p className="text-xs text-white/70 leading-relaxed mb-4">
                You are about to dispatch an action through Google Workspace APIs. Please verify the transmission details
                before confirming:
              </p>

              <div className="bg-black/40 border border-white/10 rounded-xl p-3 text-xs space-y-1.5 mb-4">
                <div>
                  <span className="text-white/40">Recipient:</span>{' '}
                  <span className="text-white font-medium">{confirmDetails.recipient}</span>
                </div>
                <div>
                  <span className="text-white/40">Subject:</span>{' '}
                  <span className="text-white font-medium">{confirmDetails.subject}</span>
                </div>
                {confirmDetails.attachmentsCount > 0 && (
                  <div>
                    <span className="text-white/40">Attachments:</span>{' '}
                    <span className="text-amber-300 font-medium">{confirmDetails.attachmentsCount} file(s) attached from PC</span>
                  </div>
                )}
                {confirmDetails.isScheduled && (
                  <div>
                    <span className="text-white/40">Scheduled Time:</span>{' '}
                    <span className="text-cyan-300 font-medium">{confirmDetails.scheduledTime}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5">
                <button
                  onClick={() => setShowConfirmModal(false)}
                  className="px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white/70 text-xs font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() => confirmPendingAction && confirmPendingAction()}
                  className="px-4 py-1.5 rounded-xl bg-red-500 hover:bg-red-600 text-white text-xs font-semibold transition-colors shadow-md shadow-red-500/20"
                >
                  Confirm & Send
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
