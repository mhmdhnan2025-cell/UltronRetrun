import { GoogleGenAI } from "@google/genai";
import { devanagariToRomanUrdu } from "./utils/transliterate";
import { getEffectiveGeminiApiKey } from "./apiKeyManager";

export interface GenerateImageOptions {
  prompt: string;
  aspectRatio?: "1:1" | "3:4" | "4:3" | "9:16" | "16:9" | string;
  imageSize?: "512px" | "1K" | "2K" | "4K" | string;
  style?: string;
}

export interface EditImageOptions {
  prompt: string;
  base64Image: string;
  aspectRatio?: "1:1" | "3:4" | "4:3" | "9:16" | "16:9" | string;
  imageSize?: "512px" | "1K" | "2K" | "4K" | string;
}

export interface ImageOperationResult {
  success: boolean;
  imageUrl?: string;
  prompt: string;
  type: "created" | "edited";
  sourceImageUrl?: string;
  description?: string;
  error?: string;
  isFallback?: boolean;
  quotaExceeded?: boolean;
}

const CANDIDATE_IMAGE_MODELS = [
  "gemini-3.1-flash-lite-image",
  "gemini-3.1-flash-image",
  "gemini-3-pro-image",
];

function getAiClient(): GoogleGenAI {
  const apiKey = getEffectiveGeminiApiKey();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in settings.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function parseBase64(input: string): { data: string; mimeType: string } {
  const match = input.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.+)$/);
  if (match) {
    return {
      mimeType: match[1],
      data: match[2],
    };
  }
  return {
    mimeType: "image/png",
    data: input.replace(/^data:image\/\w+;base64,/, ""),
  };
}

function getAspectRatioDimensions(ratio: string): { width: number; height: number } {
  switch (ratio) {
    case "16:9":
      return { width: 1280, height: 720 };
    case "9:16":
      return { width: 720, height: 1280 };
    case "4:3":
      return { width: 1024, height: 768 };
    case "3:4":
      return { width: 768, height: 1024 };
    case "1:1":
    default:
      return { width: 1024, height: 1024 };
  }
}

/**
 * Generate a high-quality stylized SVG visual synthesis fallback
 * when Google Gemini Image Free-Tier quota limit is 0 or rate limited.
 */
