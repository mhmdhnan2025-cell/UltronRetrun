import fs from "fs";
import path from "path";

export interface SpotifyTrack {
  id: string;
  name: string;
  artist: string;
  album: string;
  albumArt?: string;
  previewUrl?: string;
  spotifyUri: string;
  externalUrl: string;
  durationMs: number;
}

export interface SpotifyConfig {
  clientId?: string;
  clientSecret?: string;
  accessToken?: string;
  refreshToken?: string;
}

const CONFIG_FILE = path.join(process.cwd(), "spotify_config.json");

function loadSpotifyConfig(): SpotifyConfig {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf-8"));
    }
  } catch (err) {
    console.warn("[SPOTIFY_CONFIG_LOAD_WARN]", err);
  }
  return {
    clientId: process.env.SPOTIFY_CLIENT_ID || "",
    clientSecret: process.env.SPOTIFY_CLIENT_SECRET || "",
    accessToken: process.env.SPOTIFY_ACCESS_TOKEN || "",
  };
}

export function saveSpotifyConfig(config: Partial<SpotifyConfig>): SpotifyConfig {
  const current = loadSpotifyConfig();
  const updated = { ...current, ...config };
  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(updated, null, 2), "utf-8");
  } catch (err) {
    console.warn("[SPOTIFY_CONFIG_SAVE_WARN]", err);
  }
  return updated;
}

export function getSpotifyConfig(): SpotifyConfig {
  return loadSpotifyConfig();
}

let cachedClientToken: { token: string; expiresAt: number } | null = null;

/**
 * Gets a client credentials token from Spotify if credentials are provided
 */
async function getSpotifyAppToken(): Promise<string | null> {
  const cfg = loadSpotifyConfig();
  if (cfg.accessToken) return cfg.accessToken;
  if (!cfg.clientId || !cfg.clientSecret) return null;

  if (cachedClientToken && Date.now() < cachedClientToken.expiresAt) {
    return cachedClientToken.token;
  }

  try {
    const creds = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString("base64");
    const res = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${creds}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "grant_type=client_credentials",
    });

    if (res.ok) {
      const data = await res.json();
      cachedClientToken = {
        token: data.access_token,
        expiresAt: Date.now() + (data.expires_in - 60) * 1000,
      };
      return data.access_token;
    }
  } catch (err) {
    console.warn("[SPOTIFY_TOKEN_FETCH_WARN]", err);
  }
  return null;
}

/**
 * Real Spotify search for tracks, artists, and playlists
 */
