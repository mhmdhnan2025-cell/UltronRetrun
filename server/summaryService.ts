import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { devanagariToRomanUrdu } from "./utils/transliterate";
import { getEffectiveGeminiApiKey } from "./apiKeyManager";

const SUMMARY_CANDIDATE_MODELS = [
  "gemini-4-hydrogen",
  "gemini-3.1-flash-lite",
];

export interface TranscriptMessage {
  role: string;
  text: string;
  timestamp?: number;
}

export async function summarizeConversation(
  title: string,
  messages: TranscriptMessage[]
): Promise<{ summary: string; modelUsed: string }> {
  const apiKey = getEffectiveGeminiApiKey();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in the environment settings.");
  }

  // If no messages or empty text
  const validMessages = (messages || []).filter(
    (m) => m && typeof m.text === "string" && m.text.trim().length > 0
  );

  if (validMessages.length === 0) {
    return {
      summary:
        "• **Session Status**: This transcript session has no recorded dialogue yet.\n" +
        "• **Action**: Start a live voice conversation or type a message with Ultron to record insights here.",
      modelUsed: "local-empty-guard",
    };
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });

  // Format transcript into clear chronological dialogue
  const formattedTranscript = validMessages
    .map((m) => {
      const speaker =
        m.role === "user" ? "User" : m.role === "assistant" || m.role === "model" ? "Ultron" : m.role;
      return `${speaker}: ${m.text.trim()}`;
    })
    .join("\n");

  const prompt = `You are an expert AI session summarizer for Ultron, an AI desktop companion.
Analyze the following conversation transcript from the session titled "${title || "Recorded Session"}".

Generate a clean, structured, and easy-to-read bulleted summary of this transcript session.
Use standard markdown bullet points with bold descriptive headers for scannability.

Include the following sections where relevant:
• **Session Overview**: 1 concise sentence capturing the primary objective or context of the conversation.
• **Key Discussions & Inquiries**: 2-5 bulleted points detailing the main topics, queries explored, and insights provided.
• **Actions & Tools Executed**: Any system actions, image creations, or tasks performed (if any occurred).
• **Decisions & Next Steps**: Key takeaways or follow-ups identified during the session.

Requirements:
- Every main point MUST be formatted as a markdown bullet point starting with a dash or bullet (e.g. "• **Topic**: details").
- Keep sentences concise, punchy, and informative.
- If the conversation contains Roman Urdu or mixed English/Urdu, write the summary in clear English while preserving any relevant terms in Roman Urdu.
- Do NOT output conversational filler or preamble like "Here is your summary". Start directly with the bulleted content.

Transcript:
${formattedTranscript}`;

  let lastError: any = null;

  for (const modelName of SUMMARY_CANDIDATE_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: {
          systemInstruction:
            "You produce elegant, structured, bulleted summaries of dialogue sessions. You format your output cleanly using markdown bullet points and bold leading terms.",
          ...(modelName.startsWith("gemini-4")
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
        },
      });

      const rawText = response.text || "";
      if (rawText.trim()) {
        const cleanSummary = devanagariToRomanUrdu(rawText.trim());
        return {
          summary: cleanSummary,
          modelUsed: modelName,
        };
      }
    } catch (err: any) {
      lastError = err;
      console.log(`[SUMMARY_MODEL_INFO] Model ${modelName} temporarily busy (${err?.status || err?.code || 'busy'}). Attempting fallback...`);
      // Wait briefly before attempting fallback model
      await new Promise((r) => setTimeout(r, 400));
    }
  }

  throw lastError || new Error("Failed to generate summary with Gemini models.");
}
