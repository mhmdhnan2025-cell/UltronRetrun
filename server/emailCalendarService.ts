import { GoogleGenAI } from "@google/genai";
import { getEffectiveGeminiApiKey } from "./apiKeyManager";

export interface EmailHeader {
  name: string;
  value: string;
}

export interface EmailMessageSummary {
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
  accountRole: "personal" | "university";
  labels: string[];
  // AI-enriched fields
  category?: "Personal" | "University" | "Work" | "Urgent" | "Newsletter" | "Spam";
  urgency?: "Urgent" | "High" | "Normal" | "Low";
  aiSummary?: string;
  suggestedAction?: string;
}

export interface CalendarEventPayload {
  summary: string;
  description?: string;
  location?: string;
  startDateTime: string; // ISO string e.g. 2026-09-29T10:00:00Z
  endDateTime: string;
  attendees?: string[]; // email addresses
}

function parseHeader(headers: EmailHeader[], name: string): string {
  const h = headers.find((header) => header.name.toLowerCase() === name.toLowerCase());
  return h ? h.value : "";
}

function parseSender(fromHeader: string): { name: string; email: string } {
  const match = fromHeader.match(/^(.*?)\s*<(.+?)>$/);
  if (match) {
    return {
      name: match[1].replace(/["']/g, "").trim() || match[2],
      email: match[2].trim(),
    };
  }
  return { name: fromHeader, email: fromHeader };
}

/**
 * Encodes string to base64url format for Gmail API
 */
function base64UrlEncode(str: string): string {
  return Buffer.from(str)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/**
 * Builds RFC 2822 email payload supporting attachments
 */
export function buildRfc2822Message(data: {
  to: string;
  subject: string;
  body: string;
  cc?: string;
  bcc?: string;
  attachments?: Array<{ filename: string; mimeType: string; base64Data: string }>;
}): string {
  const boundary = `boundary_${Date.now().toString(16)}_${Math.random().toString(16).substring(2)}`;
  const hasAttachments = data.attachments && data.attachments.length > 0;

  let lines: string[] = [];
  lines.push(`To: ${data.to}`);
  lines.push(`Subject: =?UTF-8?B?${Buffer.from(data.subject, "utf-8").toString("base64")}?=`);
  if (data.cc) lines.push(`Cc: ${data.cc}`);
  if (data.bcc) lines.push(`Bcc: ${data.bcc}`);
  lines.push("MIME-Version: 1.0");

  if (!hasAttachments) {
    lines.push('Content-Type: text/plain; charset="UTF-8"');
    lines.push("Content-Transfer-Encoding: 8bit");
    lines.push("");
    lines.push(data.body);
    return lines.join("\r\n");
  }

  // Multipart with attachments
  lines.push(`Content-Type: multipart/mixed; boundary="${boundary}"`);
  lines.push("");
  lines.push(`--${boundary}`);
  lines.push('Content-Type: text/plain; charset="UTF-8"');
  lines.push("Content-Transfer-Encoding: 8bit");
  lines.push("");
  lines.push(data.body);
  lines.push("");

  for (const att of data.attachments!) {
    lines.push(`--${boundary}`);
    lines.push(`Content-Type: ${att.mimeType || "application/octet-stream"}; name="${att.filename}"`);
    lines.push("Content-Transfer-Encoding: base64");
    lines.push(`Content-Disposition: attachment; filename="${att.filename}"`);
    lines.push("");
    // Break base64 data into 76-character chunks
    const chunks = att.base64Data.match(/.{1,76}/g) || [att.base64Data];
    lines.push(chunks.join("\r\n"));
    lines.push("");
  }

  lines.push(`--${boundary}--`);
  return lines.join("\r\n");
}

/**
 * Lists unread messages from Gmail without marking them as read.
 */
export async function listUnreadEmailsFromGmail(
  accessToken: string,
  accountRole: "personal" | "university" = "personal",
  maxResults: number = 10
): Promise<{ success: boolean; emails: EmailMessageSummary[]; error?: string }> {
  try {
    const listUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${encodeURIComponent(
      "is:unread in:inbox"
    )}&maxResults=${maxResults}`;

    const listRes = await fetch(listUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!listRes.ok) {
      const err = await listRes.text();
      return { success: false, emails: [], error: `Gmail API list error (${listRes.status}): ${err}` };
    }

    const listData = await listRes.json();
    const messages = listData.messages || [];

    const summaries: EmailMessageSummary[] = [];

    // Fetch batch details
    for (const msg of messages.slice(0, maxResults)) {
      try {
        const msgUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date&metadataHeaders=To`;
        const msgRes = await fetch(msgUrl, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });

        if (msgRes.ok) {
          const detail = await msgRes.json();
          const headers: EmailHeader[] = detail.payload?.headers || [];
          const fromRaw = parseHeader(headers, "From");
          const { name: senderName, email: senderEmail } = parseSender(fromRaw);
          const subject = parseHeader(headers, "Subject") || "(No Subject)";
          const date = parseHeader(headers, "Date") || new Date().toISOString();
          const recipient = parseHeader(headers, "To");
          const labels = detail.labelIds || [];

          // Determine category & urgency heuristically or default
          let category: EmailMessageSummary["category"] = accountRole === "university" ? "University" : "Personal";
          const lowerSub = subject.toLowerCase();
          const lowerSender = senderEmail.toLowerCase();

          if (lowerSender.includes(".edu") || lowerSender.includes("univ") || lowerSub.includes("exam") || lowerSub.includes("assignment") || lowerSub.includes("grade") || lowerSub.includes("lecture") || lowerSub.includes("deadline")) {
            category = "University";
          } else if (lowerSub.includes("invoice") || lowerSub.includes("urgent") || lowerSub.includes("action required") || lowerSub.includes("asap")) {
            category = "Urgent";
          } else if (lowerSub.includes("newsletter") || lowerSub.includes("digest") || lowerSub.includes("updates")) {
            category = "Newsletter";
          }

          let urgency: EmailMessageSummary["urgency"] = "Normal";
          if (category === "Urgent" || lowerSub.includes("urgent") || lowerSub.includes("immediate") || lowerSub.includes("due today")) {
            urgency = "Urgent";
          } else if (category === "University") {
            urgency = "High";
          }

          summaries.push({
            id: detail.id,
            threadId: detail.threadId,
            sender: fromRaw,
            senderName,
            senderEmail,
            recipient,
            subject,
            date,
            snippet: detail.snippet || "",
            isUnread: labels.includes("UNREAD"),
            hasAttachments: false,
            accountRole,
            labels,
            category,
            urgency,
            aiSummary: detail.snippet ? `${detail.snippet.slice(0, 160)}...` : undefined,
          });
        }
      } catch (innerErr) {
        console.warn("[GMAIL_DETAIL_FETCH_WARN]", innerErr);
      }
    }

    return { success: true, emails: summaries };
  } catch (err: any) {
    return { success: false, emails: [], error: err.message };
  }
}