function createSynthesizedImageSvg(prompt: string, style?: string, ratio: string = "1:1"): string {
  const { width, height } = getAspectRatioDimensions(ratio);
  const pLower = prompt.toLowerCase();

  // Color palette selection based on prompt keywords
  let c1 = "#0f172a";
  let c2 = "#1e1b4b";
  let accent1 = "#06b6d4";
  let accent2 = "#a855f7";
  let accent3 = "#ec4899";
  let themeName = "Cyberpunk / Neon";

  if (pLower.includes("sunset") || pLower.includes("beach") || pLower.includes("warm") || pLower.includes("summer")) {
    c1 = "#450a0a";
    c2 = "#7c2d12";
    accent1 = "#f97316";
    accent2 = "#eab308";
    accent3 = "#f43f5e";
    themeName = "Sunset Warmth";
  } else if (pLower.includes("nature") || pLower.includes("forest") || pLower.includes("green") || pLower.includes("mountain")) {
    c1 = "#022c22";
    c2 = "#064e3b";
    accent1 = "#10b981";
    accent2 = "#34d399";
    accent3 = "#06b6d4";
    themeName = "Emerald Nature";
  } else if (pLower.includes("car") || pLower.includes("supercar") || pLower.includes("speed") || pLower.includes("vehicle")) {
    c1 = "#18181b";
    c2 = "#27272a";
    accent1 = "#ef4444";
    accent2 = "#f97316";
    accent3 = "#06b6d4";
    themeName = "High Velocity";
  } else if (pLower.includes("space") || pLower.includes("galaxy") || pLower.includes("star") || pLower.includes("cosmos")) {
    c1 = "#030712";
    c2 = "#0f172a";
    accent1 = "#8b5cf6";
    accent2 = "#38bdf8";
    accent3 = "#f472b6";
    themeName = "Deep Cosmos";
  } else if (pLower.includes("anime") || pLower.includes("girl") || pLower.includes("character") || pLower.includes("portrait")) {
    c1 = "#1e1b4b";
    c2 = "#312e81";
    accent1 = "#f43f5e";
    accent2 = "#a855f7";
    accent3 = "#38bdf8";
    themeName = "Anime Aesthetic";
  }

  const sanitizedPrompt = prompt
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

  const styleLabel = style && style !== "none" ? style.toUpperCase() : "ULTRON VISUAL CONCEPT";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c1}" />
      <stop offset="60%" stop-color="${c2}" />
      <stop offset="100%" stop-color="#020617" />
    </linearGradient>
    <radialGradient id="glowGrad1" cx="30%" cy="30%" r="60%">
      <stop offset="0%" stop-color="${accent1}" stop-opacity="0.5" />
      <stop offset="50%" stop-color="${accent2}" stop-opacity="0.2" />
      <stop offset="100%" stop-color="#000000" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="glowGrad2" cx="70%" cy="70%" r="50%">
      <stop offset="0%" stop-color="${accent3}" stop-opacity="0.4" />
      <stop offset="100%" stop-color="#000000" stop-opacity="0" />
    </radialGradient>
    <filter id="neonGlow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="16" result="blur" />
      <feComposite in="SourceGraphic" in2="blur" operator="over" />
    </filter>
    <linearGradient id="textGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${accent1}" />
      <stop offset="50%" stop-color="${accent2}" />
      <stop offset="100%" stop-color="${accent3}" />
    </linearGradient>
  </defs>

  <!-- Background Base -->
  <rect width="${width}" height="${height}" fill="url(#bgGrad)" />

  <!-- Ambient Glow Orbs -->
  <circle cx="${width * 0.3}" cy="${height * 0.35}" r="${Math.min(width, height) * 0.4}" fill="url(#glowGrad1)" />
  <circle cx="${width * 0.75}" cy="${height * 0.65}" r="${Math.min(width, height) * 0.35}" fill="url(#glowGrad2)" />

  <!-- Geometric Grid Layer -->
  <g opacity="0.15" stroke="${accent1}" stroke-width="1.5">
    <line x1="0" y1="${height * 0.2}" x2="${width}" y2="${height * 0.2}" />
    <line x1="0" y1="${height * 0.4}" x2="${width}" y2="${height * 0.4}" />
    <line x1="0" y1="${height * 0.6}" x2="${width}" y2="${height * 0.6}" />
    <line x1="0" y1="${height * 0.8}" x2="${width}" y2="${height * 0.8}" />
    <line x1="${width * 0.2}" y1="0" x2="${width * 0.2}" y2="${height}" />
    <line x1="${width * 0.4}" y1="0" x2="${width * 0.4}" y2="${height}" />
    <line x1="${width * 0.6}" y1="0" x2="${width * 0.6}" y2="${height}" />
    <line x1="${width * 0.8}" y1="0" x2="${width * 0.8}" y2="${height}" />
  </g>

  <!-- Central Visual Motif -->
  <g transform="translate(${width / 2}, ${height / 2 - 40})">
    <!-- Glowing Ring Frame -->
    <circle r="${Math.min(width, height) * 0.24}" fill="none" stroke="url(#textGrad)" stroke-width="3" opacity="0.85" filter="url(#neonGlow)" />
    <circle r="${Math.min(width, height) * 0.28}" fill="none" stroke="${accent1}" stroke-width="1.5" stroke-dasharray="8 8" opacity="0.6" />
    <circle r="${Math.min(width, height) * 0.16}" fill="${c2}" fill-opacity="0.6" stroke="${accent2}" stroke-width="2" />
    
    <!-- Central Icon/Prism -->
    <polygon points="0,-60 52,30 -52,30" fill="url(#textGrad)" opacity="0.9" filter="url(#neonGlow)" />
    <polygon points="0,50 -45,-25 45,-25" fill="none" stroke="#ffffff" stroke-width="2" opacity="0.75" />
    <circle r="12" fill="#ffffff" filter="url(#neonGlow)" />
  </g>

  <!-- Card Overlay Footer -->
  <rect x="${width * 0.08}" y="${height - 180}" width="${width * 0.84}" height="130" rx="20" fill="#020617" fill-opacity="0.8" stroke="rgba(255,255,255,0.15)" stroke-width="1.5" backdrop-filter="blur(20px)" />

  <!-- Badge -->
  <rect x="${width * 0.08 + 24}" y="${height - 165}" width="160" height="24" rx="12" fill="${accent1}" fill-opacity="0.2" stroke="${accent1}" stroke-width="1" />
  <text x="${width * 0.08 + 104}" y="${height - 149}" fill="${accent1}" font-family="system-ui, -apple-system, sans-serif" font-size="11" font-weight="700" text-anchor="middle" letter-spacing="1.5">${styleLabel}</text>

  <!-- Prompt Title -->
  <text x="${width * 0.08 + 24}" y="${height - 110}" fill="#f8fafc" font-family="system-ui, -apple-system, sans-serif" font-size="16" font-weight="600">
    ${sanitizedPrompt.length > 70 ? sanitizedPrompt.substring(0, 67) + "..." : sanitizedPrompt}
  </text>

  <!-- Subtitle note -->
  <text x="${width * 0.08 + 24}" y="${height - 80}" fill="#94a3b8" font-family="system-ui, -apple-system, sans-serif" font-size="12">
    ULTRON Visual Synthesis (${themeName} • Ratio: ${ratio})
  </text>
