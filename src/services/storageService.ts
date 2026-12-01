import { Conversation, ChatMessage, GeneratedImageItem } from '../types';

const CONVERSATIONS_KEY = 'aura_conversations_v1';
const MESSAGES_KEY = 'aura_messages_v1';
const ACTIVE_CONV_KEY = 'aura_active_conv_id_v1';
const IMAGES_KEY = 'aura_generated_images_v1';

export interface TopicDefinition {
  id: string;
  label: string;
  color: string;
  keywords: string[];
  toolNames: string[];
  regex?: RegExp;
}

export const TOPIC_TAXONOMY: TopicDefinition[] = [
  {
    id: 'ai_images',
    label: 'AI & Images',
    color: 'cyan',
    keywords: [
      'image', 'photo', 'picture', 'generate image', 'create image', 'edit image',
      'art', 'aspect ratio', 'photorealistic', 'cyberpunk', 'illustration', 'drawing',
      'wallpaper', 'visual studio', 'sketch', 'tasveer', 'tasweer', 'pic', 'filter',
      'render', 'canvas', 'svg', 'artwork', 'graphic', 'portrait', 'landscape',
    ],
    toolNames: ['create_image', 'edit_image', 'analyze_screen', 'analyze_camera'],
    regex: /\b(image|picture|photo|tasveer|artwork|visual|wallpaper|render|drawing)\b/i,
  },
  {
    id: 'coding_dev',
    label: 'Coding & Dev',
    color: 'emerald',
    keywords: [
      'code', 'typescript', 'javascript', 'python', 'react', 'html', 'css', 'function',
      'api', 'server', 'database', 'git', 'github', 'debug', 'error', 'terminal',
      'component', 'hook', 'sql', 'variable', 'algorithm', 'backend', 'frontend',
      'npm', 'package', 'build', 'compiler', 'class', 'interface', 'async', 'promise',
      'json', 'endpoint', 'docker', 'deploy', 'linux', 'bash', 'script',
    ],
    toolNames: ['execute_terminal_command', 'run_command', 'open_url'],
    regex: /\b(code|coding|script|function|typescript|javascript|react|python|debug|api|server|terminal|database|github|sql|error)\b/i,
  },
  {
    id: 'voice_audio',
    label: 'Voice & Audio',
    color: 'purple',
    keywords: [
      'voice', 'speak', 'mic', 'microphone', 'listen', 'audio', 'sound', 'speech',
      'tts', 'bilingual', 'urdu', 'english', 'awaz', 'bolna', 'sunna', 'pronounce',
      'accent', 'radio', 'podcast', 'music', 'play audio', 'playback', 'kore', 'fenrir',
      'aoede', 'zephyr', 'volume', 'pitch',
    ],
    toolNames: ['set_voice_settings', 'preview_voice', 'change_system_volume', 'set_system_mute'],
    regex: /\b(voice|audio|speak|speech|awaz|microphone|urdu|sound|listen|podcast|music)\b/i,
  },
  {
    id: 'productivity',
    label: 'Productivity & Notes',
    color: 'amber',
    keywords: [
      'todo', 'task', 'reminder', 'schedule', 'timer', 'calendar', 'meeting', 'note',
      'notes', 'plan', 'organize', 'summary', 'summarize', 'deadline', 'agenda',
      'checklist', 'to-do', 'productivity', 'focus', 'alarm', 'kam', 'schedule',
      'routine', 'goal', 'project', 'priority', 'list',
    ],
    toolNames: ['create_quick_note', 'set_timer_alarm', 'get_calendar_events'],
    regex: /\b(todo|task|reminder|schedule|timer|calendar|meeting|note|plan|summary|summarize|deadline)\b/i,
  },
  {
    id: 'system_os',
    label: 'System & OS',
    color: 'blue',
    keywords: [
      'volume', 'brightness', 'mute', 'unmute', 'windows', 'desktop', 'app', 'application',
      'open app', 'close app', 'battery', 'wifi', 'settings', 'system status', 'screen',
      'screenshot', 'lock', 'restart', 'shutdown', 'task manager', 'display', 'bluetooth',
    ],
    toolNames: [
      'change_system_volume',
      'set_system_mute',
      'change_system_brightness',
      'open_application',
      'get_system_info',
      'get_system_status',
    ],
    regex: /\b(volume|brightness|mute|windows|desktop|system|battery|wifi|settings|open app)\b/i,
  },
  {
    id: 'research_facts',
    label: 'Research & Facts',
    color: 'rose',
    keywords: [
      'search', 'weather', 'forecast', 'news', 'lookup', 'explain', 'history', 'science',
      'fact', 'calculate', 'math', 'definition', 'meaning', 'who is', 'what is',
      'how does', 'why is', 'temperature', 'mausam', 'khabar', 'physics', 'geography',
      'wikipedia', 'currency', 'price',
    ],
    toolNames: ['get_weather_info', 'search_google_web'],
    regex: /\b(search|weather|mausam|forecast|news|explain|history|science|fact|definition|meaning|what is|how does)\b/i,
  },
  {
    id: 'creative_writing',
    label: 'Creative Writing',
    color: 'pink',
    keywords: [
      'story', 'poem', 'poetry', 'shayari', 'ghazal', 'essay', 'draft', 'write an email',
      'creative', 'dialogue', 'script', 'character', 'plot', 'kahani', 'nazm', 'sher',
      'rhyme', 'novel', 'composition', 'lyrics',
    ],
    toolNames: [],
    regex: /\b(story|poem|poetry|shayari|ghazal|kahani|essay|draft|creative|script|nazm|sher)\b/i,
  },
  {
    id: 'casual_chat',
    label: 'Casual Chat',
    color: 'indigo',
    keywords: [
      'hello', 'hi', 'hey', 'kese ho', 'kaisay ho', 'kaise ho', 'aur sunao',
      'kya chal raha hai', 'thanks', 'thank you', 'shukriya', 'bye', 'good morning',
      'good night', 'chitchat', 'greetings', 'friend', 'ultron', 'aura', 'myra', 'intro',
    ],
    toolNames: [],
    regex: /\b(hello|hi|hey|kese ho|kaise ho|aur sunao|greetings|thanks|shukriya|friend)\b/i,
  },
];

