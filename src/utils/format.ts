import type { Tournament, TournamentMap } from '../types';

export const HERO_BANNER_IMAGE = '/src/assets/images/hero_esports_arena_1796784572463.jpg';
export const BATTLE_ROYALE_BANNER = '/src/assets/images/banner_battle_royale_1796785141233.jpg';
export const CLASH_SQUAD_BANNER = '/src/assets/images/banner_clash_squad_1796785142760.jpg';

export const MAP_IMAGES: Record<TournamentMap, string> = {
  Bermuda: '/src/assets/images/map_bermuda_1796784573873.jpg',
  Purgatory: '/src/assets/images/map_purgatory_1796784573784.jpg',
  Kalahari: '/src/assets/images/map_kalahari_1796784574054.jpg',
  Alpine: '/src/assets/images/map_purgatory_1796784573784.jpg',
  NeXTerra: '/src/assets/images/hero_esports_arena_1796784572463.jpg',
};

export function isSafeImageSrc(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getTournamentBanner(tournament: Pick<Tournament, 'bannerImageUrl' | 'category' | 'map'>): string {
  if (isSafeImageSrc(tournament.bannerImageUrl)) {
    return tournament.bannerImageUrl!.trim();
  }
  if (tournament.category === 'Clash Squad') {
    return CLASH_SQUAD_BANNER;
  }
  if (tournament.category === 'Battle Royale') {
    return tournament.map === 'Bermuda'
      ? BATTLE_ROYALE_BANNER
      : MAP_IMAGES[tournament.map] || BATTLE_ROYALE_BANNER;
  }
  return MAP_IMAGES[tournament.map] || HERO_BANNER_IMAGE;
}

export function formatCurrency(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function formatMatchDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'TBD';
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function getMinutesUntil(iso: string, nowMs = Date.now()): number {
  const target = new Date(iso).getTime();
  return Math.ceil((target - nowMs) / 60000);
}

export function formatCountdown(iso: string, nowMs = Date.now()): string {
  const diffMs = new Date(iso).getTime() - nowMs;
  if (diffMs <= 0) return 'Live / Starting';
  const totalSec = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hours > 0) {
    return `${hours}h ${mins}m`;
  }
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

export function readImageFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type)) {
      reject(new Error('Only PNG, JPG, or WEBP images are supported.'));
      return;
    }
    if (file.size > 1_400_000) {
      reject(new Error('Image file must be under 1.4 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read selected image.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}