/**
 * Searches emails via query string
 */
export async function searchEmailsInGmail(
  accessToken: string,
  query: string,
  accountRole: "personal" | "university" = "personal",
  maxResults: number = 10
): Promise<{ success: boolean; emails: EmailMessageSummary[]; error?: string }> {
  try {
    const listUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${encodeURIComponent(
      query
    )}&maxResults=${maxResults}`;

    const listRes = await fetch(listUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!listRes.ok) {
      const err = await listRes.text();
      return { success: false, emails: [], error: `Gmail API search error: ${err}` };
    }

    const listData = await listRes.json();
    const messages = listData.messages || [];
    const summaries: EmailMessageSummary[] = [];

    for (const msg of messages.slice(0, maxResults)) {
      try {
        const msgUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date&metadataHeaders=To`;
        const msgRes = await fetch(msgUrl, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });

        if (msgRes.ok) {
          const detail = await msgRes.json();
          const headers: EmailHeader[] = detail.payload?.headers || [];
          const fromRaw = parseHeader(headers, "From");
          const { name: senderName, email: senderEmail } = parseSender(fromRaw);
          const subject = parseHeader(headers, "Subject") || "(No Subject)";
          const date = parseHeader(headers, "Date") || "";
          const recipient = parseHeader(headers, "To");
          const labels = detail.labelIds || [];

          summaries.push({
            id: detail.id,
            threadId: detail.threadId,
            sender: fromRaw,
            senderName,
            senderEmail,
            recipient,
            subject,
            date,
            snippet: detail.snippet || "",
            isUnread: labels.includes("UNREAD"),
            hasAttachments: false,
            accountRole,
            labels,
          });
        }
      } catch (innerErr) {
        console.warn("[GMAIL_SEARCH_INNER_ERR]", innerErr);
      }
    }

    return { success: true, emails: summaries };
  } catch (err: any) {
    return { success: false, emails: [], error: err.message };
  }
}

/**
 * Fetches full email body and attachment info
 */