export class StorageService {
  /**
   * Generates a clean 3-6 word title from the first user message.
   */
  public static generateTitle(userText: string): string {
    if (!userText || !userText.trim()) return 'New Conversation';

    let cleaned = userText
      .replace(/[#*_`~>\\/\[\](){}+=!?:;"]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    // Remove common conversational prefixes
    const prefixes = [
      /^please\s+/i,
      /^can you\s+/i,
      /^could you\s+/i,
      /^help me\s+/i,
      /^how do i\s+/i,
      /^how to\s+/i,
      /^how can i\s+/i,
      /^what is\s+/i,
      /^tell me about\s+/i,
      /^write a\s+/i,
      /^create a\s+/i,
      /^explain\s+/i,
      /^show me\s+/i,
    ];

    for (const p of prefixes) {
      if (p.test(cleaned)) {
        cleaned = cleaned.replace(p, '');
        break;
      }
    }

    const words = cleaned.split(' ').filter((w) => w.length > 0);
    if (words.length === 0) return 'New Conversation';

    const selectedWords = words.slice(0, 5);
    const title = selectedWords
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');

    return title.length > 40 ? title.slice(0, 37) + '...' : title;
  }

  /**
   * Automatically detects topic tags from conversation messages and metadata.
   */
  public static detectTopics(messages: ChatMessage[], title?: string): string[] {
    if (!messages || messages.length === 0) {
      if (title && title !== 'New Conversation' && title !== 'New Voice Session') {
        // Evaluate title only
        return this.detectTopicsFromText(title);
      }
      return ['Casual Chat'];
    }

    const scores: Record<string, number> = {};
    for (const topic of TOPIC_TAXONOMY) {
      scores[topic.label] = 0;
    }

    const titleLower = (title || '').toLowerCase();

    // 1. Process messages
    for (const msg of messages) {
      const textLower = (msg.text || '').toLowerCase();
      const isUser = msg.role === 'user';
      const weight = isUser ? 2 : 1;

      // Has images attached?
      if (msg.images && msg.images.length > 0) {
        scores['AI & Images'] = (scores['AI & Images'] || 0) + 6;
      }

      // Check tool calls/results
      if (msg.toolCalls) {
        for (const tc of msg.toolCalls) {
          for (const topic of TOPIC_TAXONOMY) {
            if (topic.toolNames.includes(tc.name)) {
              scores[topic.label] = (scores[topic.label] || 0) + 5;
            }
          }
        }
      }

      if (msg.toolResults) {
        for (const tr of msg.toolResults) {
          for (const topic of TOPIC_TAXONOMY) {
            if (topic.toolNames.includes(tr.name)) {
              scores[topic.label] = (scores[topic.label] || 0) + 5;
            }
          }
        }
      }

      // Match keywords & regex
      for (const topic of TOPIC_TAXONOMY) {
        let topicHits = 0;

        for (const kw of topic.keywords) {
          if (textLower.includes(kw.toLowerCase())) {
            topicHits += 1.5;
          }
        }

        if (topic.regex && topic.regex.test(textLower)) {
          topicHits += 2;
        }

        scores[topic.label] = (scores[topic.label] || 0) + topicHits * weight;
      }
    }

    // 2. Process title
    if (titleLower) {
      for (const topic of TOPIC_TAXONOMY) {
        for (const kw of topic.keywords) {
          if (titleLower.includes(kw.toLowerCase())) {
            scores[topic.label] = (scores[topic.label] || 0) + 3;
          }
        }
        if (topic.regex && topic.regex.test(titleLower)) {
          scores[topic.label] = (scores[topic.label] || 0) + 3;
        }
      }
    }

    // Sort scored topics descending
    const ranked = Object.entries(scores)
      .filter(([_, score]) => score >= 3)
      .sort((a, b) => b[1] - a[1]);

    if (ranked.length === 0) {
      // Check if there are any messages at all
      return messages.length > 0 ? ['Casual Chat'] : [];
    }

    // Take top 1 to 3 distinct tags
    const topTags = ranked.slice(0, 3).map(([label]) => label);
    return topTags;
  }

  private static detectTopicsFromText(text: string): string[] {
    const tLower = text.toLowerCase();
    const matches: string[] = [];
    for (const topic of TOPIC_TAXONOMY) {
      for (const kw of topic.keywords) {
        if (tLower.includes(kw.toLowerCase())) {
          matches.push(topic.label);
          break;
        }
      }
    }
    return matches.length > 0 ? matches.slice(0, 2) : ['Casual Chat'];
  }

  /**
   * Evaluates and updates tags for a conversation based on current messages.
   */
  public static detectAndAssignTags(conversationId: string): string[] {
    if (!conversationId) return [];
    const conv = this.getConversation(conversationId);
    if (!conv) return [];

    const messages = this.getMessages(conversationId);
    const detectedTags = this.detectTopics(messages, conv.title);

    // Save updated tags
    this.updateConversation(conversationId, { tags: detectedTags });
    return detectedTags;
  }

  /**
   * Retrieves all saved conversations sorted by updatedAt descending.
   * Auto-populates tags for existing conversations if missing.
   */
  public static getConversations(): Conversation[] {
    try {
      const data = localStorage.getItem(CONVERSATIONS_KEY);
      if (!data) return [];
      const parsed: Conversation[] = JSON.parse(data);

      let needsSave = false;
      const enriched = parsed.map((conv) => {
        if (!conv.tags || conv.tags.length === 0) {
          const msgs = this.getMessages(conv.id);
          const autoTags = this.detectTopics(msgs, conv.title);
          needsSave = true;
          return { ...conv, tags: autoTags };
        }
        return conv;
      });

      if (needsSave) {
        try {
          localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(enriched));
        } catch {
          // ignore
        }
      }

      return enriched.sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt));
    } catch (err) {
      console.warn('[STORAGE] Failed to load conversations:', err);
      return [];
    }
  }

  public static getConversation(id: string): Conversation | null {
    const list = this.getConversations();
    return list.find((c) => c.id === id) || null;
  }

  public static createConversation(customTitle?: string): Conversation {
    const newConv: Conversation = {
      id: 'conv_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
      title: customTitle || 'New Conversation',
      tags: ['Casual Chat'],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    const current = this.getConversations();
    const updated = [newConv, ...current];
    try {
      localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(updated));
      this.setActiveConversationId(newConv.id);
    } catch (err) {
      console.warn('[STORAGE] Failed to save new conversation:', err);
    }
    return newConv;
  }

  public static updateConversation(id: string, updates: Partial<Conversation>): void {
    const list = this.getConversations();
    const index = list.findIndex((c) => c.id === id);
    if (index === -1) return;

    list[index] = {
      ...list[index],
      ...updates,
      updatedAt: updates.updatedAt || Date.now(),
    };

    try {
      localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(list));
    } catch (err) {
      console.warn('[STORAGE] Failed to update conversation:', err);
    }
  }

  public static deleteMultipleConversations(ids: string[]): Conversation[] {
    if (!ids || ids.length === 0) return this.getConversations();
    const idSet = new Set(ids);
    const list = this.getConversations();
    const filtered = list.filter((c) => !idSet.has(c.id));
    try {
      localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(filtered));

      // Remove messages for all deleted conversations in one efficient pass
      const data = localStorage.getItem(MESSAGES_KEY);
      if (data) {
        const allMessages: ChatMessage[] = JSON.parse(data);
        const filteredMessages = allMessages.filter((m) => !idSet.has(m.conversationId));
        localStorage.setItem(MESSAGES_KEY, JSON.stringify(filteredMessages));
      }

      const activeId = this.getActiveConversationId();
      if (activeId && idSet.has(activeId)) {
        if (filtered.length > 0) {
          this.setActiveConversationId(filtered[0].id);
        } else {
          localStorage.removeItem(ACTIVE_CONV_KEY);
        }
      }
    } catch (err) {
      console.warn('[STORAGE] Failed to delete multiple conversations:', err);
    }
    return filtered;
  }

  public static deleteConversation(id: string): void {
    const list = this.getConversations();
    const filtered = list.filter((c) => c.id !== id);
    try {
      localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(filtered));
      this.deleteMessagesForConversation(id);

      const activeId = this.getActiveConversationId();
      if (activeId === id) {
        if (filtered.length > 0) {
          this.setActiveConversationId(filtered[0].id);
        } else {
          localStorage.removeItem(ACTIVE_CONV_KEY);
        }
      }
    } catch (err) {
      console.warn('[STORAGE] Failed to delete conversation:', err);
    }
  }

  public static deleteAllConversations(): void {
    try {
      localStorage.removeItem(CONVERSATIONS_KEY);
      localStorage.removeItem(MESSAGES_KEY);
      localStorage.removeItem(ACTIVE_CONV_KEY);
    } catch (err) {
      console.warn('[STORAGE] Failed to delete all conversations:', err);
    }
  }

  public static getActiveConversationId(): string | null {
    try {
      return localStorage.getItem(ACTIVE_CONV_KEY);
    } catch {
      return null;
    }
  }

  public static setActiveConversationId(id: string): void {
    try {
      localStorage.setItem(ACTIVE_CONV_KEY, id);
    } catch (err) {
      console.warn('[STORAGE] Failed to set active conversation:', err);
    }
  }

  /**
   * Retrieves messages for a specific conversation ID.
   */
  public static getMessages(conversationId: string): ChatMessage[] {
    if (!conversationId) return [];
    try {
      const data = localStorage.getItem(MESSAGES_KEY);
      if (!data) return [];
      const allMessages: ChatMessage[] = JSON.parse(data);
      return allMessages
        .filter((m) => m.conversationId === conversationId)
        .sort((a, b) => a.timestamp - b.timestamp);
    } catch (err) {
      console.warn('[STORAGE] Failed to load messages:', err);
      return [];
    }
  }

  /**
   * Saves or updates a single message and automatically recalculates tags.
   */
  public static saveMessage(message: ChatMessage): void {
    if (!message || !message.conversationId) return;
    try {
      const data = localStorage.getItem(MESSAGES_KEY);
      let allMessages: ChatMessage[] = data ? JSON.parse(data) : [];

      const existingIndex = allMessages.findIndex((m) => m.id === message.id);
      if (existingIndex !== -1) {
        allMessages[existingIndex] = { ...allMessages[existingIndex], ...message };
      } else {
        allMessages.push(message);
      }

      localStorage.setItem(MESSAGES_KEY, JSON.stringify(allMessages));

      // Get all current messages for this conversation to recalculate tags
      const currentConvMessages = allMessages
        .filter((m) => m.conversationId === message.conversationId)
        .sort((a, b) => a.timestamp - b.timestamp);

      const conv = this.getConversation(message.conversationId);
      const autoTags = this.detectTopics(currentConvMessages, conv?.title);

      // Update conversation updatedAt timestamp & detected tags
      this.updateConversation(message.conversationId, {
        updatedAt: Date.now(),
        tags: autoTags,
      });
    } catch (err) {
      console.warn('[STORAGE] Failed to save message:', err);
    }
  }

  /**
   * Saves an entire batch of messages for a conversation and assigns tags.
   */
  public static saveAllMessagesForConversation(
    conversationId: string,
    messages: ChatMessage[]
  ): void {
    if (!conversationId) return;
    try {
      const data = localStorage.getItem(MESSAGES_KEY);
      let allMessages: ChatMessage[] = data ? JSON.parse(data) : [];

      // Remove previous messages for this conversation and append new ones
      allMessages = allMessages.filter((m) => m.conversationId !== conversationId);
      allMessages.push(...messages);

      localStorage.setItem(MESSAGES_KEY, JSON.stringify(allMessages));

      const conv = this.getConversation(conversationId);
      const autoTags = this.detectTopics(messages, conv?.title);

      this.updateConversation(conversationId, {
        updatedAt: Date.now(),
        tags: autoTags,
      });
    } catch (err) {
      console.warn('[STORAGE] Failed to batch save messages:', err);
    }
  }

  public static deleteMessagesForConversation(conversationId: string): void {
    try {
      const data = localStorage.getItem(MESSAGES_KEY);
      if (!data) return;
      const allMessages: ChatMessage[] = JSON.parse(data);
      const filtered = allMessages.filter((m) => m.conversationId !== conversationId);
      localStorage.setItem(MESSAGES_KEY, JSON.stringify(filtered));
    } catch (err) {
      console.warn('[STORAGE] Failed to delete messages for conversation:', err);
    }
  }

  /**
   * Retrieves all unique topic tags currently assigned across conversations with session counts.
   */
  public static getAllAssignedTags(): { tag: string; count: number; color?: string }[] {
    const convs = this.getConversations();
    const tagCountMap: Record<string, number> = {};

    for (const conv of convs) {
      if (conv.tags && conv.tags.length > 0) {
        for (const t of conv.tags) {
          tagCountMap[t] = (tagCountMap[t] || 0) + 1;
        }
      }
    }

    const taxonomyColorMap: Record<string, string> = {};
    for (const item of TOPIC_TAXONOMY) {
      taxonomyColorMap[item.label] = item.color;
    }

    return Object.entries(tagCountMap)
      .map(([tag, count]) => ({
        tag,
        count,
        color: taxonomyColorMap[tag] || 'indigo',
      }))
      .sort((a, b) => b.count - a.count);
  }

  /**
   * Searches locally across conversation titles, tags, and message contents.
   */
  public static searchConversations(
    query: string,
    filterTag?: string | null
  ): { conversation: Conversation; matchedCount: number }[] {
    const q = (query || '').toLowerCase().trim();
    const targetTag = filterTag && filterTag !== 'All' ? filterTag.toLowerCase() : null;

    const conversations = this.getConversations();
    const data = localStorage.getItem(MESSAGES_KEY);
    const allMessages: ChatMessage[] = data ? JSON.parse(data) : [];

    const results: { conversation: Conversation; matchedCount: number }[] = [];

    for (const conv of conversations) {
      // Check tag filter
      if (targetTag) {
        const hasTag = conv.tags?.some((t) => t.toLowerCase() === targetTag);
        if (!hasTag) continue;
      }

      if (!q) {
        results.push({ conversation: conv, matchedCount: 1 });
        continue;
      }

      const titleMatches = conv.title.toLowerCase().includes(q);
      const tagMatches = conv.tags?.some((t) => t.toLowerCase().includes(q));
      const convMessages = allMessages.filter((m) => m.conversationId === conv.id);
      const matchingMessages = convMessages.filter((m) =>
        m.text.toLowerCase().includes(q)
      );

      if (titleMatches || tagMatches || matchingMessages.length > 0) {
        results.push({
          conversation: conv,
          matchedCount:
            (titleMatches ? 3 : 0) +
            (tagMatches ? 2 : 0) +
            matchingMessages.length,
        });
      }
    }

    return results.sort((a, b) => b.matchedCount - a.matchedCount);
  }

  /**
   * Retrieves all saved generated & edited images.
   */
  public static getGeneratedImages(): GeneratedImageItem[] {
    try {
      const data = localStorage.getItem(IMAGES_KEY);
      if (!data) return [];
      const images: GeneratedImageItem[] = JSON.parse(data);
      return images.sort((a, b) => b.timestamp - a.timestamp);
    } catch (err) {
      console.warn('[STORAGE] Failed to load generated images:', err);
      return [];
    }
  }

  /**
   * Saves a generated or edited image to local gallery.
   */
  public static saveGeneratedImage(img: GeneratedImageItem): void {
    if (!img || !img.url) return;
    try {
      const list = this.getGeneratedImages();
      const existingIdx = list.findIndex((i) => i.id === img.id);
      if (existingIdx !== -1) {
        list[existingIdx] = { ...list[existingIdx], ...img };
      } else {
        list.unshift(img);
      }
      // Limit to latest 50 images to avoid exceeding localStorage quota
      const trimmed = list.slice(0, 50);
      localStorage.setItem(IMAGES_KEY, JSON.stringify(trimmed));
    } catch (err) {
      console.warn('[STORAGE] Failed to save generated image:', err);
    }
  }

  public static deleteGeneratedImage(id: string): void {
    try {
      const list = this.getGeneratedImages();
      const filtered = list.filter((i) => i.id !== id);
      localStorage.setItem(IMAGES_KEY, JSON.stringify(filtered));
    } catch (err) {
      console.warn('[STORAGE] Failed to delete generated image:', err);
    }
  }

  public static clearGeneratedImages(): void {
    try {
      localStorage.removeItem(IMAGES_KEY);
    } catch (err) {
      console.warn('[STORAGE] Failed to clear generated images:', err);
    }
  }
}
