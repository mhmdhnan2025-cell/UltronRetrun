import express from "express";
import http from "http";
import path from "path";
import fs from "fs";
import { WebSocketServer, WebSocket } from "ws";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Modality, ThinkingLevel } from "@google/genai";
import { setupGeminiLiveSession, LiveSessionManager } from "./server/geminiLive";
import { handleTextChat, handleTextChatStream, analyzeScreenSnapshot } from "./server/chatService";
import { summarizeConversation } from "./server/summaryService";
import { executeCompanionTool } from "./server/tools/toolHandler";
import { getSystemStatus } from "./server/tools/systemTools";
import { generateImageWithGemini, editImageWithGemini } from "./server/imageService";
import { devanagariToRomanUrdu } from "./server/utils/transliterate";
import {
  checkPythonBridgeHealth,
  executePythonWindowsTool,
  startPythonServiceProcess,
} from "./server/tools/pythonBridge";
import {
  getEffectiveGeminiApiKey,
  setCustomApiKey,
  clearCustomApiKey,
  getApiKeyStatus,
  setValidationResult,
} from "./server/apiKeyManager";
import {
  getRealBrowserState,
  updateRealBrowserState,
  subscribeToBrowserState,
  setupBrowserExtensionWebSocketServer,
  dispatchRealBrowserCommand,
} from "./server/browser/browserBridge";
import {
  handleWhatsAppWebhookVerify,
  handleWhatsAppWebhookIncoming,
  getWhatsAppConfig,
  saveWhatsAppConfig,
  sendWhatsAppMessage,
} from "./server/whatsappService";
import {
  listUnreadEmailsFromGmail,
  searchEmailsInGmail,
  getFullEmailDetails,
  sendEmailViaGmailApi,
  createGoogleCalendarEvent,
  listGoogleCalendarEvents,
  generateAiEmailInsights,
} from "./server/emailCalendarService";
import { searchPCFilesIntelligently, getFileAttachmentData } from "./server/tools/fileSearchEngine";
import {
  addScheduledEmailTask,
  evaluateTaskStatuses,
  executeScheduledTask,
  cancelScheduledTask,
  deleteScheduledTask,
} from "./server/scheduledEmailTasks";
import {
  setServerTokens,
  getServerAccessToken,
  setSpotifyUserSession,
  getSpotifyUserToken,
  getSpotifyUserProfile,
  getSpotifySessionInfo,
  clearSpotifyUserSession,
} from "./server/tokenStore";
import {
  searchSpotifyTracks,
  getSpotifyConfig,
  saveSpotifyConfig,
  getUserSpotifyProfile,
  getSpotifyUserDevices,
  playTrackOnSpotifyUser,
  pauseSpotifyUserPlayback,
  nextSpotifyUserTrack,
  previousSpotifyUserTrack,
  getSpotifyUserCurrentlyPlaying,
  exchangeSpotifyAuthCode,
} from "./server/spotifyService";
import {
  generateLinkedInPost,
  publishLinkedInPost,
  getSavedLinkedInPosts,
  deleteLinkedInPost,
  getLinkedInConfig,
  saveLinkedInConfig,
} from "./server/linkedinService";

dotenv.config();

// Attempt starting local Python service if available
startPythonServiceProcess();

const electronMode = process.env.MYRA_ELECTRON === "1";
const electronPort = electronMode ? process.env.MYRA_ELECTRON_PORT : undefined;
const PORT = Number(electronPort ?? 3000);
const HOST = electronMode ? "127.0.0.1" : "0.0.0.0";
if (electronMode && process.connected) {
  process.once("disconnect", () => process.exit(0));
}
const app = express();
app.use(express.json({ limit: "50mb" }));

// Handle unhandled process rejections and exceptions gracefully
process.on("uncaughtException", (err: any) => {
  console.warn("[PROCESS_UNCAUGHT_NOTICE]", err?.message || err);
});
process.on("unhandledRejection", (reason: any) => {
  console.warn("[PROCESS_UNHANDLED_REJECTION]", reason?.message || reason);
});

const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true, perMessageDeflate: false });
const browserWss = new WebSocketServer({ noServer: true, perMessageDeflate: false });
setupBrowserExtensionWebSocketServer(browserWss);

wss.on("error", (err) => {
  console.warn("[WSS_ERROR]", err?.message || err);
});

browserWss.on("error", (err) => {
  console.warn("[BROWSER_WSS_ERROR]", err?.message || err);
});

server.on("error", (err: any) => {
  if (err?.code === "EADDRINUSE" && electronMode && electronPort === undefined) {
    console.warn(`[SERVER_WARN] Port ${PORT} is busy. Selecting a free port for Ultron Desktop.`);
    server.listen(0, HOST);
    return;
  }
  if (err?.code === "EADDRINUSE") {
    console.warn(`[SERVER_WARN] Port ${PORT} is currently busy or being released.`);
  } else {
    console.error("[SERVER_ERROR]", err);
  }
  if (electronMode) process.exit(1);
});

function sendClientWsSafe(ws: WebSocket, payload: any) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    try {
      const data = typeof payload === "string" ? payload : JSON.stringify(payload);
      ws.send(data, (err) => {
        if (err) {
          // Prevent unhandled senderOnError
        }
      });
    } catch (err) {
      // Ignored
    }
  }
}

// Handle WebSocket upgrade explicitly to avoid conflicts
server.on("upgrade", (request, socket, head) => {
  socket.on("error", (err) => {
    console.warn("[SOCKET_UPGRADE_ERROR]", err?.message || err);
  });

  try {
    const url = new URL(request.url || "", `http://${request.headers.host || "localhost"}`);
    if (url.pathname === "/live") {
      (socket as any).setNoDelay?.(true);
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    } else if (url.pathname === "/api/browser/ws") {
      browserWss.handleUpgrade(request, socket, head, (ws) => {
        browserWss.emit("connection", ws, request);
      });
    } else {
      socket.destroy();
    }
  } catch (err) {
    console.warn("[WS_UPGRADE_WARN]", err);
    socket.destroy();
  }
});

