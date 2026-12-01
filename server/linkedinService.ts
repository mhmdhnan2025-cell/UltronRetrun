import fs from "fs";
import path from "path";
import { GoogleGenAI } from "@google/genai";
import { getEffectiveGeminiApiKey } from "./apiKeyManager";

export interface LinkedInPostDraft {
  id: string;
  topic: string;
  tone: "thought_leadership" | "project_launch" | "hiring" | "milestone" | "career_advice" | "casual_pro";
  content: string;
  hashtags: string[];
  callToAction: string;
  createdAt: string;
  published: boolean;
  publishedAt?: string;
  shareUrl?: string;
}

export interface LinkedInConfig {
  clientId?: string;
  clientSecret?: string;
  accessToken?: string;
  memberUrn?: string;
}

const POSTS_FILE = path.join(process.cwd(), "linkedin_posts.json");
const CONFIG_FILE = path.join(process.cwd(), "linkedin_config.json");

function loadPosts(): LinkedInPostDraft[] {
  try {
    if (fs.existsSync(POSTS_FILE)) {
      return JSON.parse(fs.readFileSync(POSTS_FILE, "utf-8"));
    }
  } catch (err) {
    console.warn("[LINKEDIN_POSTS_LOAD_WARN]", err);
  }
  return [];
}

function savePosts(posts: LinkedInPostDraft[]) {
  try {
    fs.writeFileSync(POSTS_FILE, JSON.stringify(posts, null, 2), "utf-8");
  } catch (err) {
    console.warn("[LINKEDIN_POSTS_SAVE_WARN]", err);
  }
}

function loadConfig(): LinkedInConfig {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf-8"));
    }
  } catch (err) {
    console.warn("[LINKEDIN_CONFIG_LOAD_WARN]", err);
  }
  return {
    clientId: process.env.LINKEDIN_CLIENT_ID || "",
    clientSecret: process.env.LINKEDIN_CLIENT_SECRET || "",
    accessToken: process.env.LINKEDIN_ACCESS_TOKEN || "",
  };
}

export function saveLinkedInConfig(config: Partial<LinkedInConfig>): LinkedInConfig {
  const current = loadConfig();
  const merged = { ...current, ...config };
  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(merged, null, 2), "utf-8");
  } catch (err) {
    console.warn("[LINKEDIN_CONFIG_SAVE_WARN]", err);
  }
  return merged;
}

export function getLinkedInConfig(): LinkedInConfig {
  return loadConfig();
}

export function getSavedLinkedInPosts(): LinkedInPostDraft[] {
  return loadPosts();
}

/**
 * AI-assisted LinkedIn Post generation
 */
