import { Request, Response } from "express";
import fs from "fs";
import path from "path";
import { executeCompanionTool } from "./tools/toolHandler";
import { getEffectiveGeminiApiKey } from "./apiKeyManager";
import { GoogleGenAI } from "@google/genai";

interface WhatsAppConfig {
  verifyToken: string;
  accessToken: string;
  phoneNumberId: string;
  businessAccountId?: string;
  allowedNumbers: string[]; // empty means all, or list of numbers e.g. ['923001234567']
}

const CONFIG_FILE = path.join(process.cwd(), "whatsapp_config.json");

// Configuration loader: priority is given to process.env so you can always change values dynamically
function loadConfig(): WhatsAppConfig {
  let fileData: Partial<WhatsAppConfig> = {};
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      fileData = JSON.parse(fs.readFileSync(CONFIG_FILE, "utf-8"));
    }
  } catch (err) {
    console.warn("[WHATSAPP_CONFIG_LOAD_ERROR]", err);
  }

  return {
    verifyToken: process.env.WHATSAPP_VERIFY_TOKEN || fileData.verifyToken || "",
    accessToken: process.env.WHATSAPP_ACCESS_TOKEN || fileData.accessToken || "",
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || fileData.phoneNumberId || "",
    businessAccountId: process.env.WHATSAPP_BUSINESS_ACCOUNT_ID || fileData.businessAccountId || "",
    allowedNumbers:
      process.env.WHATSAPP_ALLOWED_NUMBERS
        ? process.env.WHATSAPP_ALLOWED_NUMBERS.split(",").map((s) => s.trim())
        : fileData.allowedNumbers || [],
  };
}

export function saveWhatsAppConfig(newConfig: Partial<WhatsAppConfig>) {
  const current = loadConfig();
  const merged: WhatsAppConfig = {
    ...current,
    ...newConfig,
  };
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(merged, null, 2), "utf-8");
  return merged;
}

export function getWhatsAppConfig(): WhatsAppConfig {
  return loadConfig();
}

/**
 * Sends a WhatsApp text message back to the sender using Meta Cloud API
 */
export async function sendWhatsAppMessage(to: string, text: string) {
  const cfg = loadConfig();
  if (!cfg.accessToken || !cfg.phoneNumberId) {
    console.log(`[WHATSAPP_LOCAL_LOG] Message to ${to}: ${text} (Meta AccessToken/PhoneNumberID not set yet)`);
    return { success: false, reason: "missing_credentials" };
  }

  try {
    const url = `https://graph.facebook.com/v21.0/${cfg.phoneNumberId}/messages`;
    const resp = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: to,
        type: "text",
        text: {
          preview_url: false,
          body: text,
        },
      }),
    });

    const data = await resp.json();
    if (!resp.ok) {
      console.error("[WHATSAPP_SEND_ERROR]", data);
      return { success: false, error: data };
    }
    return { success: true, data };
  } catch (err: any) {
    console.error("[WHATSAPP_SEND_EXCEPTION]", err);
    return { success: false, error: err?.message };
  }
}

/**
 * Handles incoming WhatsApp message and determines if it is a task or chat,
 * executing tools on the system and responding back.
 */