// Official Gemini Live Native Audio Voices Registry
export const GEMINI_LIVE_VOICES = [
  {
    id: "Kore",
    name: "Kore",
    gender: "Female",
    tone: "Warm, expressive, natural conversational tone. Excellent for Pakistani Urdu and English.",
    category: "female",
    recommended: true,
  },
  {
    id: "Aoede",
    name: "Aoede",
    gender: "Female",
    tone: "Dynamic, bright, confident, and melodious female voice.",
    category: "female",
    recommended: false,
  },
  {
    id: "Zephyr",
    name: "Zephyr",
    gender: "Female",
    tone: "Calm, gentle, smooth, and soothing female tone.",
    category: "female",
    recommended: false,
  },
  {
    id: "Leda",
    name: "Leda",
    gender: "Female",
    tone: "Youthful, articulate, poised, and engaging voice.",
    category: "female",
    recommended: false,
  },
  {
    id: "Vega",
    name: "Vega",
    gender: "Female",
    tone: "Smooth, articulate, refined, and conversational.",
    category: "female",
    recommended: false,
  },
  {
    id: "Lyra",
    name: "Lyra",
    gender: "Female",
    tone: "Vibrant, radiant, lively, and expressive.",
    category: "female",
    recommended: false,
  },
  {
    id: "Fenrir",
    name: "Fenrir",
    gender: "Male",
    tone: "Energetic, confident, deep, and assertive voice.",
    category: "male",
    recommended: false,
  },
  {
    id: "Charon",
    name: "Charon",
    gender: "Male",
    tone: "Deep, calm, resonant, and authoritative tone.",
    category: "male",
    recommended: false,
  },
  {
    id: "Orus",
    name: "Orus",
    gender: "Male",
    tone: "Direct, steady, clear, and confident.",
    category: "male",
    recommended: false,
  },
  {
    id: "Puck",
    name: "Puck",
    gender: "Gender Neutral",
    tone: "Playful, upbeat, cheerful, and energetic companion.",
    category: "neutral",
    recommended: false,
  },
];

// API Routes
app.get("/api/health", (req, res) => {
  const effectiveKey = getEffectiveGeminiApiKey();
  res.json({
    status: "ok",
    hasApiKey: Boolean(effectiveKey),
    time: new Date().toISOString(),
  });
});

// Gemini API Key Management Endpoints (Supports local/external runtime settings)
app.get("/api/gemini/status", (req, res) => {
  res.json(getApiKeyStatus());
});

app.post("/api/gemini/key", (req, res) => {
  const { apiKey } = req.body || {};
  if (typeof apiKey !== "string" || !apiKey.trim()) {
    return res.status(400).json({ error: "Gemini API key required." });
  }
  try {
    setCustomApiKey(apiKey);
    res.json({ success: true, ...getApiKeyStatus() });
  } catch {
    res.status(500).json({ error: "Could not save the Gemini key on this device." });
  }
});

app.delete("/api/gemini/key", (req, res) => {
  try {
    clearCustomApiKey();
    res.json({ success: true, ...getApiKeyStatus() });
  } catch {
    res.status(500).json({ error: "Could not remove the saved Gemini key from this device." });
  }
});

app.post("/api/gemini/test", async (req, res) => {
  const startTime = Date.now();
  try {
    const rawProvidedKey = req.body?.apiKey;
    const testKey = (typeof rawProvidedKey === "string" && rawProvidedKey.trim().length > 0)
      ? rawProvidedKey.trim()
      : getEffectiveGeminiApiKey();

    if (!testKey) {
      setValidationResult({
        status: "not_configured",
        message: "No Gemini API key provided or configured.",
      });
      return res.status(400).json({
        success: false,
        status: "not_configured",
        error: "No Gemini API key provided or configured.",
        apiKeyStatus: getApiKeyStatus(),
      });
    }

    const testAi = new GoogleGenAI({
      apiKey: testKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });

    // Test with candidate models for fast and reliable response.
    // gemini-4-hydrogen is the latest fast Gemini 4 Flash model.
    const candidateModels = [
      "gemini-4-hydrogen",
      "gemini-3.1-flash-lite",
    ];

    let verifiedModel = "";
    let pingResponse = "";
    let lastErr: any = null;

    for (const model of candidateModels) {
      try {
        const result = await testAi.models.generateContent({
          model,
          contents: "ping",
          ...(model.startsWith("gemini-4")
            ? { config: { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } }
            : {}),
        });
        if (result && result.text) {
          verifiedModel = model;
          pingResponse = result.text.trim();
          break;
        }
      } catch (err: any) {
        lastErr = err;
        const msg = (err?.message || "").toLowerCase();
        // If API key is invalid or unauthorized, do not retry other models
        if (
          msg.includes("api_key_invalid") ||
          msg.includes("invalid api key") ||
          msg.includes("unauthenticated") ||
          msg.includes("403") ||
          msg.includes("401") ||
          msg.includes("permission_denied")
        ) {
          throw err;
        }
      }
    }

    if (!verifiedModel && lastErr) {
      throw lastErr;
    }

    const latencyMs = Date.now() - startTime;
    const validationData = {
      status: "connected" as const,
      latencyMs,
      message: `Gemini API connected successfully via ${verifiedModel || "gemini-4-hydrogen"} in ${latencyMs}ms.`,
      testedModel: verifiedModel || "gemini-4-hydrogen",
    };

    setValidationResult(validationData);

    return res.json({
      success: true,
      status: "connected",
      latencyMs,
      testedModel: verifiedModel || "gemini-4-hydrogen",
      message: validationData.message,
      pingResponse: pingResponse.slice(0, 100),
      apiKeyStatus: getApiKeyStatus(),
    });
  } catch (err: any) {
    const latencyMs = Date.now() - startTime;
    let errMsg = err?.message || String(err);
    try {
      const parsed = JSON.parse(errMsg);
      if (parsed?.error?.message) {
        errMsg = parsed.error.message;
      }
    } catch {}

    const lower = errMsg.toLowerCase();
    const isInvalid =
      lower.includes("api_key_invalid") ||
      lower.includes("invalid api key") ||
      lower.includes("unauthenticated") ||
      lower.includes("403") ||
      lower.includes("401") ||
      lower.includes("permission_denied");
    const isQuota =
      lower.includes("429") ||
      lower.includes("resource has been exhausted") ||
      lower.includes("quota");

    const status = isInvalid ? "invalid_key" : isQuota ? "quota_exhausted" : "error";
    const userMessage = isInvalid
      ? "The provided Gemini API Key is invalid or expired."
      : isQuota
      ? "Gemini API rate limit or quota reached (429). The key is valid, but temporarily rate-limited."
      : errMsg;

    setValidationResult({
      status,
      latencyMs,
      message: userMessage,
    });

    return res.status(400).json({
      success: false,
      status,
      latencyMs,
      error: userMessage,
      apiKeyStatus: getApiKeyStatus(),
    });
  }
});

app.get("/api/voices", (req, res) => {
  res.json({
    voices: GEMINI_LIVE_VOICES,
    defaultVoice: "Kore",
  });
});

