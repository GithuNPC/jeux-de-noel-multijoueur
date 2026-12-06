export type CharacterId =
  | 'elf'
  | 'santa'
  | 'reindeer'
  | 'gingerbread'
  | 'snowman'
  | 'penguin';

export type HatStyle = 'classic' | 'tophat' | 'crown' | 'antlers' | 'beanie' | 'none';

export type AccessoryId = 'none' | 'shades' | 'glasses' | 'mustache' | 'bowtie' | 'halo';

export type ExpressionId = 'happy' | 'cool' | 'surprised' | 'determined' | 'wink';

export type TrailEffectId = 'none' | 'snow' | 'gold' | 'rainbow' | 'fire';

export interface OptionMeta<T extends string> {
  id: T;
  label: string;
  emoji: string;
}

export const CHARACTER_LIST: readonly OptionMeta<CharacterId>[] = [
  { id: 'elf', label: 'Lutin', emoji: '🧝' },
  { id: 'santa', label: 'Père Noël', emoji: '🎅' },
  { id: 'reindeer', label: 'Renne', emoji: '🦌' },
  { id: 'gingerbread', label: "Pain d'épices", emoji: '🍪' },
  { id: 'snowman', label: 'Bonhomme', emoji: '⛄' },
  { id: 'penguin', label: 'Pingouin', emoji: '🐧' },
] as const;

export const HAT_STYLE_LIST: readonly OptionMeta<HatStyle>[] = [
  { id: 'classic', label: 'Bonnet Noël', emoji: '🎅' },
  { id: 'tophat', label: 'Haut-de-forme', emoji: '🎩' },
  { id: 'crown', label: 'Couronne', emoji: '👑' },
  { id: 'antlers', label: 'Bois de renne', emoji: '🦌' },
  { id: 'beanie', label: 'Bonnet ski', emoji: '🧶' },
  { id: 'none', label: 'Aucun', emoji: '🚫' },
] as const;

export const ACCESSORY_LIST: readonly OptionMeta<AccessoryId>[] = [
  { id: 'none', label: 'Aucun', emoji: '✨' },
  { id: 'shades', label: 'Lunettes ski', emoji: '🕶️' },
  { id: 'glasses', label: 'Rondes or', emoji: '🤓' },
  { id: 'mustache', label: 'Moustache', emoji: '🥸' },
  { id: 'bowtie', label: 'Nœud pap’', emoji: '🎀' },
  { id: 'halo', label: 'Auréole', emoji: '😇' },
] as const;

export const EXPRESSION_LIST: readonly OptionMeta<ExpressionId>[] = [
  { id: 'happy', label: 'Joyeux', emoji: '😄' },
  { id: 'cool', label: 'Cool', emoji: '😎' },
  { id: 'surprised', label: 'Surpris', emoji: '😮' },
  { id: 'determined', label: 'Déterminé', emoji: '😤' },
  { id: 'wink', label: 'Clin d’œil', emoji: '😉' },
] as const;

export const TRAIL_EFFECT_LIST: readonly OptionMeta<TrailEffectId>[] = [
  { id: 'none', label: 'Classique', emoji: '❄️' },
  { id: 'snow', label: 'Flocons', emoji: '🩵' },
  { id: 'gold', label: "Étoiles d'or", emoji: '⭐' },
  { id: 'rainbow', label: 'Arc-en-ciel', emoji: '🌈' },
  { id: 'fire', label: 'Flamme', emoji: '🔥' },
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
  { name: 'Noir Nuit', hex: '#1d2d44' },
  { name: 'Blanc Neige', hex: '#f1f5f9' },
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
  { name: 'Rose Bonbon', hex: '#ff4d6d' },
  { name: 'Argent', hex: '#94a3b8' },
] as const;

export const OUTFIT_COLORS: readonly ColorSwatch[] = [
  { name: 'Rouge Père Noël', hex: '#d90429' },
  { name: 'Vert Lutin', hex: '#2d9b42' },
  { name: 'Bleu Polaire', hex: '#1d4ed8' },
  { name: 'Or Royal', hex: '#d97706' },
  { name: 'Violet Boréal', hex: '#7c3aed' },
  { name: 'Rose Givré', hex: '#db2777' },
  { name: 'Turquoise', hex: '#0891b2' },
  { name: 'Caramel', hex: '#9c5620' },
  { name: 'Bleu Nuit', hex: '#1d2d44' },
  { name: 'Blanc Neige', hex: '#f1f5f9' },
] as const;

export function defaultOutfitColorForCharacter(character: CharacterId): string {
  switch (character) {
    case 'elf':
      return '#2d9b42';
    case 'santa':
      return '#d90429';
    case 'reindeer':
      return '#8b5e34';
    case 'gingerbread':
      return '#b5652d';
    case 'snowman':
      return '#f1f5f9';
    case 'penguin':
      return '#1d2d44';
  }
}