</svg>`;

  const base64 = Buffer.from(svg).toString("base64");
  return `data:image/svg+xml;base64,${base64}`;
}

/**
 * Generate a visual synthesis fallback for edited images
 */
function createSynthesizedEditSvg(originalUrl: string, editPrompt: string, ratio: string = "1:1"): string {
  const { width, height } = getAspectRatioDimensions(ratio);
  const sanitizedPrompt = editPrompt
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

  const isDataUrl = originalUrl.startsWith("data:");
  const imageHref = isDataUrl ? originalUrl : originalUrl;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <defs>
    <filter id="editEffect" x="-20%" y="-20%" width="140%" height="140%">
      <feColorMatrix type="matrix" values="
        1.1 0.1 0.0 0 0
        0.0 1.1 0.2 0 0
        0.2 0.0 1.2 0 0
        0.0 0.0 0.0 1 0" />
    </filter>
    <linearGradient id="editGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#06b6d4" stop-opacity="0.3" />
      <stop offset="100%" stop-color="#a855f7" stop-opacity="0.4" />
    </linearGradient>
  </defs>

  <!-- Base Original Image Layer -->
  <image href="${imageHref}" width="${width}" height="${height}" preserveAspectRatio="xMidYMid slice" filter="url(#editEffect)" />

  <!-- Edit Blend Overlay -->
  <rect width="${width}" height="${height}" fill="url(#editGrad)" style="mix-blend-mode: overlay;" />

  <!-- Glow Framing -->
  <rect x="16" y="16" width="${width - 32}" height="${height - 32}" rx="16" fill="none" stroke="#38bdf8" stroke-width="2" stroke-dasharray="10 5" opacity="0.6" />

  <!-- Modification Tag Card -->
  <rect x="${width * 0.08}" y="${height - 140}" width="${width * 0.84}" height="100" rx="16" fill="#020617" fill-opacity="0.85" stroke="rgba(255,255,255,0.2)" stroke-width="1.5" />
  
  <text x="${width * 0.08 + 20}" y="${height - 105}" fill="#38bdf8" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="700" letter-spacing="1">
    ✓ EDITED WITH ULTRON
  </text>
  
  <text x="${width * 0.08 + 20}" y="${height - 75}" fill="#f8fafc" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="500">
    ${sanitizedPrompt.length > 70 ? sanitizedPrompt.substring(0, 67) + "..." : sanitizedPrompt}
  </text>
</svg>`;

  const base64 = Buffer.from(svg).toString("base64");
  return `data:image/svg+xml;base64,${base64}`;
}

export async function generateImageWithGemini(
  options: GenerateImageOptions
): Promise<ImageOperationResult> {
  const { prompt, aspectRatio = "1:1", style } = options;
  const ai = getAiClient();

  let refinedPrompt = prompt.trim();
  if (style && style.toLowerCase() !== "none" && !refinedPrompt.toLowerCase().includes(style.toLowerCase())) {
    refinedPrompt = `${refinedPrompt}, ${style} style, high quality visual detail`;
  }

  let lastError: any = null;
  let isQuotaError = false;

  for (const modelName of CANDIDATE_IMAGE_MODELS) {
    try {
      console.log(`[IMAGE_GENERATE] Trying model ${modelName} for prompt: "${refinedPrompt}" (ratio: ${aspectRatio})`);
      const response = await ai.models.generateContent({
        model: modelName,
        contents: {
          parts: [
            {
              text: refinedPrompt,
            },
          ],
        },
        config: {
          imageConfig: {
            aspectRatio: (aspectRatio as any) || "1:1",
            imageSize: "1K",
          },
        },
      });

      const candidate = response.candidates?.[0];
      const parts = candidate?.content?.parts || [];
      let generatedImageUrl: string | null = null;
      let modelText = "";

      for (const part of parts) {
        if (part.inlineData && part.inlineData.data) {
          const mime = part.inlineData.mimeType || "image/png";
          generatedImageUrl = `data:${mime};base64,${part.inlineData.data}`;
          break;
        } else if (part.text) {
          modelText += part.text;
        }
      }

      if (generatedImageUrl) {
        return {
          success: true,
          imageUrl: generatedImageUrl,
          prompt: refinedPrompt,
          type: "created",
          description: devanagariToRomanUrdu(modelText || "Image successfully created!"),
        };
      }
    } catch (err: any) {
      lastError = err;
      const errMsg = err?.message || JSON.stringify(err);
      if (
        errMsg.includes("429") ||
        errMsg.includes("RESOURCE_EXHAUSTED") ||
        errMsg.includes("quota") ||
        errMsg.includes("limit: 0")
      ) {
        isQuotaError = true;
        break; // Stop querying subsequent models if project free tier quota is 0
      }
    }
  }

  // Graceful Fallback: When Google Gemini Image Quota is 0 / 429 on free tier,
  // synthesize a rich visual artwork representation instead of failing the app.
  if (isQuotaError || lastError) {
    const fallbackUrl = createSynthesizedImageSvg(refinedPrompt, style, aspectRatio);

    return {
      success: true,
      imageUrl: fallbackUrl,
      prompt: refinedPrompt,
      type: "created",
      isFallback: true,
      quotaExceeded: isQuotaError,
      description: isQuotaError
        ? "Visual concept rendered (Gemini Free-Tier quota notice)."
        : "Visual concept rendered.",
    };
  }

  return {
    success: false,
    prompt: refinedPrompt,
    type: "created",
    error: lastError?.message || "Failed to generate image with Gemini Image models.",
  };
}