// In-memory cache for pre-synthesized voice preview clips
const voicePreviewCache = new Map<string, { audioBase64: string; mimeType: string }>();

// Quota and rate-limit backoff tracking for Gemini preview TTS
let ttsCooldownUntil = 0;

function cleanSpeechTextServer(rawText: string): string {
  if (!rawText) return "";
  let text = devanagariToRomanUrdu(rawText);
  // Remove code blocks
  text = text.replace(/```[\s\S]*?```/g, " ");
  text = text.replace(/`([^`]+)`/g, "$1");
  // Remove markdown headers
  text = text.replace(/^#{1,6}\s+/gm, "");
  // Remove markdown links
  text = text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
  // Remove bold / italic symbols
  text = text.replace(/[*_]{1,3}([^*_]+)[*_]{1,3}/g, "$1");
  // Remove list indicators
  text = text.replace(/^\s*[-*+>]\s+/gm, "");
  text = text.replace(/^\s*\d+\.\s+/gm, "");
  // Remove URLs
  text = text.replace(/https?:\/\/\S+/gi, "");
  // Remove emojis
  text = text.replace(
    /[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu,
    ""
  );
  return text.replace(/\s+/g, " ").trim();
}

app.post("/api/voice/preview", async (req, res) => {
  try {
    const { voiceName = "Kore", language = "en", text } = req.body;
    const cleanText = cleanSpeechTextServer(text || "");
    const sampleText = cleanText || (language === "ur"
      ? "Haan bilkul, main yahin hoon. Batao kya karna hai?"
      : "Hey, I'm here. What would you like to do?");

    const cacheKey = `${voiceName}_${language}_${sampleText.trim()}`;

    if (voicePreviewCache.has(cacheKey)) {
      const cached = voicePreviewCache.get(cacheKey)!;
      return res.json({
        success: true,
        audio: cached.audioBase64,
        audioBase64: cached.audioBase64,
        mimeType: cached.mimeType,
        voiceName,
        cached: true,
      });
    }

    // Reset any stale cooldown
    const now = Date.now();
    const apiKey = getEffectiveGeminiApiKey();
    if (!apiKey) {
      return res.status(400).json({ error: "GEMINI_API_KEY not configured. Please set your API key in Settings." });
    }

    const ai = new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });

    const ttsText = sampleText.trim();
    if (!ttsText) {
      return res.status(400).json({ error: "No text provided for speech synthesis" });
    }

    let audioData: string | null = null;
    let mimeType = "audio/pcm;rate=24000";
    let isRateLimited = false;

    // If TTS models are in quota cooldown, bypass them to avoid repeated 429 errors
    if (now >= ttsCooldownUntil) {
      try {
        const responseStream = await ai.models.generateContentStream({
          model: "gemini-3.8-flash-lite-tts",
          contents: [{ role: "user", parts: [{ text: ttsText }] }],
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: voiceName || "Kore",
                },
              },
            },
          },
        });

        const pcmChunks: Buffer[] = [];
        for await (const chunk of responseStream) {
          const parts = chunk.candidates?.[0]?.content?.parts || [];
          for (const part of parts) {
            if (part.inlineData?.data) {
              pcmChunks.push(Buffer.from(part.inlineData.data, "base64"));
            }
          }
        }

        if (pcmChunks.length > 0) {
          const rawPcm = Buffer.concat(pcmChunks);
          audioData = rawPcm.toString("base64");
          mimeType = "audio/pcm;rate=24000";
          console.log(`[TTS] Synthesized ${rawPcm.length} bytes raw PCM using gemini-3.8-flash-lite-tts for voice: ${voiceName}`);
        }
      } catch (tErr: any) {
        const msg = String(tErr?.message || "");
        if (
          msg.includes("429") ||
          msg.includes("quota") ||
          msg.includes("RESOURCE_EXHAUSTED") ||
          msg.includes("Quota exceeded")
        ) {
          isRateLimited = true;
          ttsCooldownUntil = Date.now() + 5 * 60 * 1000;
          console.log(`[TTS] TTS model quota reached; pausing synthesis briefly.`);
        } else {
          console.warn(`[TTS] gemini-3.8-flash-lite-tts notice: ${msg.slice(0, 140)}`);
        }
      }
    }

    if (!audioData) {
      return res.json({
        success: false,
        audio: null,
        audioBase64: null,
        error: isRateLimited ? "Gemini TTS quota exceeded" : "Voice output temporarily unavailable.",
        message: "Voice output temporarily unavailable.",
        voiceName,
        text: sampleText,
      });
    }

    if (voicePreviewCache.size > 150) {
      voicePreviewCache.clear();
    }
    voicePreviewCache.set(cacheKey, { audioBase64: audioData, mimeType });

    res.json({
      success: true,
      audio: audioData,
      audioBase64: audioData,
      mimeType,
      voiceName,
      text: sampleText,
    });
  } catch (err: any) {
    console.error("[TTS_ERROR]", err);
    res.status(500).json({
      success: false,
      error: err?.message || "Internal TTS synthesis error",
      voiceName: req.body?.voiceName || "Kore",
      text: req.body?.text || "",
    });
  }
});

app.get("/api/system/status", async (req, res) => {
  try {
    const status = await getSystemStatus();
    res.json(status);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/chat", async (req, res) => {
  try {
    const { message, history } = req.body;
    if (!message) {
      return res.status(400).json({ error: "Message is required" });
    }
    const result = await handleTextChat(message, history || []);
    res.json(result);
  } catch (err: any) {
    console.error("[API_CHAT_ERROR]", err);
    res.status(500).json({ error: err.message || "Failed to process chat" });
  }
});

app.post("/api/chat/stream", async (req, res) => {
  try {
    const { message, history } = req.body;
    if (!message) {
      return res.status(400).json({ error: "Message is required" });
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    const stream = handleTextChatStream(message, history || []);
    for await (const chunk of stream) {
      res.write(`data: ${JSON.stringify(chunk)}\n\n`);
    }
    res.end();
  } catch (err: any) {
    console.error("[API_CHAT_STREAM_ERROR]", err);
    if (!res.headersSent) {
      res.status(500).json({ error: err.message || "Failed to process chat stream" });
    } else {
      res.write(`data: ${JSON.stringify({ type: "error", error: err.message })}\n\n`);
      res.end();
    }
  }
});

app.post("/api/screen/analyze", async (req, res) => {
  try {
    const { image, prompt } = req.body;
    if (!image) {
      return res.status(400).json({ error: "Image data is required" });
    }
    const result = await analyzeScreenSnapshot(image, prompt);
    res.json(result);
  } catch (err: any) {
    console.error("[API_SCREEN_ERROR]", err);
    res.status(500).json({ error: err.message || "Screen analysis failed" });
  }
});

// Transcript Session Summary Endpoint (using gemini-3.8-flash)
app.post("/api/conversation/summarize", async (req, res) => {
  try {
    const { title, messages } = req.body;
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: "Messages array is required." });
    }
    const result = await summarizeConversation(title || "Conversation", messages);
    res.json({ success: true, ...result });
  } catch (err: any) {
    console.error("[API_SUMMARIZE_ERROR]", err);
    res.status(500).json({ error: err.message || "Failed to summarize conversation" });
  }
});

// Image Generation Endpoint (using gemini-3.1-flash-image-preview)
app.post("/api/images/generate", async (req, res) => {
  try {
    const { prompt, aspectRatio, imageSize, style } = req.body;
    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return res.status(400).json({ error: "Prompt is required for image generation" });
    }

    const result = await generateImageWithGemini({
      prompt,
      aspectRatio,
      imageSize,
      style,
    });

    if (!result.success) {
      return res.status(500).json({ error: result.error || "Failed to generate image" });
    }

    res.json(result);
  } catch (err: any) {
    console.error("[API_IMAGE_GENERATE_ERROR]", err);
    res.status(500).json({ error: err.message || "Failed to generate image" });
  }
});

// Image Editing Endpoint (using gemini-3.1-flash-image-preview)
app.post("/api/images/edit", async (req, res) => {
  try {
    const { prompt, image, aspectRatio, imageSize } = req.body;
    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return res.status(400).json({ error: "Prompt instruction is required for editing" });
    }
    if (!image) {
      return res.status(400).json({ error: "Source image is required for editing" });
    }

    const result = await editImageWithGemini({
      prompt,
      base64Image: image,
      aspectRatio,
      imageSize,
    });

    if (!result.success) {
      return res.status(500).json({ error: result.error || "Failed to edit image" });
    }

    res.json(result);
  } catch (err: any) {
    console.error("[API_IMAGE_EDIT_ERROR]", err);
    res.status(500).json({ error: err.message || "Failed to edit image" });
  }
});

app.post("/api/tools/execute", async (req, res) => {
  try {
    const { name, args } = req.body;
    if (!name) {
      return res.status(400).json({ error: "Tool name required" });
    }
    const result = await executeCompanionTool(name, args || {});
    res.json(result);
  } catch (err: any) {
    console.error("[API_TOOL_ERROR]", err);
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// WHATSAPP META CLOUD API WEBHOOK ENDPOINTS
// ==========================================
// 1. Verification Handshake (Meta tests this when saving Callback URL in developer portal)
app.get("/api/whatsapp/webhook", handleWhatsAppWebhookVerify);
app.get("/webhook", handleWhatsAppWebhookVerify);
app.get("/api/webhook", handleWhatsAppWebhookVerify);

// 2. Incoming Messages & Events Webhook
app.post("/api/whatsapp/webhook", handleWhatsAppWebhookIncoming);
app.post("/webhook", handleWhatsAppWebhookIncoming);
app.post("/api/webhook", handleWhatsAppWebhookIncoming);

// 3. Webhook Settings & Status APIs for Settings UI
app.get("/api/whatsapp/config", (req, res) => {
  try {
    const cfg = getWhatsAppConfig();
    res.json({
      success: true,
      verifyToken: cfg.verifyToken,
      phoneNumberId: cfg.phoneNumberId,
      hasAccessToken: !!cfg.accessToken,
      allowedNumbers: cfg.allowedNumbers,
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post("/api/whatsapp/config", (req, res) => {
  try {
    const { verifyToken, accessToken, phoneNumberId, allowedNumbers } = req.body;
    const updated = saveWhatsAppConfig({
      verifyToken: verifyToken?.trim(),
      accessToken: accessToken?.trim(),
      phoneNumberId: phoneNumberId?.trim(),
      allowedNumbers: Array.isArray(allowedNumbers) ? allowedNumbers : undefined,
    });
    res.json({
      success: true,
      verifyToken: updated.verifyToken,
      phoneNumberId: updated.phoneNumberId,
      hasAccessToken: !!updated.accessToken,
      allowedNumbers: updated.allowedNumbers,
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post("/api/whatsapp/test-send", async (req, res) => {
  try {
    const { to, message } = req.body;
    if (!to || !message) {
      return res.status(400).json({ error: "Recipient phone number ('to') and 'message' are required" });
    }
    const result = await sendWhatsAppMessage(to, message);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// AI EMAIL & CALENDAR AUTOMATION ENDPOINTS
// ==========================================

// Token synchronization endpoint from frontend in-memory store
app.post("/api/email/sync-tokens", (req, res) => {
  try {
    const { personalToken, universityToken } = req.body || {};
    setServerTokens({
      personal: personalToken || null,
      university: universityToken || null,
    });
    res.json({ success: true, message: "OAuth tokens synced to server session." });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Check unread emails without marking them as read (Zero-Open Inbox Intelligence)
app.post("/api/email/unread", async (req, res) => {
  try {
    const { account = "personal", maxResults = 15 } = req.body || {};
    const bearer = req.headers.authorization?.replace(/^Bearer\s+/i, "");
    const token = bearer || getServerAccessToken(account as any);

    if (!token) {
      return res.status(401).json({
        success: false,
        error: "Google account not authenticated. Please click 'Sign in with Google' in the Email Hub.",
      });
    }

    const result = await listUnreadEmailsFromGmail(token, account as any, maxResults);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Natural Language / Query Email Search
app.post("/api/email/search", async (req, res) => {
  try {
    const { query, account = "personal", maxResults = 20 } = req.body || {};
    if (!query) {
      return res.status(400).json({ success: false, error: "Search query required." });
    }
    const bearer = req.headers.authorization?.replace(/^Bearer\s+/i, "");
    const token = bearer || getServerAccessToken(account as any);

    if (!token) {
      return res.status(401).json({ success: false, error: "Google account not authenticated." });
    }

    const result = await searchEmailsInGmail(token, query, account as any, maxResults);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Email Details
app.post("/api/email/details", async (req, res) => {
  try {
    const { messageId } = req.body || {};
    if (!messageId) {
      return res.status(400).json({ success: false, error: "messageId required." });
    }
    const bearer = req.headers.authorization?.replace(/^Bearer\s+/i, "");
    const token = bearer || getServerAccessToken();

    if (!token) {
      return res.status(401).json({ success: false, error: "Google account not authenticated." });
    }

    const result = await getFullEmailDetails(token, messageId);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Send Email (Supports Sensitive Action Confirmation & Attachments)
app.post("/api/email/send", async (req, res) => {
  try {
    const { to, subject, body, cc, bcc, account = "personal", attachmentFilePaths, confirmed } = req.body || {};

    if (!to || !subject || !body) {
      return res.status(400).json({ success: false, error: "Missing required fields: to, subject, or body." });
    }

    if (confirmed === false) {
      return res.status(400).json({
        success: false,
        requires_confirmation: true,
        message: "Send operation cancelled or awaiting confirmation.",
      });
    }

    const bearer = req.headers.authorization?.replace(/^Bearer\s+/i, "");
    const token = bearer || getServerAccessToken(account as any);

    if (!token) {
      return res.status(401).json({ success: false, error: "Google account not authenticated." });
    }

    const attachmentPayloads: Array<{ filename: string; mimeType: string; base64Data: string }> = [];
    if (attachmentFilePaths && Array.isArray(attachmentFilePaths)) {
      for (const p of attachmentFilePaths) {
        const att = getFileAttachmentData(p);
        if (att.success && att.base64Data) {
          attachmentPayloads.push({
            filename: att.filename,
            mimeType: att.mimeType,
            base64Data: att.base64Data,
          });
        }
      }
    }

    const result = await sendEmailViaGmailApi(token, {
      to,
      subject,
      body,
      cc,
      bcc,
      attachments: attachmentPayloads,
    });

    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// AI Email Insights: 2-Sentence Summary, Classification & Smart Replies
app.post("/api/email/insights", async (req, res) => {
  try {
    const { subject = "", sender = "", body = "" } = req.body || {};
    const insights = await generateAiEmailInsights(subject, sender, body);
    res.json({ success: true, insights });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Intelligent PC File Search for Attachments (Resumes, Reports, CVs, etc.)
app.post("/api/files/search-pc", async (req, res) => {
  try {
    const { query = "", preferredExtensions, customStartPath } = req.body || {};
    if (!query.trim()) {
      return res.status(400).json({ success: false, error: "Search query required." });
    }
    const result = await searchPCFilesIntelligently(query, {
      preferredExtensions,
      customStartPath,
    });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Persistent Scheduled Email Tasks Endpoints
app.get("/api/email/scheduled", (req, res) => {
  try {
    const statuses = evaluateTaskStatuses();
    res.json({
      success: true,
      overdueTasks: statuses.overdueTasks,
      pendingTasks: statuses.pendingTasks,
      allTasks: statuses.allTasks,
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post("/api/email/schedule", (req, res) => {
  try {
    const {
      recipient,
      recipientName,
      subject,
      body,
      account,
      scheduledTime,
      attachments,
      autoSendAuthorized,
    } = req.body || {};

    if (!recipient || !subject || !body || !scheduledTime) {
      return res.status(400).json({
        success: false,
        error: "recipient, subject, body, and scheduledTime are required.",
      });
    }

    const task = addScheduledEmailTask({
      recipient,
      recipientName,
      subject,
      body,
      account,
      scheduledTime,
      attachments,
      autoSendAuthorized,
    });

    res.json({ success: true, task });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post("/api/email/scheduled/:id/execute", async (req, res) => {
  try {
    const taskId = req.params.id;
    const bearer = req.headers.authorization?.replace(/^Bearer\s+/i, "");
    const token = bearer || getServerAccessToken();

    const result = await executeScheduledTask(taskId, token || undefined);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete("/api/email/scheduled/:id", (req, res) => {
  try {
    const taskId = req.params.id;
    const deleted = deleteScheduledTask(taskId);
    res.json({ success: deleted });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Google Calendar Endpoints
app.post("/api/calendar/events", async (req, res) => {
  try {
    const { maxResults = 10 } = req.body || {};
    const bearer = req.headers.authorization?.replace(/^Bearer\s+/i, "");
    const token = bearer || getServerAccessToken();

    if (!token) {
      return res.status(401).json({ success: false, error: "Google account not authenticated." });
    }

    const result = await listGoogleCalendarEvents(token, maxResults);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post("/api/calendar/create", async (req, res) => {
  try {
    const { summary, description, startDateTime, endDateTime, location, attendees } = req.body || {};
    if (!summary || !startDateTime || !endDateTime) {
      return res.status(400).json({ success: false, error: "summary, startDateTime, and endDateTime required." });
    }

    const bearer = req.headers.authorization?.replace(/^Bearer\s+/i, "");
    const token = bearer || getServerAccessToken();

    if (!token) {
      return res.status(401).json({ success: false, error: "Google account not authenticated." });
    }

    const result = await createGoogleCalendarEvent(token, {
      summary,
      description,
      startDateTime,
      endDateTime,
      location,
      attendees,
    });

    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Background Worker: Checks scheduled tasks every 30s for auto-send authorization
setInterval(async () => {
  try {
    const { overdueTasks } = evaluateTaskStatuses();
    for (const task of overdueTasks) {
      if (task.autoSendAuthorized && task.status === "overdue") {
        const token = getServerAccessToken(task.account);
        if (token) {
          console.log(`[SCHEDULED_EMAIL_AUTO_SEND] Executing auto-authorized task ${task.id} for ${task.recipient}`);
          await executeScheduledTask(task.id, token);
        }
      }
    }
  } catch (err) {
    console.warn("[SCHEDULED_TASK_INTERVAL_WARN]", err);
  }
}, 30000);

// ==========================================
// SPOTIFY REAL PLUGIN API ENDPOINTS
// ==========================================
app.get("/api/spotify/status", (req, res) => {
  try {
    const cfg = getSpotifyConfig();
    const session = getSpotifySessionInfo();
    res.json({
      success: true,
      hasCredentials: Boolean(cfg.clientId && cfg.clientSecret),
      hasToken: Boolean(cfg.accessToken || session.isConnected),
      isConnected: session.isConnected,
      userProfile: session.userProfile,
      clientId: cfg.clientId ? `${cfg.clientId.slice(0, 4)}...${cfg.clientId.slice(-4)}` : null,
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// OAuth: Get Authorization URL for popup
app.get("/api/spotify/auth-url", (req, res) => {
  try {
    const cfg = getSpotifyConfig();
    const clientId = cfg.clientId || process.env.SPOTIFY_CLIENT_ID;
    if (!clientId) {
      return res.status(400).json({
        success: false,
        error: "Spotify Client ID not configured. Please add your Client ID in Spotify settings.",
      });
    }

    const origin = req.query.origin as string;
    const fallbackOrigin = process.env.APP_URL || `${req.protocol}://${req.get("host")}`;
    const baseOrigin = origin || fallbackOrigin;
    const redirectUri = `${baseOrigin}/api/spotify/callback`;

    const scopes = [
      "user-read-playback-state",
      "user-modify-playback-state",
      "user-read-currently-playing",
      "streaming",
      "app-remote-control",
      "playlist-read-private",
      "user-read-email",
      "user-read-private",
    ].join(" ");

    const state = Math.random().toString(36).substring(2, 12);
    const authUrl = `https://accounts.spotify.com/authorize?${new URLSearchParams({
      response_type: "code",
      client_id: clientId,
      scope: scopes,
      redirect_uri: redirectUri,
      state,
      show_dialog: "true",
    }).toString()}`;

    res.json({ success: true, url: authUrl, redirectUri });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// OAuth: Callback route (handles code exchange, sends postMessage to opener, closes popup)
