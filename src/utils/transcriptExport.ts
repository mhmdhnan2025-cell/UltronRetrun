import { ChatMessage, Conversation } from '../types';

/**
 * Formats a timestamp into a human-readable string.
 */
export function formatFullDateTime(timestamp?: number): string {
  if (!timestamp) return new Date().toLocaleString();
  const d = new Date(timestamp);
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

/**
 * Formats a timestamp into a short time string (e.g. "10:42:15 AM").
 */
export function formatTimeOnly(timestamp?: number): string {
  if (!timestamp) return '';
  const d = new Date(timestamp);
  return d.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

/**
 * Sanitizes a title for use in a file name.
 */
export function sanitizeFilename(title: string, extension: string): string {
  const cleanTitle = (title || 'untitled-conversation')
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .slice(0, 45);

  const dateStr = new Date().toISOString().slice(0, 10);
  return `ultron-transcript-${cleanTitle || 'session'}-${dateStr}.${extension.replace(/^\./, '')}`;
}

/**
 * Triggers a browser file download using a Blob.
 */
export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();

  setTimeout(() => {
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }, 1000);
}

/**
 * Generates a clean, readable plain-text transcript format for human reading and archiving.
 */
export function generateTextTranscript(conv: Conversation, messages: ChatMessage[]): string {
  const divider = '='.repeat(78);
  const subDivider = '-'.repeat(78);
  const title = conv.title || 'Untitled Conversation';
  const createdStr = formatFullDateTime(conv.createdAt);
  const updatedStr = formatFullDateTime(conv.updatedAt || conv.createdAt);
  const exportedAtStr = formatFullDateTime(Date.now());
  const tagsStr = conv.tags && conv.tags.length > 0 ? conv.tags.join(', ') : 'None';

  let out = '';
  out += `${divider}\n`;
  out += `ULTRON AI COMPANION — CONVERSATION TRANSCRIPT ARCHIVE\n`;
  out += `${divider}\n\n`;
  out += `Session Title:     ${title}\n`;
  out += `Session ID:        ${conv.id}\n`;
  out += `Created:           ${createdStr}\n`;
  out += `Last Modified:     ${updatedStr}\n`;
  out += `Exported:          ${exportedAtStr}\n`;
  out += `Detected Topics:   ${tagsStr}\n`;
  out += `Total Messages:    ${messages.length}\n`;

  if (conv.summary) {
    out += `\n${subDivider}\n`;
    out += `AI SUMMARY & KEY TAKEAWAYS\n`;
    if (conv.summaryUpdatedAt) {
      out += `Generated:         ${formatFullDateTime(conv.summaryUpdatedAt)}\n`;
    }
    out += `${subDivider}\n\n`;
    out += `${conv.summary.trim()}\n`;
  }

  out += `\n${divider}\n`;
  out += `DIALOGUE TRANSCRIPT LOG\n`;
  out += `${divider}\n\n`;

  if (messages.length === 0) {
    out += `[No messages recorded in this conversation session]\n\n`;
  } else {
    messages.forEach((msg, idx) => {
      const timeStr = formatFullDateTime(msg.timestamp);
      let roleLabel = 'USER';
      if (msg.role === 'model' || msg.role === 'assistant') {
        roleLabel = 'ULTRON (Gemini Live)';
      } else if (msg.role === 'system') {
        roleLabel = 'SYSTEM';
      } else if (msg.role === 'tool') {
        roleLabel = 'TOOL RESPONSE';
      }

      out += `[#${idx + 1}] [${timeStr}] ${roleLabel}\n`;

      if (msg.text && msg.text.trim()) {
        out += `${msg.text.trim()}\n`;
      }

      // Format image attachments
      if (msg.images && msg.images.length > 0) {
        msg.images.forEach((img, imgIdx) => {
          out += `  [Attached Image #${imgIdx + 1}: "${img.prompt}" (${img.aspectRatio || '1:1'} ${img.style || 'default'})]\n`;
        });
      }

      // Format tool invocations
      if (msg.toolCalls && msg.toolCalls.length > 0) {
        msg.toolCalls.forEach((tc) => {
          out += `  [Tool Invoked: ${tc.name}] Args: ${JSON.stringify(tc.args)}\n`;
        });
      }

      // Format tool results
      if (msg.toolResults && msg.toolResults.length > 0) {
        msg.toolResults.forEach((tr) => {
          out += `  [Tool Result: ${tr.name}] Result: ${JSON.stringify(tr.result)}\n`;
        });
      }

      out += `\n${subDivider}\n\n`;
    });
  }

  out += `${divider}\n`;
  out += `END OF ARCHIVE (${messages.length} total messages recorded)\n`;
  out += `${divider}\n`;

  return out;
}

/**
 * Generates a structured JSON archive payload for programmatic processing and backup.
 */
export function generateJsonTranscript(conv: Conversation, messages: ChatMessage[]): string {
  const userCount = messages.filter((m) => m.role === 'user').length;
  const assistantCount = messages.filter((m) => m.role === 'model' || m.role === 'assistant').length;
  const toolExecCount = messages.reduce((acc, m) => acc + (m.toolCalls?.length || 0), 0);
  const imageCount = messages.reduce((acc, m) => acc + (m.images?.length || 0), 0);

  const archive = {
    $schema: 'https://myra.ai/schemas/conversation-archive-v1.json',
    generator: 'Ultron AI Live Companion',
    exportVersion: '1.0.0',
    exportedAt: new Date().toISOString(),
    exportedAtFormatted: formatFullDateTime(Date.now()),
    conversation: {
      id: conv.id,
      title: conv.title,
      tags: conv.tags || ['Casual Chat'],
      createdAt: conv.createdAt,
      createdAtIso: new Date(conv.createdAt).toISOString(),
      createdAtFormatted: formatFullDateTime(conv.createdAt),
      updatedAt: conv.updatedAt || conv.createdAt,
      updatedAtIso: new Date(conv.updatedAt || conv.createdAt).toISOString(),
      updatedAtFormatted: formatFullDateTime(conv.updatedAt || conv.createdAt),
      summary: conv.summary || null,
      summaryUpdatedAt: conv.summaryUpdatedAt || null,
      summaryUpdatedAtFormatted: conv.summaryUpdatedAt ? formatFullDateTime(conv.summaryUpdatedAt) : null,
    },
    statistics: {
      totalMessages: messages.length,
      userMessages: userCount,
      assistantMessages: assistantCount,
      toolExecutions: toolExecExecCountSafe(toolExecCount),
      imagesGenerated: imageCount,
    },
    messages: messages.map((m, index) => ({
      index: index + 1,
      id: m.id,
      conversationId: m.conversationId,
      role: m.role,
      speaker: m.role === 'user' ? 'User' : m.role === 'system' ? 'System' : 'Ultron',
      text: m.text || '',
      timestamp: m.timestamp,
      timestampIso: new Date(m.timestamp).toISOString(),
      timeFormatted: formatFullDateTime(m.timestamp),
      emotion: m.emotion || null,
      images: m.images || [],
      toolCalls: m.toolCalls || [],
      toolResults: m.toolResults || [],
    })),
  };

  return JSON.stringify(archive, null, 2);
}

function toolExecExecCountSafe(count: number): number {
  return typeof count === 'number' ? count : 0;
}

/**
 * Exports a single conversation as a plain text (.txt) file.
 */
export function exportTranscriptAsText(conv: Conversation, messages: ChatMessage[]): void {
  const content = generateTextTranscript(conv, messages);
  const filename = sanitizeFilename(conv.title, 'txt');
  triggerFileDownload(content, filename, 'text/plain;charset=utf-8');
}

/**
 * Exports a single conversation as a structured JSON (.json) file.
 */
export function exportTranscriptAsJson(conv: Conversation, messages: ChatMessage[]): void {
  const content = generateJsonTranscript(conv, messages);
  const filename = sanitizeFilename(conv.title, 'json');
  triggerFileDownload(content, filename, 'application/json;charset=utf-8');
}

/**
 * Exports multiple selected conversations as a combined JSON archive bundle.
 */
export function exportMultipleTranscriptsAsJson(
  conversations: Conversation[],
  getMessages: (conversationId: string) => ChatMessage[]
): void {
  const archive = {
    $schema: 'https://myra.ai/schemas/conversations-bulk-archive-v1.json',
    generator: 'Ultron AI Live Companion',
    exportVersion: '1.0.0',
    exportedAt: new Date().toISOString(),
    exportedAtFormatted: formatFullDateTime(Date.now()),
    totalSessions: conversations.length,
    sessions: conversations.map((conv) => {
      const msgs = getMessages(conv.id);
      return {
        conversation: {
          id: conv.id,
          title: conv.title,
          tags: conv.tags || [],
          createdAt: conv.createdAt,
          createdAtFormatted: formatFullDateTime(conv.createdAt),
          updatedAt: conv.updatedAt || conv.createdAt,
          updatedAtFormatted: formatFullDateTime(conv.updatedAt || conv.createdAt),
          summary: conv.summary || null,
        },
        messageCount: msgs.length,
        messages: msgs.map((m, idx) => ({
          index: idx + 1,
          id: m.id,
          role: m.role,
          speaker: m.role === 'user' ? 'User' : 'Ultron',
          text: m.text,
          timestamp: m.timestamp,
          timeFormatted: formatFullDateTime(m.timestamp),
          toolCalls: m.toolCalls || [],
          images: m.images || [],
        })),
      };
    }),
  };

  const filename = `ultron-transcripts-bulk-archive-${new Date().toISOString().slice(0, 10)}.json`;
  triggerFileDownload(JSON.stringify(archive, null, 2), filename, 'application/json;charset=utf-8');
}

/**
 * Copies plain-text transcript to clipboard.
 */
export async function copyTranscriptToClipboard(
  conv: Conversation,
  messages: ChatMessage[]
): Promise<boolean> {
  try {
    const text = generateTextTranscript(conv, messages);
    await navigator.clipboard.writeText(text);
    return true;
  } catch (err) {
    console.error('Failed to copy transcript to clipboard:', err);
    return false;
  }
}
