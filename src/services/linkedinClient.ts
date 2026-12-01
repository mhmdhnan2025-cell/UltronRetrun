export interface LinkedInPostItem {
  id: string;
  topic: string;
  tone: 'thought_leadership' | 'project_launch' | 'hiring' | 'milestone' | 'career_advice' | 'casual_pro';
  content: string;
  hashtags: string[];
  callToAction: string;
  createdAt: string;
  published: boolean;
  publishedAt?: string;
  shareUrl?: string;
}

export async function generateLinkedInPostDraft(payload: {
  topic: string;
  tone?: LinkedInPostItem['tone'];
  targetAudience?: string;
  keyPoints?: string[];
}): Promise<{ success: boolean; draft?: LinkedInPostItem; error?: string }> {
  try {
    const res = await fetch('/api/linkedin/draft', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function getLinkedInPosts(): Promise<{ success: boolean; posts: LinkedInPostItem[] }> {
  try {
    const res = await fetch('/api/linkedin/posts');
    return await res.json();
  } catch {
    return { success: false, posts: [] };
  }
}

export async function publishLinkedInDraft(postId: string): Promise<{
  success: boolean;
  post?: LinkedInPostItem;
  shareUrl?: string;
  apiPublished?: boolean;
  message?: string;
  error?: string;
}> {
  try {
    const res = await fetch('/api/linkedin/publish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ postId }),
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function deleteLinkedInDraft(postId: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/linkedin/post/${postId}`, { method: 'DELETE' });
    const data = await res.json();
    return Boolean(data.success);
  } catch {
    return false;
  }
}

export async function getLinkedInStatus(): Promise<{
  success: boolean;
  hasCredentials: boolean;
  hasToken: boolean;
  totalPosts: number;
  publishedCount: number;
}> {
  try {
    const res = await fetch('/api/linkedin/status');
    return await res.json();
  } catch {
    return { success: false, hasCredentials: false, hasToken: false, totalPosts: 0, publishedCount: 0 };
  }
}

export async function saveLinkedInCredentials(data: {
  clientId?: string;
  clientSecret?: string;
  accessToken?: string;
  memberUrn?: string;
}): Promise<{ success: boolean; hasCredentials: boolean }> {
  try {
    const res = await fetch('/api/linkedin/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return await res.json();
  } catch {
    return { success: false, hasCredentials: false };
  }
}