app.get(["/api/spotify/callback", "/api/spotify/callback/"], async (req, res) => {
  try {
    const { code, error } = req.query;
    if (error) {
      return res.send(`
        <html>
          <body style="background:#121212;color:#f87171;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;">
            <div style="text-align:center;padding:20px;">
              <h2>Spotify Connection Failed</h2>
              <p>${error}</p>
              <button onclick="window.close()" style="background:#333;color:white;padding:8px 16px;border:none;border-radius:8px;cursor:pointer;">Close Window</button>
            </div>
          </body>
        </html>
      `);
    }

    if (!code || typeof code !== "string") {
      return res.status(400).send("Authorization code missing.");
    }

    const host = req.get("host");
    const redirectUri = `${req.protocol}://${host}/api/spotify/callback`;

    const tokenRes = await exchangeSpotifyAuthCode(code, redirectUri);
    if (!tokenRes.success || !tokenRes.accessToken) {
      return res.send(`
        <html>
          <body style="background:#121212;color:#f87171;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;">
            <div style="text-align:center;padding:20px;">
              <h2>Token Exchange Error</h2>
              <p>${tokenRes.error || "Failed to exchange authorization code."}</p>
              <button onclick="window.close()" style="background:#333;color:white;padding:8px 16px;border:none;border-radius:8px;cursor:pointer;">Close Window</button>
            </div>
          </body>
        </html>
      `);
    }

    // Save user session
    setSpotifyUserSession({
      userToken: tokenRes.accessToken,
      refreshToken: tokenRes.refreshToken,
      expiresIn: tokenRes.expiresIn,
      userProfile: tokenRes.userProfile,
    });

    res.send(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Spotify Connected</title>
          <style>
            body {
              background: #0d0f17;
              color: white;
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
              display: flex;
              align-items: center;
              justify-content: center;
              height: 100vh;
              margin: 0;
            }
            .card {
              text-align: center;
              padding: 2.5rem;
              background: rgba(255,255,255,0.04);
              border: 1px solid rgba(16, 185, 129, 0.3);
              border-radius: 20px;
              box-shadow: 0 10px 30px rgba(0,0,0,0.5);
              max-width: 360px;
            }
            .badge {
              display: inline-block;
              width: 48px;
              height: 48px;
              border-radius: 50%;
              background: #10b981;
              color: black;
              line-height: 48px;
              font-size: 24px;
              font-weight: bold;
              margin-bottom: 16px;
            }
            h2 { margin: 0 0 8px; font-size: 20px; color: #10b981; }
            p { margin: 0; font-size: 13px; color: rgba(255,255,255,0.6); }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="badge">✓</div>
            <h2>Spotify Connected!</h2>
            <p>Welcome, ${tokenRes.userProfile?.displayName || "Music Fan"}! Ultron is ready to play your music. Closing window...</p>
          </div>
          <script>
            try {
              if (window.opener) {
                window.opener.postMessage({
                  type: 'SPOTIFY_AUTH_SUCCESS',
                  token: ${JSON.stringify(tokenRes.accessToken)},
                  user: ${JSON.stringify(tokenRes.userProfile)}
                }, '*');
                setTimeout(() => window.close(), 600);
              } else {
                setTimeout(() => { window.location.href = '/'; }, 1000);
              }
            } catch(e) {
              setTimeout(() => window.close(), 1000);
            }
          </script>
        </body>
      </html>
    `);
  } catch (err: any) {
    res.status(500).send(`Server error: ${err.message}`);
  }
});

// Set User Token directly (e.g. pasted developer token or OAuth token)
app.post("/api/spotify/user-token", async (req, res) => {
  try {
    const { token } = req.body || {};
    if (!token || typeof token !== "string") {
      return res.status(400).json({ success: false, error: "Access token is required" });
    }

    const profileRes = await getUserSpotifyProfile(token.trim());
    if (!profileRes.success || !profileRes.profile) {
      return res.status(401).json({
        success: false,
        error: "Invalid or expired Spotify token. Please generate a fresh token.",
      });
    }

    setSpotifyUserSession({
      userToken: token.trim(),
      userProfile: profileRes.profile,
    });

    const devRes = await getSpotifyUserDevices(token.trim());

    res.json({
      success: true,
      userProfile: profileRes.profile,
      devices: devRes.devices,
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Get Current User Session & Profile
app.get("/api/spotify/session", async (req, res) => {
  try {
    const session = getSpotifySessionInfo();
    if (!session.isConnected || !session.userProfile) {
      return res.json({ success: true, isConnected: false });
    }
    const token = getSpotifyUserToken();
    let devices: any[] = [];
    if (token) {
      const devRes = await getSpotifyUserDevices(token);
      devices = devRes.devices || [];
    }
    res.json({
      success: true,
      isConnected: true,
      userProfile: session.userProfile,
      devices,
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Disconnect User Spotify Session
app.post("/api/spotify/disconnect", (req, res) => {
  try {
    clearSpotifyUserSession();
    res.json({ success: true, message: "Spotify disconnected successfully." });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Get User Devices
app.get("/api/spotify/devices", async (req, res) => {
  try {
    const token = getSpotifyUserToken();
    if (!token) {
      return res.status(401).json({ success: false, error: "Spotify not connected" });
    }
    const result = await getSpotifyUserDevices(token);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Remote Playback: Play Track URI on User Device
app.post("/api/spotify/play", async (req, res) => {
  try {
    const { spotifyUri, deviceId } = req.body || {};
    if (!spotifyUri) {
      return res.status(400).json({ success: false, error: "spotifyUri is required" });
    }

    const token = getSpotifyUserToken();
    if (!token) {
      return res.status(401).json({
        success: false,
        error: "Aapka Spotify account connected nahi hai. Kripya Plugins Hub se apna Spotify account connect karein.",
      });
    }

    const result = await playTrackOnSpotifyUser(token, spotifyUri, deviceId);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Remote Playback: Pause
app.post("/api/spotify/pause", async (req, res) => {
  try {
    const token = getSpotifyUserToken();
    if (!token) {
      return res.status(401).json({ success: false, error: "Spotify not connected" });
    }
    const result = await pauseSpotifyUserPlayback(token);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Remote Playback: Next
app.post("/api/spotify/next", async (req, res) => {
  try {
    const token = getSpotifyUserToken();
    if (!token) {
      return res.status(401).json({ success: false, error: "Spotify not connected" });
    }
    const result = await nextSpotifyUserTrack(token);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Remote Playback: Previous
app.post("/api/spotify/previous", async (req, res) => {
  try {
    const token = getSpotifyUserToken();
    if (!token) {
      return res.status(401).json({ success: false, error: "Spotify not connected" });
    }
    const result = await previousSpotifyUserTrack(token);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Remote Playback: Get Currently Playing
app.get("/api/spotify/current-track", async (req, res) => {
  try {
    const token = getSpotifyUserToken();
    if (!token) {
      return res.json({ success: true, isPlaying: false, isConnected: false });
    }
    const result = await getSpotifyUserCurrentlyPlaying(token);
    res.json({ ...result, isConnected: true });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post("/api/spotify/config", (req, res) => {
  try {
    const { clientId, clientSecret, accessToken } = req.body || {};
    const updated = saveSpotifyConfig({
      clientId: clientId?.trim(),
      clientSecret: clientSecret?.trim(),
      accessToken: accessToken?.trim(),
    });
    res.json({
      success: true,
      hasCredentials: Boolean(updated.clientId && updated.clientSecret),
      hasToken: Boolean(updated.accessToken),
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post("/api/spotify/search", async (req, res) => {
  try {
    const { query, limit = 10 } = req.body || {};
    if (!query) {
      return res.status(400).json({ success: false, error: "Search query required" });
    }
    const result = await searchSpotifyTracks(query, Number(limit));
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// LINKEDIN REAL PLUGIN API ENDPOINTS
// ==========================================
app.get("/api/linkedin/status", (req, res) => {
  try {
    const cfg = getLinkedInConfig();
    const posts = getSavedLinkedInPosts();
    res.json({
      success: true,
      hasCredentials: Boolean(cfg.clientId && cfg.clientSecret),
      hasToken: Boolean(cfg.accessToken),
      totalPosts: posts.length,
      publishedCount: posts.filter((p) => p.published).length,
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get("/api/linkedin/posts", (req, res) => {
  try {
    res.json({ success: true, posts: getSavedLinkedInPosts() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post("/api/linkedin/config", (req, res) => {
  try {
    const { clientId, clientSecret, accessToken, memberUrn } = req.body || {};
    const updated = saveLinkedInConfig({
      clientId: clientId?.trim(),
      clientSecret: clientSecret?.trim(),
      accessToken: accessToken?.trim(),
      memberUrn: memberUrn?.trim(),
    });
    res.json({
      success: true,
      hasCredentials: Boolean(updated.clientId && updated.clientSecret),
      hasToken: Boolean(updated.accessToken),
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post("/api/linkedin/draft", async (req, res) => {
  try {
    const { topic, tone, targetAudience, keyPoints } = req.body || {};
    if (!topic) {
      return res.status(400).json({ success: false, error: "Topic is required for post generation" });
    }
    const draft = await generateLinkedInPost({ topic, tone, targetAudience, keyPoints });
    res.json({ success: true, draft });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post("/api/linkedin/publish", async (req, res) => {
  try {
    const { postId } = req.body || {};
    if (!postId) {
      return res.status(400).json({ success: false, error: "postId is required" });
    }
    const result = await publishLinkedInPost(postId);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete("/api/linkedin/post/:id", (req, res) => {
  try {
    const deleted = deleteLinkedInPost(req.params.id);
    res.json({ success: deleted });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// REAL BROWSER BRIDGE API ENDPOINTS
// ==========================================
app.get("/api/browser/extension/download", (req, res) => {
  try {
    const extDir = path.join(process.cwd(), "public", "extension");
    if (fs.existsSync(extDir)) {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const AdmZip = require("adm-zip");
      const zip = new AdmZip();
      zip.addLocalFolder(extDir);
      const buffer = zip.toBuffer();
      res.setHeader("Content-Disposition", "attachment; filename=ultron-chrome-extension.zip");
      res.setHeader("Content-Type", "application/zip");
      return res.send(buffer);
    }
    const zipPath = path.join(process.cwd(), "public", "ultron-chrome-extension.zip");
    if (fs.existsSync(zipPath)) {
      res.setHeader("Content-Disposition", "attachment; filename=ultron-chrome-extension.zip");
      res.setHeader("Content-Type", "application/zip");
      return res.sendFile(zipPath);
    }
    res.status(404).json({ error: "Extension zip package not found." });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Download endpoints for Python Desktop Bridge (No extension needed)
app.get("/api/browser/runner/bat", (req, res) => {
  const batPath = path.join(process.cwd(), "run_chrome_desktop.bat");
  if (fs.existsSync(batPath)) {
    res.setHeader("Content-Disposition", "attachment; filename=run_chrome_desktop.bat");
    res.setHeader("Content-Type", "application/x-bat");
    return res.sendFile(batPath);
  }
  res.status(404).json({ error: "run_chrome_desktop.bat not found" });
});

app.get("/api/browser/runner/sh", (req, res) => {
  const shPath = path.join(process.cwd(), "run_chrome_desktop.sh");
  if (fs.existsSync(shPath)) {
    res.setHeader("Content-Disposition", "attachment; filename=run_chrome_desktop.sh");
    res.setHeader("Content-Type", "application/x-sh");
    return res.sendFile(shPath);
  }
  res.status(404).json({ error: "run_chrome_desktop.sh not found" });
});

app.get("/api/browser/runner/py", (req, res) => {
  const pyPath = path.join(process.cwd(), "python", "chrome_runner.py");
  if (fs.existsSync(pyPath)) {
    res.setHeader("Content-Disposition", "attachment; filename=chrome_runner.py");
    res.setHeader("Content-Type", "text/x-python");
    return res.sendFile(pyPath);
  }
  res.status(404).json({ error: "chrome_runner.py not found" });
});

app.get("/api/browser/state", (req, res) => {
  try {
    res.json({ success: true, state: getRealBrowserState() });
  } catch (e: any) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// Real-time Server-Sent Events stream for instant tab changes
app.get("/api/browser/stream", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  // Send current real state immediately
  try {
    res.write(`data: ${JSON.stringify(getRealBrowserState())}\n\n`);
  } catch {}

  const unsubscribe = subscribeToBrowserState((state) => {
    try {
      res.write(`data: ${JSON.stringify(state)}\n\n`);
    } catch {
      // Connection closed
    }
  });

  req.on("close", () => {
    unsubscribe();
  });
});

app.post("/api/browser/sync", (req, res) => {
  try {
    const { state } = req.body;
    if (state) {
      updateRealBrowserState(state);
    }
    res.json({ success: true, state: getRealBrowserState() });
  } catch (e: any) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// Dedicated endpoint for Python Chrome Desktop Bridge (No extension needed)
app.post("/api/browser/sync-python", (req, res) => {
  try {
    const pythonState = req.body;
    if (pythonState && typeof pythonState === "object") {
      updateRealBrowserState({
        ...pythonState,
        connected: pythonState.connected !== false,
        extensionVersion: pythonState.extensionVersion || "Python Desktop CDP (Zero Extension)",
      });
      return res.json({ success: true, message: "Synced from Python CDP successfully", state: getRealBrowserState() });
    }
    res.status(400).json({ success: false, error: "Invalid state payload" });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get("/api/browser/python/status", async (req, res) => {
  try {
    let cdpActive = false;
    let pythonServerActive = false;
    let cdpInfo: any = null;

    try {
      const cdpRes = await fetch("http://127.0.0.1:9222/json/version", { signal: AbortSignal.timeout(800) });
      if (cdpRes.ok) {
        cdpActive = true;
        cdpInfo = await cdpRes.json();
      }
    } catch {}

    try {
      const pyRes = await fetch("http://127.0.0.1:5005/health", { signal: AbortSignal.timeout(800) });
      if (pyRes.ok) {
        pythonServerActive = true;
      }
    } catch {}

    res.json({
      success: true,
      cdpActive,
      pythonServerActive,
      cdpInfo,
      currentState: getRealBrowserState(),
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post("/api/browser/command", async (req, res) => {
  try {
    const { action, params } = req.body;
    if (!action) {
      return res.status(400).json({ success: false, error: "Action field is required." });
    }
    const result = await dispatchRealBrowserCommand(action, params || {});
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// PYTHON WINDOWS AUTOMATION API ENDPOINTS
// ==========================================
app.get("/api/python/health", async (req, res) => {
  try {
    const status = await checkPythonBridgeHealth();
    res.json(status);
  } catch (err: any) {
    res.status(500).json({ online: false, error: err.message });
  }
});

app.post("/api/python/execute", async (req, res) => {
  try {
    const { tool, args } = req.body;
    if (!tool) {
      return res.status(400).json({ success: false, message: "Field 'tool' is required." });
    }
    const result = await executePythonWindowsTool(tool, args || {});
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get("/api/python/windows", async (req, res) => {
  try {
    const result = await executePythonWindowsTool("get_windows", { include_minimized: true });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get("/api/python/processes", async (req, res) => {
  try {
    const result = await executePythonWindowsTool("get_processes", { limit: 50 });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get("/api/python/system", async (req, res) => {
  try {
    const result = await executePythonWindowsTool("system_info", {});
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get("/api/python/screenshot", async (req, res) => {
  try {
    const result = await executePythonWindowsTool("screenshot", {});
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// WebSocket Live Streaming Audio & Video Server
wss.on("connection", async (clientWs: WebSocket, req) => {
  // Attach error listener first before any async operations
  clientWs.on("error", (e: any) => {
    console.warn("[WS_SOCKET_NOTICE]", e?.message || "Client connection notice");
    if (liveSession) {
      liveSession.close();
      liveSession = null;
    }
  });

  const url = new URL(req.url || "", `http://${req.headers.host || "localhost"}`);
  const voiceName = url.searchParams.get("voice") || "Kore";

  console.log(`[WS_CONNECTION] Client connected for live session. Voice: ${voiceName}`);

  let liveSession: LiveSessionManager | null = null;
  const pendingQueue: any[] = [];
  let isReady = false;

  clientWs.on("message", (raw: any) => {
    try {
      const data = JSON.parse(raw.toString());

      if (!isReady || !liveSession) {
        // Buffer initial audio & text frames while Live session connects
        if (data.type === "audio" && pendingQueue.length < 30) {
          pendingQueue.push(data);
        } else if (data.type === "text" && data.text) {
          pendingQueue.push(data);
        } else if (data.type === "ping") {
          sendClientWsSafe(clientWs, { type: "pong" });
        }
        return;
      }

      if (data.type === "audio" && data.audio) {
        liveSession.sendAudio(data.audio);
      } else if (data.type === "video_frame" && data.frame) {
        liveSession.sendVideoFrame(data.frame);
      } else if (data.type === "text" && data.text) {
        liveSession.sendText(data.text);
      } else if (data.type === "interrupt") {
        liveSession.interrupt?.();
      } else if (data.type === "ping") {
        sendClientWsSafe(clientWs, { type: "pong" });
      }
    } catch {
      // Ignored
    }
  });

  clientWs.on("close", () => {
    console.log("[WS_DISCONNECT] Client disconnected.");
    if (liveSession) {
      liveSession.close();
      liveSession = null;
    }
  });

  try {
    liveSession = await setupGeminiLiveSession(clientWs, voiceName);
    isReady = true;

    // Flush any buffered messages
    while (pendingQueue.length > 0 && liveSession) {
      const queued = pendingQueue.shift();
      if (queued?.type === "audio" && queued.audio) {
        liveSession.sendAudio(queued.audio);
      } else if (queued?.type === "text" && queued.text) {
        liveSession.sendText(queued.text);
      }
    }
  } catch (err: any) {
    console.warn("[WS_SESSION_FAIL]", err?.message || err);
    sendClientWsSafe(clientWs, {
      type: "error",
      message: err?.message || "Failed to connect to Gemini Live session.",
    });
  }
});

// Vite & Static Asset Handling
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ...(electronMode && { ws: false }),
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  server.once("listening", () => {
    const address = server.address();
    if (!address || typeof address === "string") return;
    console.log(`[ULTRON_SERVER] Real-time AI Desktop Companion running on http://${HOST}:${address.port}`);
    if (electronMode) process.send?.({ type: "myra-server-ready", port: address.port });
  });
  server.listen(PORT, HOST);
}

startServer().catch((error) => {
  console.error("[SERVER_START_ERROR]", error);
  if (electronMode) process.exit(1);
});

