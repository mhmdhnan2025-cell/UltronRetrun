export interface SpotifyTrackItem {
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

export interface SpotifyUserProfile {
  id: string;
  displayName: string;
  email?: string;
  product?: 'premium' | 'free' | string;
  avatarUrl?: string;
  country?: string;
  followers?: number;
  externalUrl?: string;
}

export interface SpotifyDeviceItem {
  id: string;
  is_active: boolean;
  is_private_session?: boolean;
  is_restricted?: boolean;
  name: string;
  type: string;
  volume_percent?: number;
}

export async function searchSpotify(query: string, limit: number = 8): Promise<{
  success: boolean;
  tracks: SpotifyTrackItem[];
  source: 'spotify_api' | 'curated_fallback';
  error?: string;
}> {
  try {
    const res = await fetch('/api/spotify/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, limit }),
    });
    return await res.json();
  } catch (err: any) {
    return {
      success: false,
      tracks: [],
      source: 'curated_fallback',
      error: err.message,
    };
  }
}

export async function getSpotifyStatus(): Promise<{
  success: boolean;
  hasCredentials: boolean;
  hasToken: boolean;
  isConnected?: boolean;
  userProfile?: SpotifyUserProfile | null;
  clientId?: string | null;
}> {
  try {
    const res = await fetch('/api/spotify/status');
    return await res.json();
  } catch {
    return { success: false, hasCredentials: false, hasToken: false };
  }
}

export async function saveSpotifyCredentials(data: {
  clientId?: string;
  clientSecret?: string;
  accessToken?: string;
}): Promise<{ success: boolean; hasCredentials: boolean }> {
  try {
    const res = await fetch('/api/spotify/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return await res.json();
  } catch {
    return { success: false, hasCredentials: false };
  }
}

export async function getSpotifyAuthUrl(origin?: string): Promise<{
  success: boolean;
  url?: string;
  redirectUri?: string;
  error?: string;
}> {
  try {
    const queryOrigin = origin || (typeof window !== 'undefined' ? window.location.origin : '');
    const res = await fetch(`/api/spotify/auth-url?origin=${encodeURIComponent(queryOrigin)}`);
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function submitSpotifyUserToken(token: string): Promise<{
  success: boolean;
  userProfile?: SpotifyUserProfile;
  devices?: SpotifyDeviceItem[];
  error?: string;
}> {
  try {
    const res = await fetch('/api/spotify/user-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function getSpotifySession(): Promise<{
  success: boolean;
  isConnected: boolean;
  userProfile?: SpotifyUserProfile;
  devices?: SpotifyDeviceItem[];
}> {
  try {
    const res = await fetch('/api/spotify/session');
    return await res.json();
  } catch {
    return { success: false, isConnected: false };
  }
}

export async function disconnectSpotifyUser(): Promise<boolean> {
  try {
    const res = await fetch('/api/spotify/disconnect', { method: 'POST' });
    const data = await res.json();
    return Boolean(data.success);
  } catch {
    return false;
  }
}

export async function playSpotifyTrack(spotifyUri: string, deviceId?: string): Promise<{
  success: boolean;
  playedOnDevice?: boolean;
  activeDevice?: SpotifyDeviceItem;
  error?: string;
}> {
  try {
    const res = await fetch('/api/spotify/play', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ spotifyUri, deviceId }),
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function pauseSpotifyPlayback(): Promise<boolean> {
  try {
    const res = await fetch('/api/spotify/pause', { method: 'POST' });
    const data = await res.json();
    return Boolean(data.success);
  } catch {
    return false;
  }
}

export async function nextSpotifyTrack(): Promise<boolean> {
  try {
    const res = await fetch('/api/spotify/next', { method: 'POST' });
    const data = await res.json();
    return Boolean(data.success);
  } catch {
    return false;
  }
}

export async function previousSpotifyTrack(): Promise<boolean> {
  try {
    const res = await fetch('/api/spotify/previous', { method: 'POST' });
    const data = await res.json();
    return Boolean(data.success);
  } catch {
    return false;
  }
}

export async function getSpotifyDevices(): Promise<{
  success: boolean;
  devices: SpotifyDeviceItem[];
}> {
  try {
    const res = await fetch('/api/spotify/devices');
    return await res.json();
  } catch {
    return { success: false, devices: [] };
  }
}

export async function getSpotifyCurrentlyPlaying(): Promise<{
  success: boolean;
  isPlaying: boolean;
  track?: SpotifyTrackItem;
  device?: SpotifyDeviceItem;
  isConnected?: boolean;
}> {
  try {
    const res = await fetch('/api/spotify/current-track');
    return await res.json();
  } catch {
    return { success: false, isPlaying: false };
  }
}

export function openInSpotifyApp(uri: string) {
  if (typeof window !== 'undefined') {
    window.location.href = uri;
  }
}

export function openSpotifyWebSearch(query: string) {
  if (typeof window !== 'undefined') {
    window.open(`https://open.spotify.com/search/${encodeURIComponent(query)}`, '_blank');
  }
}