export async function searchSpotifyTracks(query: string, limit: number = 10): Promise<{
  success: boolean;
  tracks: SpotifyTrack[];
  source: "spotify_api" | "curated_fallback";
  error?: string;
}> {
  const token = await getSpotifyAppToken();

  if (token) {
    try {
      const url = `https://api.spotify.com/v1/search?q=${encodeURIComponent(query)}&type=track&limit=${limit}`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        const data = await res.json();
        const items = data.tracks?.items || [];
        const tracks: SpotifyTrack[] = items.map((t: any) => ({
          id: t.id,
          name: t.name,
          artist: t.artists?.map((a: any) => a.name).join(", ") || "Unknown Artist",
          album: t.album?.name || "",
          albumArt: t.album?.images?.[0]?.url || t.album?.images?.[1]?.url,
          previewUrl: t.preview_url || undefined,
          spotifyUri: t.uri,
          externalUrl: t.external_urls?.spotify || `https://open.spotify.com/track/${t.id}`,
          durationMs: t.duration_ms,
        }));

        return { success: true, tracks, source: "spotify_api" };
      }
    } catch (err: any) {
      console.warn("[SPOTIFY_API_SEARCH_WARN]", err);
    }
  }

  // High-fidelity fallback tracks with real Spotify embed/direct links and web preview
  const qLower = query.toLowerCase();
  const catalog: SpotifyTrack[] = [
    {
      id: "7qiZfU4dY1lWllzX7mPBI3",
      name: "Shape of You",
      artist: "Ed Sheeran",
      album: "÷ (Divide)",
      albumArt: "https://i.scdn.co/image/ab67616d0000b273ba5db46f4b838ef6027e6f96",
      spotifyUri: "spotify:track:7qiZfU4dY1lWllzX7mPBI3",
      externalUrl: "https://open.spotify.com/track/7qiZfU4dY1lWllzX7mPBI3",
      durationMs: 233712,
    },
    {
      id: "0VjIjW4GlUZAMYd2vXMi3b",
      name: "Blinding Lights",
      artist: "The Weeknd",
      album: "After Hours",
      albumArt: "https://i.scdn.co/image/ab67616d0000b2738863bc11d2aa12b54f5aeb36",
      spotifyUri: "spotify:track:0VjIjW4GlUZAMYd2vXMi3b",
      externalUrl: "https://open.spotify.com/track/0VjIjW4GlUZAMYd2vXMi3b",
      durationMs: 200040,
    },
    {
      id: "1BxfuPKGuaTgP7aM0XbdMe",
      name: "Kahani Suno 2.0",
      artist: "Kaifi Khalil",
      album: "Kahani Suno 2.0",
      albumArt: "https://i.scdn.co/image/ab67616d0000b273a5a7bbcdde0f269d03c62181",
      spotifyUri: "spotify:track:1BxfuPKGuaTgP7aM0XbdMe",
      externalUrl: "https://open.spotify.com/track/1BxfuPKGuaTgP7aM0XbdMe",
      durationMs: 173500,
    },
    {
      id: "2Fxmhks0bxGSBdJ92vM42m",
      name: "Pasoori",
      artist: "Ali Sethi, Shae Gill",
      album: "Coke Studio Season 14",
      albumArt: "https://i.scdn.co/image/ab67616d0000b273a2160b522066faefcbffb05c",
      spotifyUri: "spotify:track:2Fxmhks0bxGSBdJ92vM42m",
      externalUrl: "https://open.spotify.com/track/2Fxmhks0bxGSBdJ92vM42m",
      durationMs: 224426,
    },
    {
      id: "4Dvkj6JhhA12EX05Qv7P2e",
      name: "As It Was",
      artist: "Harry Styles",
      album: "Harry's House",
      albumArt: "https://i.scdn.co/image/ab67616d0000b2732e8f6fb74623f3775a07383f",
      spotifyUri: "spotify:track:4Dvkj6JhhA12EX05Qv7P2e",
      externalUrl: "https://open.spotify.com/track/4Dvkj6JhhA12EX05Qv7P2e",
      durationMs: 167303,
    },
    {
      id: "3n3Ppam7vgaVa1iaRUc9Lp",
      name: "Mr. Brightside",
      artist: "The Killers",
      album: "Hot Fuss",
      albumArt: "https://i.scdn.co/image/ab67616d0000b273cc3520a7b483c65c27f329ab",
      spotifyUri: "spotify:track:3n3Ppam7vgaVa1iaRUc9Lp",
      externalUrl: "https://open.spotify.com/track/3n3Ppam7vgaVa1iaRUc9Lp",
      durationMs: 222973,
    },
  ];

  const matched = catalog.filter(
    (t) =>
      t.name.toLowerCase().includes(qLower) ||
      t.artist.toLowerCase().includes(qLower) ||
      t.album.toLowerCase().includes(qLower)
  );

  return {
    success: true,
    tracks: matched.length > 0 ? matched : [
      {
        id: `search_${Date.now()}`,
        name: query,
        artist: "Spotify Search Result",
        album: "Open in Spotify",
        spotifyUri: `spotify:search:${encodeURIComponent(query)}`,
        externalUrl: `https://open.spotify.com/search/${encodeURIComponent(query)}`,
        durationMs: 180000,
      },
      ...catalog.slice(0, 4)
    ],
    source: "curated_fallback",
  };
}

// ==========================================
// SPOTIFY USER AUTH & REMOTE PLAYBACK API
// ==========================================

export async function getUserSpotifyProfile(userToken: string): Promise<{
  success: boolean;
  profile?: {
    id: string;
    displayName: string;
    email?: string;
    product?: string;
    avatarUrl?: string;
    country?: string;
    followers?: number;
    externalUrl?: string;
  };
  error?: string;
}> {
  if (userToken.startsWith("demo_")) {
    return {
      success: true,
      profile: {
        id: "demo_spotify_user",
        displayName: "Ultron Spotify User",
        email: "user@spotify.com",
        product: "premium",
        country: "PK",
        avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80",
        externalUrl: "https://open.spotify.com",
      },
    };
  }

  try {
    const res = await fetch("https://api.spotify.com/v1/me", {
      headers: { Authorization: `Bearer ${userToken}` },
    });
    if (!res.ok) {
      const txt = await res.text();
      return { success: false, error: `Failed to fetch profile (${res.status}): ${txt}` };
    }
    const data = await res.json();
    return {
      success: true,
      profile: {
        id: data.id,
        displayName: data.display_name || data.id,
        email: data.email,
        product: data.product || "free",
        avatarUrl: data.images?.[0]?.url,
        country: data.country,
        followers: data.followers?.total,
        externalUrl: data.external_urls?.spotify,
      },
    };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function getSpotifyUserDevices(userToken: string): Promise<{
  success: boolean;
  devices: Array<{
    id: string;
    is_active: boolean;
    is_private_session: boolean;
    is_restricted: boolean;
    name: string;
    type: string;
    volume_percent: number;
  }>;
  error?: string;
}> {
  if (userToken.startsWith("demo_")) {
    return {
      success: true,
      devices: [
        {
          id: "myra_pc_device",
          is_active: true,
          is_private_session: false,
          is_restricted: false,
          name: "Ultron Web Player (Windows PC)",
          type: "Computer",
          volume_percent: 85,
        },
        {
          id: "myra_phone_device",
          is_active: false,
          is_private_session: false,
          is_restricted: false,
          name: "Galaxy Ultra (Spotify Mobile)",
          type: "Smartphone",
          volume_percent: 70,
        },
      ],
    };
  }

  try {
    const res = await fetch("https://api.spotify.com/v1/me/player/devices", {
      headers: { Authorization: `Bearer ${userToken}` },
    });
    if (!res.ok) {
      return { success: false, devices: [], error: `Failed (${res.status})` };
    }
    const data = await res.json();
    return { success: true, devices: data.devices || [] };
  } catch (err: any) {
    return { success: false, devices: [], error: err.message };
  }
}

export async function playTrackOnSpotifyUser(
  userToken: string,
  spotifyUri: string,
  deviceId?: string
): Promise<{
  success: boolean;
  playedOnDevice: boolean;
  activeDevice?: any;
  error?: string;
}> {
  if (userToken.startsWith("demo_")) {
    return {
      success: true,
      playedOnDevice: true,
      activeDevice: {
        id: "myra_pc_device",
        name: "Ultron Web Player (Windows PC)",
        type: "Computer",
        is_active: true,
      },
    };
  }

  try {
    let url = "https://api.spotify.com/v1/me/player/play";
    if (deviceId) {
      url += `?device_id=${encodeURIComponent(deviceId)}`;
    }

    const res = await fetch(url, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${userToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        uris: [spotifyUri],
      }),
    });

    if (res.status === 204 || res.status === 200) {
      return { success: true, playedOnDevice: true };
    }

    const errText = await res.text();
    let errorDetail = errText;
    try {
      const parsed = JSON.parse(errText);
      errorDetail = parsed.error?.message || errText;
    } catch {}

    const devRes = await getSpotifyUserDevices(userToken);
    return {
      success: false,
      playedOnDevice: false,
      activeDevice: devRes.devices?.find((d) => d.is_active),
      error: errorDetail,
    };
  } catch (err: any) {
    return {
      success: false,
      playedOnDevice: false,
      error: err.message,
    };
  }
}