export async function generateLinkedInPost(params: {
  topic: string;
  tone?: LinkedInPostDraft["tone"];
  targetAudience?: string;
  keyPoints?: string[];
}): Promise<LinkedInPostDraft> {
  const tone = params.tone || "thought_leadership";
  const apiKey = getEffectiveGeminiApiKey();

  let generatedContent = "";
  let hashtags: string[] = ["#Technology", "#AI", "#Innovation", "#Productivity"];
  let callToAction = "What are your thoughts on this? Let me know in the comments below! 👇";

  if (apiKey) {
    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { "User-Agent": "aistudio-build" } },
      });

      const prompt = `You are an elite LinkedIn content creator and ghostwriter.
Create an engaging, viral-ready, authentic LinkedIn post based on the following:

Topic: ${params.topic}
Tone: ${tone}
Audience: ${params.targetAudience || "Professionals, engineers, entrepreneurs, founders"}
Key Points: ${params.keyPoints?.join(", ") || "Provide deep insights and actionable takeaway"}

Formatting Guidelines:
1. Hook: Start with a powerful 1-2 sentence hook that stops the scroll.
2. Structure: Use short 1-2 line paragraphs with breathing space (no giant text blocks).
3. Value: Deliver real insight, lessons learned, or tactical advice.
4. Call to Action: End with an engaging open-ended question to spark discussions.
5. Hashtags: Include 3-5 relevant, high-traffic professional hashtags.

Return a JSON object:
{
  "content": "Full formatted post text ready to paste",
  "hashtags": ["#Tag1", "#Tag2", "#Tag3"],
  "callToAction": "Question to end post with"
}
ONLY valid JSON output.`;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: { responseMimeType: "application/json" },
      });

      if (response.text) {
        const parsed = JSON.parse(response.text);
        generatedContent = parsed.content || "";
        if (parsed.hashtags) hashtags = parsed.hashtags;
        if (parsed.callToAction) callToAction = parsed.callToAction;
      }
    } catch (err) {
      console.warn("[LINKEDIN_AI_GEN_WARN]", err);
    }
  }

  if (!generatedContent) {
    generatedContent = `🚀 Excited to share an update on ${params.topic}!\n\nAs we continue pushing forward, here are 3 key lessons I've learned recently:\n\n1. Focus on real impact over noise.\n2. Iteration beats perfection every single time.\n3. Empowering your workflow with modern automation makes all the difference.\n\n${callToAction}\n\n${hashtags.join(" ")}`;
  }

  // Create shareable web intent URL
  const shareText = `${generatedContent}\n\n${hashtags.join(" ")}`;
  const shareUrl = `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(shareText)}`;

  const newDraft: LinkedInPostDraft = {
    id: `li_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    topic: params.topic,
    tone,
    content: generatedContent,
    hashtags,
    callToAction,
    createdAt: new Date().toISOString(),
    published: false,
    shareUrl,
  };

  const posts = loadPosts();
  posts.unshift(newDraft);
  savePosts(posts);

  return newDraft;
}

/**
 * Publishes or marks a LinkedIn post as published
 */
export async function publishLinkedInPost(postId: string): Promise<{
  success: boolean;
  post?: LinkedInPostDraft;
  shareUrl: string;
  apiPublished?: boolean;
  message: string;
}> {
  const posts = loadPosts();
  const post = posts.find((p) => p.id === postId);
  if (!post) {
    throw new Error(`LinkedIn post draft with id ${postId} not found.`);
  }

  const cfg = loadConfig();
  const fullText = `${post.content}\n\n${post.hashtags.join(" ")}`;
  const shareUrl = `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(fullText)}`;

  // If user provided a real LinkedIn API OAuth token, attempt direct UGC publish
  let apiPublished = false;
  if (cfg.accessToken && cfg.memberUrn) {
    try {
      const res = await fetch("https://api.linkedin.com/v2/ugcPosts", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.accessToken}`,
          "Content-Type": "application/json",
          "X-Restli-Protocol-Version": "2.0.0",
        },
        body: JSON.stringify({
          author: cfg.memberUrn,
          lifecycleState: "PUBLISHED",
          specificContent: {
            "com.linkedin.ugc.ShareContent": {
              shareCommentary: { text: fullText },
              shareMediaCategory: "NONE",
            },
          },
          visibility: {
            "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC",
          },
        }),
      });

      if (res.ok) {
        apiPublished = true;
      }
    } catch (err) {
      console.warn("[LINKEDIN_DIRECT_API_POST_WARN]", err);
    }
  }

  post.published = true;
  post.publishedAt = new Date().toISOString();
  post.shareUrl = shareUrl;
  savePosts(posts);

  return {
    success: true,
    post,
    shareUrl,
    apiPublished,
    message: apiPublished
      ? "Successfully published to your LinkedIn profile via API!"
      : "Draft prepared for publishing! Opened LinkedIn feed composer with content ready to share.",
  };
}

export function deleteLinkedInPost(postId: string): boolean {
  const posts = loadPosts();
  const filtered = posts.filter((p) => p.id !== postId);
  if (filtered.length !== posts.length) {
    savePosts(filtered);
    return true;
  }
  return false;
}
