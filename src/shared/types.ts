export type CharacterId =
  | 'elf'
  | 'santa'
  | 'reindeer'
  | 'gingerbread'
  | 'snowman'
  | 'penguin';

export interface CharacterMeta {
  id: CharacterId;
  label: string;
  emoji: string;
}

export const CHARACTER_LIST: readonly CharacterMeta[] = [
  { id: 'elf', label: 'Lutin', emoji: '🧝' },
  { id: 'santa', label: 'Père Noël', emoji: '🎅' },
  { id: 'reindeer', label: 'Renne', emoji: '🦌' },
  { id: 'gingerbread', label: "Pain d'épices", emoji: '🍪' },
  { id: 'snowman', label: 'Bonhomme', emoji: '⛄' },
  { id: 'penguin', label: 'Pingouin', emoji: '🐧' },
] as const;

export interface ColorSwatch {
  name: string;
  hex: string;
}

export const HAT_COLORS: readonly ColorSwatch[] = [
  { name: 'Rouge Noël', hex: '#e63946' },
  { name: 'Vert Sapin', hex: '#2a9d8f' },
  { name: 'Bleu Glacier', hex: '#3a86ff' },
  { name: 'Or Étoile', hex: '#f4a261' },
  { name: 'Prune Magique', hex: '#9b5de5' },
  { name: 'Rose Sucre', hex: '#f15bb5' },
  { name: 'Turquoise', hex: '#00bbf9' },
  { name: 'Chocolat', hex: '#7f4f24' },
] as const;

export const SCARF_COLORS: readonly ColorSwatch[] = [
  { name: 'Vert Houx', hex: '#2ec4b6' },
  { name: 'Rouge Baie', hex: '#ef233c' },
  { name: 'Jaune Or', hex: '#ffbe0b' },
  { name: 'Bleu Nuit', hex: '#4361ee' },
  { name: 'Violet Givré', hex: '#7209b7' },
  { name: 'Corail', hex: '#fb5607' },
  { name: 'Blanc Neige', hex: '#edf2f4' },
  { name: 'Menthe', hex: '#06d6a0' },
] as const;

export type PlayerAction = 'idle' | 'jump' | 'duck';

export interface AvatarConfig {
  character: CharacterId;
  hatColor: string;
  scarfColor: string;
}

export interface PlayerRecord {
  name: string;
  avatar: AvatarConfig;
  ready: boolean;
  lives: number;
  action: PlayerAction;
  timestamp: number;
}

export type PlayersMap = Record<string, PlayerRecord>;

export type RoomStatus = 'lobby' | 'countdown' | 'playing' | 'finished';

export interface RoomMeta {
  status: RoomStatus;
  countdownStart: number | null;
  winnerId: string | null;
  winnerName: string | null;
  round: number;
  updatedAt: number;
}

export const MAX_PLAYERS = 20;
export const INITIAL_LIVES = 3;
export const JUMP_DURATION_MS = 700;
export const JUMP_COOLDOWN_MS = 150;
export const DUCK_MIN_DURATION_MS = 800;
export const INVINCIBILITY_MS = 1500;
export const COUNTDOWN_SECONDS = 3;

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(length = 4): string {
  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
  }
  return code;
}

export function generatePlayerId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36).slice(-4);
  return `p_${ts}${rand}`;
}

export function sanitizeRoomCode(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

export function sanitizePlayerName(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  return trimmed.slice(0, 20) || 'Patineur';
}

export function createDefaultAvatar(index = 0): AvatarConfig {
  const charMeta = CHARACTER_LIST[index % CHARACTER_LIST.length];
  const hat = HAT_COLORS[index % HAT_COLORS.length];
  const scarf = SCARF_COLORS[(index + 1) % SCARF_COLORS.length];
  return {
    character: charMeta.id,
    hatColor: hat.hex,
    scarfColor: scarf.hex,
  };
}