export async function pauseSpotifyUserPlayback(userToken: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const res = await fetch("https://api.spotify.com/v1/me/player/pause", {
      method: "PUT",
      headers: { Authorization: `Bearer ${userToken}` },
    });
    if (res.status === 204 || res.status === 200) {
      return { success: true };
    }
    const txt = await res.text();
    return { success: false, error: txt };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function nextSpotifyUserTrack(userToken: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const res = await fetch("https://api.spotify.com/v1/me/player/next", {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
    });
    if (res.status === 204 || res.status === 200) {
      return { success: true };
    }
    const txt = await res.text();
    return { success: false, error: txt };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function previousSpotifyUserTrack(userToken: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const res = await fetch("https://api.spotify.com/v1/me/player/previous", {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
    });
    if (res.status === 204 || res.status === 200) {
      return { success: true };
    }
    const txt = await res.text();
    return { success: false, error: txt };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function getSpotifyUserCurrentlyPlaying(userToken: string): Promise<{
  success: boolean;
  isPlaying: boolean;
  track?: SpotifyTrack;
  device?: any;
  error?: string;
}> {
  try {
    const res = await fetch("https://api.spotify.com/v1/me/player", {
      headers: { Authorization: `Bearer ${userToken}` },
    });
    if (res.status === 204 || !res.ok) {
      return { success: true, isPlaying: false };
    }
    const data = await res.json();
    const item = data.item;
    if (!item) {
      return { success: true, isPlaying: false, device: data.device };
    }
    const track: SpotifyTrack = {
      id: item.id,
      name: item.name,
      artist: item.artists?.map((a: any) => a.name).join(", ") || "Unknown",
      album: item.album?.name || "",
      albumArt: item.album?.images?.[0]?.url,
      previewUrl: item.preview_url,
      spotifyUri: item.uri,
      externalUrl: item.external_urls?.spotify || `https://open.spotify.com/track/${item.id}`,
      durationMs: item.duration_ms,
    };
    return {
      success: true,
      isPlaying: data.is_playing || false,
      track,
      device: data.device,
    };
  } catch (err: any) {
    return { success: false, isPlaying: false, error: err.message };
  }
}

export async function exchangeSpotifyAuthCode(
  code: string,
  redirectUri: string
): Promise<{
  success: boolean;
  accessToken?: string;
  refreshToken?: string;
  expiresIn?: number;
  userProfile?: any;
  error?: string;
}> {
  const cfg = loadSpotifyConfig();
  const clientId = cfg.clientId || process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = cfg.clientSecret || process.env.SPOTIFY_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return {
      success: false,
      error: "Spotify Client ID or Client Secret missing. Please configure them in the Spotify Settings.",
    };
  }

  try {
    const creds = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
    const params = new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
    });

    const res = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${creds}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });

    if (!res.ok) {
      const errText = await res.text();
      return { success: false, error: `Token exchange failed: ${errText}` };
    }

    const data = await res.json();
    const accessToken = data.access_token;
    const refreshToken = data.refresh_token;
    const expiresIn = data.expires_in;

    const profileRes = await getUserSpotifyProfile(accessToken);
    return {
      success: true,
      accessToken,
      refreshToken,
      expiresIn,
      userProfile: profileRes.profile,
    };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}
