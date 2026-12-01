import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import { WebSocket } from "ws";
import { getLiveVoiceSystemInstruction } from "./personality";
import { companionToolDeclarations } from "../src/tools/definitions";
import { executeCompanionTool } from "./tools/toolHandler";
import { devanagariToRomanUrdu } from "./utils/transliterate";
import { getEffectiveGeminiApiKey } from "./apiKeyManager";

export interface LiveSessionManager {
  close: () => void;
  sendAudio: (base64Audio: string) => void;
  sendVideoFrame: (base64Jpeg: string) => void;
  sendText: (text: string) => void;
  interrupt?: () => void;
}

// Lean, high-speed core voice toolset for gemini-3.8-live (prevents 124-tool KV cache bloat
// so first-token latency is near-instant and audio streams continuously without stuttering)
const LIVE_CORE_TOOL_NAMES = new Set([
  "open_website",
  "search_google",
  "search_youtube",
  "browser_find_and_switch_tab",
  "open_application",
  "windows_list_installed_apps",
  "close_application",
  "windows_get_windows",
  "windows_focus_window",
  "windows_arrange_window",
  "set_volume",
  "set_brightness",
  "get_system_status",
  "inspect_screen",
  "create_image",
  "email_check_unread",
  "calendar_create_event",
  "spotify_search_play",
  "spotify_pause_playback",
  "spotify_next_track",
  "spotify_previous_track",
]);

const liveCoreToolDeclarations = (companionToolDeclarations as any[]).filter(
  (tool) => tool && LIVE_CORE_TOOL_NAMES.has(tool.name)
);

function sendSafe(ws: WebSocket, payload: any) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    try {
      const data = typeof payload === "string" ? payload : JSON.stringify(payload);
      ws.send(data, (err) => {
        if (err) {
          // Prevent unhandled senderOnError
        }
      });
    } catch {
      // Silently catch synchronous errors
    }
  }
}

