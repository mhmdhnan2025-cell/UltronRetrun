import fs from "fs";
import path from "path";
import os from "os";

export interface SearchedFileInfo {
  name: string;
  path: string;
  sizeBytes: number;
  sizeFormatted: string;
  lastModifiedMs: number;
  lastModifiedFormatted: string;
  extension: string;
  directory: string;
  relevanceScore: number;
  isLatestCandidate: boolean;
  versionClue?: string;
}

// Ignore directories that cause infinite loops, huge scans, or permission errors
const IGNORE_DIRS = new Set([
  "node_modules",
  ".git",
  ".vscode",
  ".idea",
  "AppData",
  "Local Settings",
  "Application Data",
  "Cookies",
  "Recent",
  "System Volume Information",
  "$Recycle.Bin",
  "Windows",
  "proc",
  "sys",
  "dev",
  ".cache",
  "dist",
  "build",
  "coverage",
]);

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

function formatDate(ms: number): string {
  const d = new Date(ms);
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Searches the filesystem for files matching keywords (e.g. 'resume', 'cv', 'report')
 * Prioritizes latest modified files and relevant document extensions.
 */
export async function searchPCFilesIntelligently(
  query: string,
  options: {
    maxResults?: number;
    preferredExtensions?: string[];
    customStartPath?: string;
  } = {}
): Promise<{
  success: boolean;
  query: string;
  files: SearchedFileInfo[];
  totalFound: number;
  bestMatch?: SearchedFileInfo;
  recommendationMessage: string;
}> {
  const maxResults = options.maxResults || 10;
  const preferredExts = options.preferredExtensions || [
    ".pdf",
    ".docx",
    ".doc",
    ".pptx",
    ".xlsx",
    ".txt",
    ".zip",
    ".png",
    ".jpg",
  ];

  const searchTerms = query
    .toLowerCase()
    .split(/[\s,._-]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1);

  // If query is "resume", also search "cv" and vice versa
  if (searchTerms.includes("resume") && !searchTerms.includes("cv")) {
    searchTerms.push("cv");
  } else if (searchTerms.includes("cv") && !searchTerms.includes("resume")) {
    searchTerms.push("resume");
  }

  const searchRoots: string[] = [];
  const homeDir = os.homedir();

  if (options.customStartPath && fs.existsSync(options.customStartPath)) {
    searchRoots.push(options.customStartPath);
  } else {
    // Add common user desktop/documents folders
    const candidates = [
      path.join(homeDir, "Documents"),
      path.join(homeDir, "Desktop"),
      path.join(homeDir, "Downloads"),
      path.join(homeDir, "OneDrive"),
      path.join(homeDir, "Google Drive"),
      process.cwd(), // App directory/workspace
    ];

    for (const c of candidates) {
      if (fs.existsSync(c)) {
        searchRoots.push(c);
      }
    }

    if (searchRoots.length === 0) {
      searchRoots.push(homeDir);
    }
  }

  const collectedFiles: SearchedFileInfo[] = [];
  const seenPaths = new Set<string>();

  function scanDirectory(dir: string, depth: number) {
    if (depth > 4) return;
    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.name.startsWith(".") && entry.name !== ".env") continue;
        if (IGNORE_DIRS.has(entry.name)) continue;

        const fullPath = path.join(dir, entry.name);
        if (seenPaths.has(fullPath)) continue;

        if (entry.isDirectory()) {
          scanDirectory(fullPath, depth + 1);
        } else if (entry.isFile()) {
          seenPaths.add(fullPath);
          const lowerName = entry.name.toLowerCase();
          const ext = path.extname(entry.name).toLowerCase();

          // Calculate keyword matching score
          let matches = 0;
          for (const term of searchTerms) {
            if (lowerName.includes(term)) {
              matches++;
            }
          }

          if (matches > 0) {
            try {
              const stat = fs.statSync(fullPath);
              let score = matches * 100;

              // Boost preferred document extensions
              if (preferredExts.includes(ext)) {
                score += 50;
              }

              // Detect version clues in filename (e.g. 2026, 2025, v2, final, updated)
              let versionClue = "";
              const yearMatch = lowerName.match(/202[4-9]/);
              if (yearMatch) {
                versionClue = yearMatch[0];
                score += 80;
              }
              if (lowerName.includes("updated") || lowerName.includes("latest") || lowerName.includes("new")) {
                score += 40;
                versionClue = versionClue ? `${versionClue} (Updated)` : "Updated";
              }
              if (lowerName.includes("final")) {
                score += 30;
              }

              collectedFiles.push({
                name: entry.name,
                path: fullPath,
                sizeBytes: stat.size,
                sizeFormatted: formatBytes(stat.size),
                lastModifiedMs: stat.mtimeMs,
                lastModifiedFormatted: formatDate(stat.mtimeMs),
                extension: ext,
                directory: dir,
                relevanceScore: score,
                isLatestCandidate: false,
                versionClue: versionClue || undefined,
              });
            } catch {
              // Permission or stat error, skip file
            }
          }
        }
      }
    } catch {
      // Permission error scanning dir, ignore
    }
  }

  for (const root of searchRoots) {
    scanDirectory(root, 0);
  }

  // Sort primarily by relevanceScore and then lastModifiedMs descending (newest file first)
  collectedFiles.sort((a, b) => {
    // If scores are relatively close, prefer newer file
    const mtimeDiff = b.lastModifiedMs - a.lastModifiedMs;
    const scoreDiff = b.relevanceScore - a.relevanceScore;
    if (Math.abs(scoreDiff) < 60) {
      return mtimeDiff;
    }
    return scoreDiff;
  });

  if (collectedFiles.length > 0) {
    collectedFiles[0].isLatestCandidate = true;
  }

  const topResults = collectedFiles.slice(0, maxResults);
  const best = topResults[0];

  let recommendationMessage = "";
  if (best) {
    recommendationMessage = `I found "${best.name}" (${best.sizeFormatted}, updated ${best.lastModifiedFormatted}) as the latest and most relevant file on your PC.`;
  } else {
    recommendationMessage = `No files matching "${query}" were found in standard PC folders (Documents, Desktop, Downloads). You can specify another folder or verify the file name.`;
  }

  return {
    success: topResults.length > 0,
    query,
    files: topResults,
    totalFound: collectedFiles.length,
    bestMatch: best,
    recommendationMessage,
  };
}