async function processIncomingWhatsAppMessage(from: string, messageBody: string, senderName?: string) {
  console.log(`[WHATSAPP_INCOMING] From: ${from} (${senderName || "User"}), Text: "${messageBody}"`);

  // Optional: check allowed numbers if configured
  const cfg = loadConfig();
  if (cfg.allowedNumbers && cfg.allowedNumbers.length > 0) {
    const rawFrom = from.replace(/[^0-9]/g, "");
    // Normalize both 92307... and 0307...
    const normalizedFrom = rawFrom.startsWith("92") ? "0" + rawFrom.slice(2) : rawFrom;

    const isAllowed = cfg.allowedNumbers.some((num) => {
      const rawNum = num.replace(/[^0-9]/g, "");
      const normalizedNum = rawNum.startsWith("92") ? "0" + rawNum.slice(2) : rawNum;
      return normalizedFrom === normalizedNum || rawFrom === rawNum;
    });

    if (!isAllowed) {
      console.warn(`[WHATSAPP_UNAUTHORIZED] Message from ${from} (${normalizedFrom}) rejected. Not in allowed numbers list.`);
      await sendWhatsAppMessage(from, "Ultron Assistant: Aapka number authorized nahi hai.");
      return;
    }
  }

  const apiKey = getEffectiveGeminiApiKey();
  if (!apiKey) {
    await sendWhatsAppMessage(from, `Ultron Companion: Message mil gaya "${messageBody}", lekin Gemini API key configured nahi hai.`);
    return;
  }

  try {
    const ai = new GoogleGenAI({ apiKey });

    // System prompt directing Gemini to decide whether to call tools or respond
    const systemInstruction = `You are Ultron, a powerful AI assistant connected to a Windows PC / Cloud Companion.
A user sent you a message from WhatsApp.
User message: "${messageBody}".

Available functions/actions on the system:
1. open_application(appName) - e.g., 'chrome', 'notepad', 'calculator', 'cmd', 'explorer', 'vlc', 'spotify'
2. close_application(appName)
3. set_volume(percent: number 0-100)
4. volume_up() / volume_down() / mute_audio() / unmute_audio()
5. set_brightness(percent: number 0-100)
6. open_website(url: string)
7. search_google(query: string)
8. search_youtube(query: string)
9. type_text(text: string)
10. press_key(key: string)
11. hotkey(keys: string[])

Analyze the user's intent. If the user wants to execute a task on their PC:
Output a JSON response in the following format ONLY:
{
  "action": "execute_tool",
  "toolName": "<name_of_tool>",
  "args": { ... },
  "replyMessage": "<friendly Urdu or English reply to send back to user on WhatsApp>"
}

If the user is simply chatting, asking a question, or greeting:
{
  "action": "reply_only",
  "replyMessage": "<natural conversational reply in Roman Urdu or English>"
}
Do not include markdown code fence formatting. Output pure JSON.`;

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: messageBody,
      config: {
        systemInstruction,
      },
    });

    const replyRaw = response.text?.trim() || "";
    let parsed: any = null;
    try {
      const cleaned = replyRaw.replace(/^```json\s*/, "").replace(/\s*```$/, "").trim();
      parsed = JSON.parse(cleaned);
    } catch {
      parsed = {
        action: "reply_only",
        replyMessage: replyRaw || "Message receive ho gaya hai.",
      };
    }

    if (parsed.action === "execute_tool" && parsed.toolName) {
      console.log(`[WHATSAPP_TASK_EXECUTE] Running tool ${parsed.toolName} with args:`, parsed.args);
      const toolResult = await executeCompanionTool(parsed.toolName, parsed.args || {});
      const feedback = parsed.replyMessage || `Done! Task '${parsed.toolName}' execute ho gaya hai.`;
      await sendWhatsAppMessage(from, `✅ ${feedback}`);
    } else {
      await sendWhatsAppMessage(from, parsed.replyMessage || "Ultron: Task received.");
    }
  } catch (err: any) {
    console.error("[WHATSAPP_AI_PROCESS_ERROR]", err);
    await sendWhatsAppMessage(from, `Ultron Assistant: Task process karne mein masla hua: ${err?.message || "Unknown error"}`);
  }
}

/**
 * 1. GET Webhook verification endpoint (Meta Challenge verification)
 * Meta calls this when you enter the Callback URL in developers.facebook.com
 */
export function handleWhatsAppWebhookVerify(req: Request, res: Response) {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  const cfg = loadConfig();

  if (mode && token) {
        const tokenStr = String(token).trim();
    const configuredToken = cfg.verifyToken.trim();
    const isMatched = Boolean(configuredToken) && tokenStr === configuredToken;

    if (mode === "subscribe" && isMatched) {
      console.log("[WHATSAPP_WEBHOOK_VERIFIED] Webhook verification handshake successful!");
      return res.status(200).send(challenge);
    } else {
      console.warn("[WHATSAPP_WEBHOOK_VERIFY_FAILED] Token mismatch.");
      return res.status(403).send("Verification token mismatch");
    }
  }

  return res.status(400).send("Invalid verification request");
}

/**
 * 2. POST Webhook notification endpoint (Receives incoming messages from WhatsApp)
 */
export async function handleWhatsAppWebhookIncoming(req: Request, res: Response) {
  // Always return 200 OK immediately as required by Meta within 20s
  res.status(200).send("EVENT_RECEIVED");

  try {
    const body = req.body;
    if (body.object === "whatsapp_business_account") {
      const entry = body.entry?.[0];
      const changes = entry?.changes?.[0];
      const value = changes?.value;
      const messages = value?.messages;

      if (messages && messages.length > 0) {
        const msg = messages[0];
        const from = msg.from; // Phone number e.g. "923001234567"
        const contactName = value?.contacts?.[0]?.profile?.name || "";

        if (msg.type === "text") {
          const textBody = msg.text?.body || "";
          await processIncomingWhatsAppMessage(from, textBody, contactName);
        } else if (msg.type === "audio" || msg.type === "voice") {
          await sendWhatsAppMessage(from, "Ultron: Voice note receive hua! Audio task execution process ho rahi hai...");
        } else {
          await sendWhatsAppMessage(from, `Ultron: ${msg.type} receive hua. Abhi text command bhejein jaise 'Chrome open karo' ya 'Volume 50%'`);
        }
      }
    }
  } catch (err: any) {
    console.error("[WHATSAPP_WEBHOOK_POST_ERROR]", err);
  }
}