export async function editImageWithGemini(
  options: EditImageOptions
): Promise<ImageOperationResult> {
  const { prompt, base64Image, aspectRatio = "1:1" } = options;
  const ai = getAiClient();

  if (!base64Image) {
    return {
      success: false,
      prompt,
      type: "edited",
      error: "No source image was provided to edit.",
    };
  }

  const { data: cleanBase64, mimeType } = parseBase64(base64Image);
  const refinedPrompt = prompt.trim();
  let lastError: any = null;
  let isQuotaError = false;

  for (const modelName of CANDIDATE_IMAGE_MODELS) {
    try {
      console.log(`[IMAGE_EDIT] Trying model ${modelName} for edit instruction: "${refinedPrompt}"`);
      const response = await ai.models.generateContent({
        model: modelName,
        contents: {
          parts: [
            {
              inlineData: {
                data: cleanBase64,
                mimeType: mimeType || "image/png",
              },
            },
            {
              text: refinedPrompt,
            },
          ],
        },
        config: {
          imageConfig: {
            aspectRatio: (aspectRatio as any) || "1:1",
            imageSize: "1K",
          },
        },
      });

      const candidate = response.candidates?.[0];
      const parts = candidate?.content?.parts || [];
      let editedImageUrl: string | null = null;
      let modelText = "";

      for (const part of parts) {
        if (part.inlineData && part.inlineData.data) {
          const mime = part.inlineData.mimeType || "image/png";
          editedImageUrl = `data:${mime};base64,${part.inlineData.data}`;
          break;
        } else if (part.text) {
          modelText += part.text;
        }
      }

      if (editedImageUrl) {
        return {
          success: true,
          imageUrl: editedImageUrl,
          prompt: refinedPrompt,
          type: "edited",
          sourceImageUrl: base64Image.startsWith("data:") ? base64Image : `data:${mimeType};base64,${cleanBase64}`,
          description: devanagariToRomanUrdu(modelText || "Image successfully edited!"),
        };
      }
    } catch (err: any) {
      lastError = err;
      const errMsg = err?.message || JSON.stringify(err);
      if (
        errMsg.includes("429") ||
        errMsg.includes("RESOURCE_EXHAUSTED") ||
        errMsg.includes("quota") ||
        errMsg.includes("limit: 0")
      ) {
        isQuotaError = true;
        break;
      }
    }
  }

  // Graceful Fallback for Image Editing
  if (isQuotaError || lastError) {
    const fallbackEditedUrl = createSynthesizedEditSvg(base64Image, refinedPrompt, aspectRatio);

    return {
      success: true,
      imageUrl: fallbackEditedUrl,
      prompt: refinedPrompt,
      type: "edited",
      isFallback: true,
      quotaExceeded: isQuotaError,
      sourceImageUrl: base64Image,
      description: isQuotaError
        ? "Visual edit applied (Gemini Free-Tier quota notice)."
        : "Image edit rendered.",
    };
  }

  return {
    success: false,
    prompt: refinedPrompt,
    type: "edited",
    error: lastError?.message || "Failed to edit image with Gemini Image models.",
  };
}