export async function setupGeminiLiveSession(
  clientWs: WebSocket,
  voiceName: string = "Kore"
): Promise<LiveSessionManager> {
  const apiKey = getEffectiveGeminiApiKey();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured. Please set your Gemini API key in Settings.");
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

  let activeSession: any = null;
  let isPermanentlyClosed = false;
  let isReconnecting = false;
  let latestResumptionHandle: string | undefined = undefined;
  let reconnectTimer: NodeJS.Timeout | null = null;
  let reconnectAttempts = 0;
  const MAX_RECONNECT_ATTEMPTS = 6;

  // Buffer incoming messages briefly during session recycling / reconnection
  const bufferWhileReconnecting: Array<
    | { type: "audio"; audio: string }
    | { type: "video"; video: string }
    | { type: "text"; text: string }
  > = [];

  const flushBuffer = () => {
    while (bufferWhileReconnecting.length > 0 && activeSession && !isPermanentlyClosed) {
      const item = bufferWhileReconnecting.shift();
      if (!item) break;
      try {
        if (item.type === "audio") {
          activeSession.sendRealtimeInput({
            audio: { data: item.audio, mimeType: "audio/pcm;rate=16000" },
          });
        } else if (item.type === "video") {
          activeSession.sendRealtimeInput({
            video: { data: item.video, mimeType: "image/jpeg" },
          });
        } else if (item.type === "text") {
          activeSession.sendRealtimeInput({ text: item.text });
        }
      } catch (err) {
        console.warn("[GEMINI_LIVE] Notice flushing buffered item:", err);
      }
    }
  };

  const scheduleReconnect = (reason: string, delayMs?: number) => {
    if (isPermanentlyClosed || clientWs.readyState !== WebSocket.OPEN) {
      return;
    }

    if (isReconnecting && reconnectTimer) {
      return;
    }

    if (reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
      console.warn("[GEMINI_LIVE] Maximum session reconnection attempts reached.");
      sendSafe(clientWs, {
        type: "error",
        message: "Live voice session ended. Click to reconnect.",
      });
      sendSafe(clientWs, { type: "session_closed" });
      return;
    }

    isReconnecting = true;
    reconnectAttempts++;

    const delay =
      delayMs !== undefined
        ? delayMs
        : Math.min(700 * Math.pow(1.4, reconnectAttempts - 1), 3000);

    console.log(
      `[GEMINI_LIVE] Resuming session in ${delay}ms (attempt ${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS}, reason: ${reason})...`
    );
    sendSafe(clientWs, { type: "session_reconnecting", reason, attempt: reconnectAttempts });

    if (reconnectTimer) clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(async () => {
      reconnectTimer = null;
      try {
        await connectToGemini(latestResumptionHandle);
      } catch (err: any) {
        console.warn("[GEMINI_LIVE] Session resumption attempt failed:", err?.message || err);
        scheduleReconnect("retry_failed");
      }
    }, delay);
  };

  const connectToGemini = async (handle?: string): Promise<void> => {
    if (isPermanentlyClosed || clientWs.readyState !== WebSocket.OPEN) {
      return;
    }

    console.log(
      `[GEMINI_LIVE] Connecting to gemini-3.8-live (voice: ${voiceName}, tools: ${liveCoreToolDeclarations.length})${
        handle ? " [resuming]" : ""
      }...`
    );

    const config: any = {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName: voiceName || "Kore",
          },
        },
      },
      systemInstruction: getLiveVoiceSystemInstruction(),
      tools:
        liveCoreToolDeclarations.length > 0
          ? [{ functionDeclarations: liveCoreToolDeclarations }]
          : undefined,
      outputAudioTranscription: {},
      inputAudioTranscription: {},
      sessionResumption: handle ? { handle } : {},
    };

    let sessionInstance: any = null;

    try {
      sessionInstance = await ai.live.connect({
        model: "gemini-3.8-live",
        config,
        callbacks: {
          onopen: () => {
            console.log("[GEMINI_LIVE] WebSocket transport opened for gemini-3.8-live.");
          },
          onclose: (e: any) => {
            const reason = e?.reason || e?.code || "normal";
            console.log("[GEMINI_LIVE] Live session closed:", reason);

            if (
              e?.code === 1008 ||
              (typeof e?.reason === "string" && e.reason.toLowerCase().includes("not found"))
            ) {
              latestResumptionHandle = undefined;
            }

            if (activeSession === sessionInstance) {
              activeSession = null;
            }

            if (isPermanentlyClosed || clientWs.readyState !== WebSocket.OPEN) {
              return;
            }

            scheduleReconnect("session_closed", 180);
          },
          onerror: (err: any) => {
            const errMsg =
              err?.message ||
              (typeof err === "string" ? err : "Live session disconnected or socket reset");
            console.warn("[GEMINI_LIVE] Live session notice:", errMsg);

            if (activeSession === sessionInstance) {
              activeSession = null;
            }

            if (isPermanentlyClosed || clientWs.readyState !== WebSocket.OPEN) {
              return;
            }

            scheduleReconnect("error", 400);
          },
          onmessage: async (message: LiveServerMessage) => {
            if (isPermanentlyClosed || clientWs.readyState !== WebSocket.OPEN) return;

            try {
              // 0a. Update session resumption token
              if (message.sessionResumptionUpdate?.newHandle) {
                latestResumptionHandle = message.sessionResumptionUpdate.newHandle;
              }

              // 0b. GoAway signal: gracefully recycle session before duration expiry
              if (message.goAway) {
                const timeLeft = message.goAway.timeLeft || "soon";
                console.log(`[GEMINI_LIVE] GoAway signal (timeLeft: ${timeLeft}). Recycling...`);
                try {
                  sessionInstance.close?.();
                } catch {}
                if (activeSession === sessionInstance) {
                  activeSession = null;
                }
                scheduleReconnect("go_away", 50);
                return;
              }

              // 1. Stream 24kHz PCM audio chunks immediately (highest priority)
              let handledPartText = false;
              const parts = message.serverContent?.modelTurn?.parts;
              if (parts && parts.length > 0) {
                for (const part of parts) {
                  if (part.inlineData?.data) {
                    sendSafe(clientWs, {
                      type: "audio_chunk",
                      audio: part.inlineData.data,
                      mimeType: part.inlineData.mimeType || "audio/pcm;rate=24000",
                    });
                  }
                  if (part.text) {
                    handledPartText = true;
                    sendSafe(clientWs, {
                      type: "transcript_chunk",
                      text: devanagariToRomanUrdu(part.text),
                      role: "model",
                    });
                  }
                }
              }

              // Output transcription (written parity for everything spoken)
              const outputText =
                message.serverContent?.outputTranscription?.text ||
                (message.serverContent as any)?.outputAudioTranscription?.text;
              if (outputText && !handledPartText) {
                sendSafe(clientWs, {
                  type: "transcript_chunk",
                  text: devanagariToRomanUrdu(outputText),
                  role: "model",
                });
              }

              // Input transcription (user's spoken words)
              const inputText =
                message.serverContent?.inputTranscription?.text ||
                (message.serverContent as any)?.inputAudioTranscription?.text;
              if (inputText) {
                sendSafe(clientWs, {
                  type: "transcript_chunk",
                  text: devanagariToRomanUrdu(inputText),
                  role: "user",
                });
              }

              // 2. Native Gemini Live Barge-in / Interruption signal
              if (message.serverContent?.interrupted) {
                sendSafe(clientWs, { type: "interrupted" });
              }

              if (message.serverContent?.turnComplete) {
                sendSafe(clientWs, { type: "turn_complete" });
              }

              // 3. Tool calls
              if (message.toolCall?.functionCalls && message.toolCall.functionCalls.length > 0) {
                console.log("[GEMINI_LIVE] Tool Calls:", message.toolCall.functionCalls);

                const functionResponses = [];

                for (const call of message.toolCall.functionCalls) {
                  const { name, args, id } = call;

                  if (name === "set_emotion") {
                    if (args?.emotion) {
                      sendSafe(clientWs, { type: "emotion_update", emotion: args.emotion });
                    }
                    functionResponses.push({
                      name,
                      id,
                      response: { output: { success: true } },
                    });
                    continue;
                  }

                  sendSafe(clientWs, {
                    type: "tool_executing",
                    id: id || name,
                    name,
                    args,
                  });

                  const toolResult = await executeCompanionTool(
                    name,
                    (args || {}) as Record<string, any>
                  );

                  if (toolResult.clientAction) {
                    sendSafe(clientWs, {
                      type: "client_action",
                      action: toolResult.clientAction,
                    });
                  }

                  sendSafe(clientWs, {
                    type: "tool_completed",
                    id: id || name,
                    name,
                    result: toolResult,
                  });

                  functionResponses.push({
                    name,
                    id,
                    response: { output: toolResult },
                  });
                }

                if (activeSession && !isPermanentlyClosed) {
                  try {
                    await activeSession.sendToolResponse({ functionResponses });
                  } catch (sendErr) {
                    console.warn(
                      "[GEMINI_LIVE] Tool response delivery warning:",
                      (sendErr as any)?.message || sendErr
                    );
                  }
                }
              }
            } catch (msgErr) {
              console.warn(
                "[GEMINI_LIVE] Notice processing message:",
                (msgErr as any)?.message || msgErr
              );
            }
          },
        },
      });

      activeSession = sessionInstance;
      reconnectAttempts = 0;
      isReconnecting = false;
      console.log("[GEMINI_LIVE] gemini-3.8-live session ready.");

      sendSafe(clientWs, {
        type: handle ? "session_reconnected" : "session_ready",
        voice: voiceName,
        model: "gemini-3.8-live",
      });

      flushBuffer();
    } catch (err: any) {
      console.error("[GEMINI_LIVE] Connection failed:", err?.message || err);
      if (handle) {
        latestResumptionHandle = undefined;
        return connectToGemini();
      }
      throw err;
    }
  };

  await connectToGemini();

  return {
    close: () => {
      if (isPermanentlyClosed) return;
      isPermanentlyClosed = true;

      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      bufferWhileReconnecting.length = 0;

      if (activeSession) {
        try {
          activeSession.close?.();
        } catch {}
        activeSession = null;
      }
    },
    sendAudio: (base64Audio: string) => {
      if (isPermanentlyClosed || clientWs.readyState !== WebSocket.OPEN) return;

      if (isReconnecting || !activeSession) {
        if (bufferWhileReconnecting.length < 40) {
          bufferWhileReconnecting.push({ type: "audio", audio: base64Audio });
        }
        return;
      }

      try {
        const res = activeSession.sendRealtimeInput({
          audio: {
            data: base64Audio,
            mimeType: "audio/pcm;rate=16000",
          },
        });
        if (res && typeof res.catch === "function") {
          res.catch(() => {});
        }
      } catch {
        // Guard synchronous failure
      }
    },
    sendVideoFrame: (base64Jpeg: string) => {
      if (isPermanentlyClosed || clientWs.readyState !== WebSocket.OPEN) return;

      if (isReconnecting || !activeSession) {
        if (bufferWhileReconnecting.length < 40) {
          const existingVideoIdx = bufferWhileReconnecting.findIndex((x) => x.type === "video");
          if (existingVideoIdx >= 0) {
            bufferWhileReconnecting[existingVideoIdx] = { type: "video", video: base64Jpeg };
          } else {
            bufferWhileReconnecting.push({ type: "video", video: base64Jpeg });
          }
        }
        return;
      }

      try {
        const res = activeSession.sendRealtimeInput({
          video: {
            data: base64Jpeg,
            mimeType: "image/jpeg",
          },
        });
        if (res && typeof res.catch === "function") {
          res.catch(() => {});
        }
      } catch {
        // Guard synchronous failure
      }
    },
    sendText: (text: string) => {
      if (isPermanentlyClosed || clientWs.readyState !== WebSocket.OPEN) return;

      if (isReconnecting || !activeSession) {
        bufferWhileReconnecting.push({ type: "text", text });
        return;
      }

      try {
        const res = activeSession.sendRealtimeInput({ text });
        if (res && typeof res.catch === "function") {
          res.catch(() => {});
        }
      } catch (sendErr) {
        console.warn("[GEMINI_LIVE] Error dispatching text to Gemini Live session:", sendErr);
      }
    },
    interrupt: () => {
      bufferWhileReconnecting.length = 0;
      if (activeSession && typeof (activeSession as any).interrupt === "function") {
        try {
          (activeSession as any).interrupt();
        } catch {}
      }
    },
  };
}
