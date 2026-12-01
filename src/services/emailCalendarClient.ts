import { getAccessToken } from './googleAuth';

export interface EmailItem {
  id: string;
  threadId: string;
  sender: string;
  senderName: string;
  senderEmail: string;
  recipient: string;
  subject: string;
  date: string;
  snippet: string;
  isUnread: boolean;
  hasAttachments: boolean;
  accountRole: 'personal' | 'university';
  labels: string[];
  category?: 'Personal' | 'University' | 'Work' | 'Urgent' | 'Newsletter' | 'Spam';
  urgency?: 'Urgent' | 'High' | 'Normal' | 'Low';
  aiSummary?: string;
  suggestedAction?: string;
}

export interface SearchedFile {
  name: string;
  path: string;
  sizeBytes: number;
  sizeFormatted: string;
  lastModifiedMs: number;
  lastModifiedFormatted: string;
  extension: string;
  directory: string;
  relevanceScore: number;
  isLatestCandidate: boolean;
  versionClue?: string;
}

export interface CalendarEvent {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  start: { dateTime?: string; date?: string };
  end: { dateTime?: string; date?: string };
  htmlLink?: string;
  attendees?: Array<{ email: string; displayName?: string }>;
}

export async function syncTokensToServer(personalToken?: string | null, universityToken?: string | null) {
  try {
    await fetch('/api/email/sync-tokens', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ personalToken, universityToken }),
    });
  } catch (err) {
    console.warn('[SYNC_TOKENS_WARN]', err);
  }
}

export async function getUnreadEmails(accountRole: 'personal' | 'university' = 'personal'): Promise<{
  success: boolean;
  emails: EmailItem[];
  error?: string;
}> {
  const token = getAccessToken(accountRole);
  if (!token) {
    return { success: false, emails: [], error: 'not_authenticated' };
  }

  try {
    const res = await fetch('/api/email/unread', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ account: accountRole, maxResults: 15 }),
    });

    return await res.json();
  } catch (err: any) {
    return { success: false, emails: [], error: err.message };
  }
}

export async function searchEmails(
  query: string,
  accountRole: 'personal' | 'university' = 'personal'
): Promise<{ success: boolean; emails: EmailItem[]; error?: string }> {
  const token = getAccessToken(accountRole);
  if (!token) {
    return { success: false, emails: [], error: 'not_authenticated' };
  }

  try {
    const res = await fetch('/api/email/search', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ query, account: accountRole, maxResults: 20 }),
    });

    return await res.json();
  } catch (err: any) {
    return { success: false, emails: [], error: err.message };
  }
}

export async function getEmailDetails(messageId: string): Promise<{
  success: boolean;
  email?: any;
  error?: string;
}> {
  const token = getAccessToken('personal') || getAccessToken('university');
  if (!token) return { success: false, error: 'not_authenticated' };

  try {
    const res = await fetch('/api/email/details', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ messageId }),
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function sendEmailMessage(
  payload: {
    to: string;
    subject: string;
    body: string;
    cc?: string;
    bcc?: string;
    account?: 'personal' | 'university';
    attachmentFilePaths?: string[];
    confirmed?: boolean;
  }
): Promise<{ success: boolean; data?: any; error?: string }> {
  const role = payload.account || 'personal';
  const token = getAccessToken(role);
  if (!token) return { success: false, error: 'Google Account not signed in' };

  try {
    const res = await fetch('/api/email/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function getAiEmailInsights(
  subject: string,
  sender: string,
  body: string
): Promise<{
  summary: string;
  category: 'Personal' | 'University' | 'Work' | 'Urgent' | 'Newsletter' | 'Spam';
  urgency: 'Urgent' | 'High' | 'Normal' | 'Low';
  suggestedReplies: Array<{ title: string; text: string }>;
  suggestedAction?: string;
}> {
  try {
    const res = await fetch('/api/email/insights', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subject, sender, body }),
    });
    const data = await res.json();
    return (
      data.insights || {
        summary: body.slice(0, 160),
        category: 'Personal',
        urgency: 'Normal',
        suggestedReplies: [],
      }
    );
  } catch {
    return {
      summary: body.slice(0, 160),
      category: 'Personal',
      urgency: 'Normal',
      suggestedReplies: [],
    };
  }
}

export async function searchPCFilesForAttachment(query: string): Promise<{
  success: boolean;
  files: SearchedFile[];
  bestMatch?: SearchedFile;
  recommendationMessage: string;
}> {
  try {
    const res = await fetch('/api/files/search-pc', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query }),
    });
    return await res.json();
  } catch (err: any) {
    return {
      success: false,
      files: [],
      recommendationMessage: `Could not search PC: ${err.message}`,
    };
  }
}

export async function getCalendarEvents(): Promise<{
  success: boolean;
  events: CalendarEvent[];
  error?: string;
}> {
  const token = getAccessToken('personal') || getAccessToken('university');
  if (!token) return { success: false, events: [], error: 'not_authenticated' };

  try {
    const res = await fetch('/api/calendar/events', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ maxResults: 15 }),
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, events: [], error: err.message };
  }
}

export async function createCalendarMeeting(payload: {
  summary: string;
  description?: string;
  startDateTime: string;
  endDateTime: string;
  location?: string;
  attendees?: string[];
}): Promise<{ success: boolean; event?: any; error?: string }> {
  const token = getAccessToken('personal') || getAccessToken('university');
  if (!token) return { success: false, error: 'not_authenticated' };

  try {
    const res = await fetch('/api/calendar/create', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}