/**
 * Reads a local file on PC and prepares base64 attachment data for Gmail API.
 */
export function getFileAttachmentData(filePath: string): {
  success: boolean;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  base64Data?: string;
  error?: string;
} {
  try {
    if (!fs.existsSync(filePath)) {
      return { success: false, filename: path.basename(filePath), mimeType: "", sizeBytes: 0, error: "File not found" };
    }
    const buffer = fs.readFileSync(filePath);
    const ext = path.extname(filePath).toLowerCase();

    let mimeType = "application/octet-stream";
    if (ext === ".pdf") mimeType = "application/pdf";
    else if (ext === ".docx") mimeType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    else if (ext === ".doc") mimeType = "application/msword";
    else if (ext === ".pptx") mimeType = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
    else if (ext === ".xlsx") mimeType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    else if (ext === ".png") mimeType = "image/png";
    else if (ext === ".jpg" || ext === ".jpeg") mimeType = "image/jpeg";
    else if (ext === ".txt") mimeType = "text/plain";
    else if (ext === ".zip") mimeType = "application/zip";

    return {
      success: true,
      filename: path.basename(filePath),
      mimeType,
      sizeBytes: buffer.length,
      base64Data: buffer.toString("base64"),
    };
  } catch (err: any) {
    return {
      success: false,
      filename: path.basename(filePath),
      mimeType: "",
      sizeBytes: 0,
      error: err?.message || "Failed to read file",
    };
  }
}