export async function getFullEmailDetails(
  accessToken: string,
  messageId: string
): Promise<{
  success: boolean;
  email?: {
    id: string;
    threadId: string;
    sender: string;
    recipient: string;
    subject: string;
    date: string;
    bodyText: string;
    bodyHtml?: string;
    attachments: Array<{ filename: string; mimeType: string; size: number; attachmentId: string }>;
  };
  error?: string;
}> {
  try {
    const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}?format=full`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!res.ok) {
      return { success: false, error: await res.text() };
    }

    const data = await res.json();
    const headers: EmailHeader[] = data.payload?.headers || [];
    const subject = parseHeader(headers, "Subject");
    const sender = parseHeader(headers, "From");
    const recipient = parseHeader(headers, "To");
    const date = parseHeader(headers, "Date");

    let bodyText = "";
    let bodyHtml = "";
    const attachments: Array<{ filename: string; mimeType: string; size: number; attachmentId: string }> = [];

    function extractParts(part: any) {
      if (part.body && part.body.data) {
        const decoded = Buffer.from(part.body.data.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf-8");
        if (part.mimeType === "text/plain" && !bodyText) {
          bodyText = decoded;
        } else if (part.mimeType === "text/html" && !bodyHtml) {
          bodyHtml = decoded;
        }
      }

      if (part.filename && part.body && part.body.attachmentId) {
        attachments.push({
          filename: part.filename,
          mimeType: part.mimeType,
          size: part.body.size,
          attachmentId: part.body.attachmentId,
        });
      }

      if (part.parts && Array.isArray(part.parts)) {
        for (const sub of part.parts) {
          extractParts(sub);
        }
      }
    }

    if (data.payload) {
      extractParts(data.payload);
    }

    if (!bodyText && data.snippet) {
      bodyText = data.snippet;
    }

    return {
      success: true,
      email: {
        id: data.id,
        threadId: data.threadId,
        sender,
        recipient,
        subject,
        date,
        bodyText,
        bodyHtml: bodyHtml || undefined,
        attachments,
      },
    };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Sends email via Gmail API
 */
export async function sendEmailViaGmailApi(
  accessToken: string,
  data: {
    to: string;
    subject: string;
    body: string;
    cc?: string;
    bcc?: string;
    attachments?: Array<{ filename: string; mimeType: string; base64Data: string }>;
  }
): Promise<{ success: boolean; data?: any; error?: string }> {
  try {
    const rawRfc = buildRfc2822Message(data);
    const rawBase64Url = base64UrlEncode(rawRfc);

    const sendRes = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ raw: rawBase64Url }),
    });

    const resJson = await sendRes.json();
    if (!sendRes.ok) {
      return { success: false, error: resJson?.error?.message || "Failed to send email" };
    }

    return { success: true, data: resJson };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Creates Google Calendar Event
 */
export async function createGoogleCalendarEvent(
  accessToken: string,
  payload: CalendarEventPayload
): Promise<{ success: boolean; event?: any; error?: string }> {
  try {
    const eventBody: any = {
      summary: payload.summary,
      description: payload.description,
      location: payload.location,
      start: {
        dateTime: payload.startDateTime,
      },
      end: {
        dateTime: payload.endDateTime,
      },
    };

    if (payload.attendees && payload.attendees.length > 0) {
      eventBody.attendees = payload.attendees.map((email) => ({ email }));
    }

    const res = await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(eventBody),
    });

    const data = await res.json();
    if (!res.ok) {
      return { success: false, error: data?.error?.message || "Failed to create calendar event" };
    }

    return { success: true, event: data };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Lists upcoming Google Calendar events
 */
export async function listGoogleCalendarEvents(
  accessToken: string,
  maxResults: number = 10
): Promise<{ success: boolean; events: any[]; error?: string }> {
  try {
    const nowIso = new Date().toISOString();
    const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(
      nowIso
    )}&maxResults=${maxResults}&singleEvents=true&orderBy=startTime`;

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    const data = await res.json();
    if (!res.ok) {
      return { success: false, events: [], error: data?.error?.message || "Failed to list events" };
    }

    return { success: true, events: data.items || [] };
  } catch (err: any) {
    return { success: false, events: [], error: err.message };
  }
}

/**
 * AI-powered email summarizer and smart reply generator using Gemini
 */
export async function generateAiEmailInsights(
  subject: string,
  sender: string,
  body: string
): Promise<{
  summary: string;
  category: "Personal" | "University" | "Work" | "Urgent" | "Newsletter" | "Spam";
  urgency: "Urgent" | "High" | "Normal" | "Low";
  suggestedReplies: Array<{ title: string; text: string }>;
  suggestedAction?: string;
}> {
  const apiKey = getEffectiveGeminiApiKey();
  if (!apiKey) {
    return {
      summary: body.slice(0, 180),
      category: "Personal",
      urgency: "Normal",
      suggestedReplies: [
        { title: "Acknowledge", text: "Thank you for the update. I have noted this." },
        { title: "Follow-up", text: "Thanks. Could you please share further details when available?" },
      ],
    };
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });

    const prompt = `Analyze this email and return a JSON object with:
1. "summary": A crisp 2-sentence executive summary.
2. "category": One of ["Personal", "University", "Work", "Urgent", "Newsletter", "Spam"].
3. "urgency": One of ["Urgent", "High", "Normal", "Low"].
4. "suggestedAction": A short action item (e.g. "Reply before 5 PM", "Add to Calendar", "No action needed").
5. "suggestedReplies": Array of 3 short professional replies (each with "title" e.g. 'Affirmative', 'Request Info', 'Polite Decline', and "text").

Email details:
From: ${sender}
Subject: ${subject}
Body:
${body.slice(0, 2000)}

Respond ONLY with valid JSON.`;

    const resp = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    if (resp.text) {
      return JSON.parse(resp.text);
    }
  } catch (err) {
    console.warn("[AI_EMAIL_INSIGHTS_ERROR]", err);
  }

  return {
    summary: body.slice(0, 180),
    category: "Personal",
    urgency: "Normal",
    suggestedReplies: [
      { title: "Acknowledge", text: "Thank you for letting me know." },
      { title: "Follow-up", text: "Thanks, I will review and get back to you shortly." },
    ],
  };
}
