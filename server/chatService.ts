import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { AURA_SYSTEM_INSTRUCTION, getDynamicSystemInstruction } from "./personality";
import { companionToolDeclarations } from "../src/tools/definitions";
import { executeCompanionTool } from "./tools/toolHandler";
import { devanagariToRomanUrdu } from "./utils/transliterate";
import { getEffectiveGeminiApiKey } from "./apiKeyManager";

const CANDIDATE_MODELS = [
  "gemini-4-hydrogen",
  "gemini-3.1-flash-lite",
];

function isRetryableError(err: any): boolean {
  const msg = (err?.message || "").toLowerCase();
  const status = err?.status || err?.code || 0;
  return (
    status === 503 ||
    status === 429 ||
    status === 500 ||
    msg.includes("503") ||
    msg.includes("429") ||
    msg.includes("high demand") ||
    msg.includes("unavailable") ||
    msg.includes("resource has been exhausted") ||
    msg.includes("quota")
  );
}

export async function handleTextChat(message: string, history: Array<{ role: string; text: string }> = []) {
  const apiKey = getEffectiveGeminiApiKey();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in environment settings.");
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });

  let lastError: any = null;

  for (const modelName of CANDIDATE_MODELS) {
    try {
      const chat = ai.chats.create({
        model: modelName,
        config: {
          systemInstruction: getDynamicSystemInstruction(),
          ...(modelName.startsWith("gemini-4")
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
          tools: [
            {
              functionDeclarations: companionToolDeclarations as any,
            },
          ],
        },
      });

      const response = await chat.sendMessage({ message });
      const executedTools: Array<{ name: string; args: any; result: any }> = [];
      const functionCalls = response.functionCalls;
      let finalResponseText = response.text || "";

      if (functionCalls && functionCalls.length > 0) {
        for (const call of functionCalls) {
          const toolResult = await executeCompanionTool(call.name, call.args as Record<string, any>);
          executedTools.push({
            name: call.name,
            args: call.args,
            result: toolResult,
          });

          try {
            const followUp = await chat.sendMessage([
              {
                functionResponse: {
                  name: call.name,
                  response: {
                    output: toolResult,
                  },
                },
              },
            ] as any);

            if (followUp.text) {
              finalResponseText = followUp.text;
            }
          } catch {
            if (!finalResponseText && toolResult.message) {
              finalResponseText = toolResult.message;
            }
          }
        }
      }

      return {
        text: devanagariToRomanUrdu(finalResponseText),
        tools: executedTools,
      };
    } catch (err: any) {
      lastError = err;
      console.log(`[CHAT_MODEL_INFO] Model ${modelName} temporarily unavailable (${err?.status || err?.code || 'busy'}). Attempting fallback...`);
      if (!isRetryableError(err)) {
        break;
      }
      // Small pause before trying fallback model
      await new Promise((r) => setTimeout(r, 400));
    }
  }

  throw lastError || new Error("Failed to process chat response");
}

export async function* handleTextChatStream(
  message: string,
  history: Array<{ role: string; text: string }> = []
) {
  const apiKey = getEffectiveGeminiApiKey();
  if (!apiKey) {
    yield { type: "text_chunk", text: "GEMINI_API_KEY is missing. Please configure it in Settings." };
    yield { type: "done" };
    return;
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });

  let streamSuccess = false;
  let lastError: any = null;

  for (const modelName of CANDIDATE_MODELS) {
    try {
      const chat = ai.chats.create({
        model: modelName,
        config: {
          systemInstruction: getDynamicSystemInstruction(),
          ...(modelName.startsWith("gemini-4")
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
          tools: [
            {
              functionDeclarations: companionToolDeclarations as any,
            },
          ],
        },
      });

      const responseStream = await chat.sendMessageStream({ message });
      let fullResponseText = "";
      const functionCalls: any[] = [];

      for await (const chunk of responseStream) {
        streamSuccess = true;
        if (chunk.text) {
          const clean = devanagariToRomanUrdu(chunk.text);
          fullResponseText += clean;
          yield { type: "text_chunk", text: clean };
        }
        if (chunk.functionCalls && chunk.functionCalls.length > 0) {
          functionCalls.push(...chunk.functionCalls);
        }
      }

      if (functionCalls.length > 0) {
        for (const call of functionCalls) {
          if (call.name === "set_emotion") continue;

          yield { type: "tool_executing", name: call.name, args: call.args };
          const toolResult = await executeCompanionTool(call.name, call.args as Record<string, any>);
          if (toolResult.clientAction) {
            yield { type: "client_action", action: toolResult.clientAction };
          }
          yield { type: "tool_completed", name: call.name, result: toolResult };

          try {
            const followUpStream = await chat.sendMessageStream([
              {
                functionResponse: {
                  name: call.name,
                  response: {
                    output: toolResult,
                  },
                },
              },
            ] as any);

            let followUpHadText = false;
            for await (const chunk of followUpStream) {
              if (chunk.text) {
                followUpHadText = true;
                const clean = devanagariToRomanUrdu(chunk.text);
                yield { type: "text_chunk", text: clean };
              }
            }

            if (!followUpHadText && !fullResponseText && toolResult.message) {
              yield { type: "text_chunk", text: devanagariToRomanUrdu(toolResult.message) };
            }
          } catch {
            if (!fullResponseText && toolResult.message) {
              yield { type: "text_chunk", text: devanagariToRomanUrdu(toolResult.message) };
            }
          }
        }
      }

      yield { type: "done" };
      return;
    } catch (err: any) {
      lastError = err;
      console.log(`[STREAM_MODEL_INFO] Stream model ${modelName} temporarily busy (${err?.status || err?.code || 'busy'}). Attempting fallback...`);
      // If we already started streaming text chunks to the client, don't restart from beginning
      if (streamSuccess) {
        yield { type: "done" };
        return;
      }
      if (!isRetryableError(err)) {
        break;
      }
      await new Promise((r) => setTimeout(r, 400));
    }
  }

  // If all models failed before streaming
  const friendlyError = isRetryableError(lastError)
    ? "Models par temporary load zyada tha. Kripya apna sawal dobara bhejiye, main tayyar hoon."
    : (lastError?.message || "Service temporarily unavailable.");

  yield { type: "text_chunk", text: friendlyError };
  yield { type: "done" };
}

export async function analyzeScreenSnapshot(
  base64Image: string,
  prompt: string = "Explain what is on my screen, find any errors or active windows, and advise what to do."
) {
  const apiKey = getEffectiveGeminiApiKey();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });

  const cleanBase64 = base64Image.replace(/^data:image\/\w+;base64,/, "");

  for (const modelName of ["gemini-4-hydrogen", "gemini-3.1-flash-lite"]) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: "image/jpeg",
                data: cleanBase64,
              },
            },
            {
              text: `You are ULTRON, the user's female AI desktop companion. Analyze the user's screen carefully in natural Pakistani Urdu/English tone. Always write Urdu in Roman Urdu. ${prompt}`,
            },
          ],
        },
        ...(modelName.startsWith("gemini-4")
          ? { config: { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } }
          : {}),
      });

      return {
        analysis: devanagariToRomanUrdu(response.text || "I see your screen clearly!"),
      };
    } catch (err: any) {
      console.log(`[SCREEN_ANALYSIS_INFO] ${modelName} temporarily busy (${err?.status || err?.code || 'busy'}). Trying fallback...`);
    }
  }

  return {
    analysis: "Screen analyze karne mein thori mushkil hui. Kripya dobara screenshot capture kijiye.",
  };
}