export type PlayerAction = 'idle' | 'jump' | 'duck';

export interface AvatarConfig {
  character: CharacterId;
  hatStyle: HatStyle;
  accessory: AccessoryId;
  expression: ExpressionId;
  outfitColor: string;
  hatColor: string;
  scarfColor: string;
  trailEffect: TrailEffectId;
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
  maxLives?: number;
  startDirection?: 1 | -1;
  updatedAt: number;
}

export type DifficultyId = 'chill' | 'normal' | 'turbo';
export type BarModeId = 'both' | 'low_only' | 'high_only' | 'chaos';
export type BotSkillId = 'easy' | 'medium' | 'pro';

export interface GameOptions {
  difficulty: DifficultyId;
  startingLives: 1 | 3 | 5;
  barMode: BarModeId;
  reversalsEnabled: boolean;
  botSkill: BotSkillId;
  autoStart: boolean;
}

export const DEFAULT_GAME_OPTIONS: GameOptions = {
  difficulty: 'normal',
  startingLives: 3,
  barMode: 'both',
  reversalsEnabled: true,
  botSkill: 'medium',
  autoStart: false,
};

export const MAX_PLAYERS = 20;
export const INITIAL_LIVES = 3;
export const JUMP_DURATION_MS = 700;
export const JUMP_COOLDOWN_MS = 150;
export const DUCK_MIN_DURATION_MS = 800;
export const INVINCIBILITY_MS = 1500;
export const START_GRACE_MS = 2500;
export const COUNTDOWN_SECONDS = 3;

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function isValidOption<T extends string>(
  list: readonly OptionMeta<T>[],
  val: unknown
): val is T {
  return typeof val === 'string' && list.some((item) => item.id === val);
}

export function normalizeAvatarConfig(raw: Partial<AvatarConfig> | null | undefined): AvatarConfig {
  const character: CharacterId = isValidOption(CHARACTER_LIST, raw?.character)
    ? raw.character
    : 'elf';
  const hatStyle: HatStyle = isValidOption(HAT_STYLE_LIST, raw?.hatStyle)
    ? raw.hatStyle
    : character === 'snowman'
      ? 'tophat'
      : 'classic';
  const accessory: AccessoryId = isValidOption(ACCESSORY_LIST, raw?.accessory)
    ? raw.accessory
    : 'none';
  const expression: ExpressionId = isValidOption(EXPRESSION_LIST, raw?.expression)
    ? raw.expression
    : 'happy';
  const trailEffect: TrailEffectId = isValidOption(TRAIL_EFFECT_LIST, raw?.trailEffect)
    ? raw.trailEffect
    : 'none';
  const outfitColor =
    typeof raw?.outfitColor === 'string' && HEX_RE.test(raw.outfitColor)
      ? raw.outfitColor
      : defaultOutfitColorForCharacter(character);
  const hatColor =
    typeof raw?.hatColor === 'string' && HEX_RE.test(raw.hatColor)
      ? raw.hatColor
      : HAT_COLORS[0].hex;
  const scarfColor =
    typeof raw?.scarfColor === 'string' && HEX_RE.test(raw.scarfColor)
      ? raw.scarfColor
      : SCARF_COLORS[0].hex;

  return {
    character,
    hatStyle,
    accessory,
    expression,
    outfitColor,
    hatColor,
    scarfColor,
    trailEffect,
  };
}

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
  const hatStyle = HAT_STYLE_LIST[index % HAT_STYLE_LIST.length].id;
  const accessory = ACCESSORY_LIST[index % ACCESSORY_LIST.length].id;
  const expression = EXPRESSION_LIST[index % EXPRESSION_LIST.length].id;
  const trailEffect = TRAIL_EFFECT_LIST[index % TRAIL_EFFECT_LIST.length].id;
  return {
    character: charMeta.id,
    hatStyle,
    accessory,
    expression,
    outfitColor: defaultOutfitColorForCharacter(charMeta.id),
    hatColor: hat.hex,
    scarfColor: scarf.hex,
    trailEffect,
  };
}

export function randomizeAvatarConfig(): AvatarConfig {
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
  return {
    character: pick(CHARACTER_LIST).id,
    hatStyle: pick(HAT_STYLE_LIST).id,
    accessory: pick(ACCESSORY_LIST).id,
    expression: pick(EXPRESSION_LIST).id,
    outfitColor: pick(OUTFIT_COLORS).hex,
    hatColor: pick(HAT_COLORS).hex,
    scarfColor: pick(SCARF_COLORS).hex,
    trailEffect: pick(TRAIL_EFFECT_LIST).id,
  };
}
