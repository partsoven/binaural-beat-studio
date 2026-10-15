const ACK = 'bbs.ack.v1';
const SAVES = 'bbs.saves.v1';

export interface SavedDesign { id: string; name: string; text: string; savedAt: number }

export function readAck(): boolean {
  try { return localStorage.getItem(ACK) === '1'; } catch { return false; }
}
export function writeAck(): void {
  try { localStorage.setItem(ACK, '1'); } catch { /* storage unavailable: acknowledgement will be asked again */ }
}
export function readSaves(): SavedDesign[] {
  try {
    const v = JSON.parse(localStorage.getItem(SAVES) || '[]');
    return Array.isArray(v) ? v.filter((s) => s && typeof s.text === 'string' && typeof s.name === 'string') : [];
  } catch { return []; }
}
export function writeSaves(s: SavedDesign[]): boolean {
  try { localStorage.setItem(SAVES, JSON.stringify(s)); return true; } catch { return false; }
}
export const toB64 = (t: string) => {
  const bytes = new TextEncoder().encode(t);
  let s = ''; bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
export const fromB64 = (b: string) => {
  const s = atob(b.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(s, (c) => c.charCodeAt(0)));
};
