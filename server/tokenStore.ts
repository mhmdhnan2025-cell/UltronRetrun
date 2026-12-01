import fs from "fs";
import path from "path";

// In-memory token storage on the server for active sessions
let personalToken: string | null = null;
let universityToken: string | null = null;

const SPOTIFY_SESSION_FILE = path.join(process.cwd(), "spotify_user_session.json");

interface SpotifySessionData {
  userToken: string | null;
  refreshToken?: string | null;
  expiresAt?: number | null;
  userProfile: any | null;
}

let spotifySession: SpotifySessionData = {
  userToken: null,
  refreshToken: null,
  expiresAt: null,
  userProfile: null,
};

// Load saved Spotify session if available on startup
try {
  if (fs.existsSync(SPOTIFY_SESSION_FILE)) {
    const raw = fs.readFileSync(SPOTIFY_SESSION_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    if (parsed.userToken) {
      spotifySession = parsed;
    }
  }
} catch (err) {
  console.warn("[SPOTIFY_SESSION_LOAD_WARN]", err);
}

function persistSpotifySession() {
  try {
    fs.writeFileSync(SPOTIFY_SESSION_FILE, JSON.stringify(spotifySession, null, 2), "utf-8");
  } catch (err) {
    console.warn("[SPOTIFY_SESSION_SAVE_WARN]", err);
  }
}

export function setServerTokens(tokens: { personal?: string | null; university?: string | null }) {
  if (tokens.personal !== undefined) {
    personalToken = tokens.personal;
  }
  if (tokens.university !== undefined) {
    universityToken = tokens.university;
  }
}

export function getServerAccessToken(role: "personal" | "university" = "personal"): string | null {
  if (role === "university") {
    return universityToken || personalToken;
  }
  return personalToken || universityToken;
}

export function hasServerToken(role: "personal" | "university" = "personal"): boolean {
  return Boolean(getServerAccessToken(role));
}

// ==========================================
// SPOTIFY USER AUTH & PLAYBACK SESSION
// ==========================================
export function setSpotifyUserSession(data: {
  userToken: string | null;
  refreshToken?: string | null;
  expiresIn?: number | null;
  userProfile?: any | null;
}) {
  spotifySession.userToken = data.userToken;
  if (data.refreshToken !== undefined) {
    spotifySession.refreshToken = data.refreshToken;
  }
  if (data.expiresIn) {
    spotifySession.expiresAt = Date.now() + (data.expiresIn - 60) * 1000;
  }
  if (data.userProfile !== undefined) {
    spotifySession.userProfile = data.userProfile;
  }
  persistSpotifySession();
}

export function getSpotifyUserToken(): string | null {
  return spotifySession.userToken;
}

export function getSpotifyUserProfile(): any | null {
  return spotifySession.userProfile;
}

export function getSpotifySessionInfo() {
  return {
    isConnected: Boolean(spotifySession.userToken),
    userProfile: spotifySession.userProfile,
    expiresAt: spotifySession.expiresAt,
  };
}

export function clearSpotifyUserSession() {
  spotifySession = {
    userToken: null,
    refreshToken: null,
    expiresAt: null,
    userProfile: null,
  };
  persistSpotifySession();
}
