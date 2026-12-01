// Server-side API Key Manager for Gemini Services
// Supports environment variables (GEMINI_API_KEY) and runtime user configuration via Assistant Settings

import fs from 'node:fs';
import path from 'node:path';

const keyDirectory = path.join(process.cwd(), '.myra');
const keyPath = path.join(keyDirectory, 'gemini-key');

function readSavedKey(): string {
  try {
    return fs.readFileSync(keyPath, 'utf8').trim();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      console.warn('[Gemini] Could not read the saved key.');
    }
    return '';
  }
}

let customGeminiApiKey = readSavedKey();

export interface ValidationRecord {
  testedAt?: string;
  status: 'connected' | 'not_configured' | 'invalid_key' | 'quota_exhausted' | 'error' | 'untested';
  latencyMs?: number;
  message?: string;
  testedModel?: string;
}

let lastValidation: ValidationRecord = {
  status: 'untested',
};

export function setCustomApiKey(key: string): void {
  const cleanKey = key.trim();
  fs.mkdirSync(keyDirectory, { recursive: true, mode: 0o700 });
  const temporaryPath = keyPath + '.' + process.pid + '.tmp';
  try {
    fs.writeFileSync(temporaryPath, cleanKey, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(temporaryPath, keyPath);
  } finally {
    fs.rmSync(temporaryPath, { force: true });
  }
  customGeminiApiKey = cleanKey;
  // Reset validation status on key change
  lastValidation = {
    status: 'untested',
    message: 'New key configured; awaiting validation test.',
  };
}

export function clearCustomApiKey(): void {
  fs.rmSync(keyPath, { force: true });
  customGeminiApiKey = "";
  lastValidation = {
    status: 'untested',
    message: 'Custom key cleared; reverted to environment settings.',
  };
}

export function getEffectiveGeminiApiKey(): string {
  return (customGeminiApiKey || process.env.GEMINI_API_KEY || "").trim();
}

export function setValidationResult(res: {
  status: 'connected' | 'not_configured' | 'invalid_key' | 'quota_exhausted' | 'error' | 'untested';
  latencyMs?: number;
  message?: string;
  testedModel?: string;
}): void {
  lastValidation = {
    ...res,
    testedAt: new Date().toISOString(),
  };
}

export function getApiKeyStatus(): {
  configured: boolean;
  hasKey: boolean;
  source: 'env' | 'user' | 'none';
  status: 'connected' | 'not_configured' | 'invalid_key' | 'quota_exhausted' | 'error' | 'untested';
  maskedKey: string;
  lastValidation: ValidationRecord;
} {
  const key = getEffectiveGeminiApiKey();
  const source = customGeminiApiKey ? 'user' : process.env.GEMINI_API_KEY ? 'env' : 'none';
  const maskedKey = key
    ? key.length > 8
      ? `${key.slice(0, 4)}••••••••${key.slice(-4)}`
      : '••••••••'
    : '';

  const currentStatus = !key
    ? 'not_configured'
    : lastValidation.status !== 'untested'
    ? lastValidation.status
    : 'connected';

  return {
    configured: Boolean(key),
    hasKey: Boolean(key),
    source,
    status: currentStatus,
    maskedKey,
    lastValidation,
  };
}

