import type { AvatarConfig } from './types';

function adjustHex(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, v));
  const r = clamp(((num >> 16) & 0xff) + amount);
  const g = clamp(((num >> 8) & 0xff) + amount);
  const b = clamp((num & 0xff) + amount);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

let svgCounter = 0;

export function renderCartoonAvatarSvg(avatar: AvatarConfig, size = 140): string {
  svgCounter += 1;
  const uid = `av${svgCounter}`;
  const hatLight = adjustHex(avatar.hatColor, 36);
  const hatDark = adjustHex(avatar.hatColor, -40);
  const scarfLight = adjustHex(avatar.scarfColor, 32);
  const scarfDark = adjustHex(avatar.scarfColor, -36);

  let bodyAndHead = '';
  let hatMarkup = '';
  let scarfMarkup = `
    <g>
      <rect x="40" y="77" width="40" height="12" rx="6" fill="url(#${uid}-scarf)" stroke="#1b263b" stroke-width="2" />
      <path d="M68 83 L79 102 Q80 105 76 106 L65 103 L63 85 Z" fill="url(#${uid}-scarf)" stroke="#1b263b" stroke-width="2" stroke-linejoin="round" />
      <line x1="46" y1="83" x2="74" y2="83" stroke="#ffffff" stroke-opacity="0.35" stroke-width="2" stroke-linecap="round" />
    </g>
  `;

  switch (avatar.character) {
    case 'elf': {
      bodyAndHead = `
        <!-- Corps lutin -->
        <path d="M38 86 Q60 78 82 86 L86 108 Q60 114 34 108 Z" fill="url(#${uid}-elfSuit)" stroke="#1b263b" stroke-width="2.2" />
        <rect x="56" y="88" width="8" height="20" rx="3" fill="#ffd166" />
        <!-- Oreilles pointues -->
        <path d="M36 53 L22 45 L35 62 Z" fill="#ffd6ba" stroke="#1b263b" stroke-width="2" stroke-linejoin="round" />
        <path d="M84 53 L98 45 L85 62 Z" fill="#ffd6ba" stroke="#1b263b" stroke-width="2" stroke-linejoin="round" />
        <!-- Tête -->
        <circle cx="60" cy="56" r="24" fill="url(#${uid}-skin)" stroke="#1b263b" stroke-width="2.3" />
        <ellipse cx="45" cy="61" rx="4.5" ry="2.8" fill="#ff758f" opacity="0.55" />
        <ellipse cx="75" cy="61" rx="4.5" ry="2.8" fill="#ff758f" opacity="0.55" />
        <circle cx="51" cy="54" r="3.4" fill="#1b263b" />
        <circle cx="69" cy="54" r="3.4" fill="#1b263b" />
        <circle cx="52.2" cy="52.7" r="1.2" fill="#ffffff" />
        <circle cx="70.2" cy="52.7" r="1.2" fill="#ffffff" />
        <path d="M52 65 Q60 72 68 65" fill="none" stroke="#1b263b" stroke-width="2.4" stroke-linecap="round" />
      `;
      hatMarkup = `
        <path d="M35 42 Q60 8 92 26 Q77 35 84 44 Z" fill="url(#${uid}-hat)" stroke="#1b263b" stroke-width="2.2" stroke-linejoin="round" />
        <ellipse cx="60" cy="43" rx="26" ry="6" fill="#ffffff" stroke="#1b263b" stroke-width="2" />
        <circle cx="92" cy="26" r="6" fill="#ffd166" stroke="#1b263b" stroke-width="2" />
      `;
      break;
    }

    case 'santa': {
      bodyAndHead = `
        <!-- Corps Père Noël -->
        <path d="M34 86 Q60 78 86 86 L90 109 Q60 115 30 109 Z" fill="#d90429" stroke="#1b263b" stroke-width="2.3" />
        <rect x="33" y="96" width="54" height="7" fill="#1b263b" />
        <rect x="54" y="95" width="12" height="9" rx="2" fill="#ffd166" stroke="#1b263b" stroke-width="1.5" />
        <!-- Tête -->
        <circle cx="60" cy="55" r="23" fill="url(#${uid}-skin)" stroke="#1b263b" stroke-width="2.3" />
        <!-- Barbe moelleuse -->
        <path d="M36 58 Q34 84 60 86 Q86 84 84 58 Q74 66 60 64 Q46 66 36 58 Z" fill="#ffffff" stroke="#1b263b" stroke-width="2.1" />
        <!-- Moustache & Nez -->
        <ellipse cx="52" cy="61" rx="8" ry="4" fill="#ffffff" stroke="#1b263b" stroke-width="1.6" />
        <ellipse cx="68" cy="61" rx="8" ry="4" fill="#ffffff" stroke="#1b263b" stroke-width="1.6" />
        <circle cx="60" cy="57" r="4.3" fill="#ff5964" stroke="#1b263b" stroke-width="1.6" />
        <circle cx="50" cy="49" r="3.1" fill="#1b263b" />
        <circle cx="70" cy="49" r="3.1" fill="#1b263b" />
        <circle cx="51" cy="48" r="1.1" fill="#ffffff" />
        <circle cx="71" cy="48" r="1.1" fill="#ffffff" />
      `;
      hatMarkup = `
        <path d="M35 41 Q58 6 88 28 Q78 36 84 42 Z" fill="url(#${uid}-hat)" stroke="#1b263b" stroke-width="2.2" stroke-linejoin="round" />
        <ellipse cx="60" cy="41" rx="26" ry="6.5" fill="#ffffff" stroke="#1b263b" stroke-width="2" />
        <circle cx="89" cy="28" r="6.5" fill="#ffffff" stroke="#1b263b" stroke-width="2" />
      `;
      break;
    }

    case 'reindeer': {
      bodyAndHead = `
        <!-- Bois -->
        <path d="M43 37 L33 17 M37 25 L26 24 M40 29 L46 21" stroke="#6f4518" stroke-width="4.2" stroke-linecap="round" />
        <path d="M77 37 L87 17 M83 25 L94 24 M80 29 L74 21" stroke="#6f4518" stroke-width="4.2" stroke-linecap="round" />
        <!-- Oreilles -->
        <ellipse cx="34" cy="48" rx="8" ry="4.5" transform="rotate(-22 34 48)" fill="#a47148" stroke="#1b263b" stroke-width="2" />
        <ellipse cx="86" cy="48" rx="8" ry="4.5" transform="rotate(22 86 48)" fill="#a47148" stroke="#1b263b" stroke-width="2" />
        <!-- Corps -->
        <path d="M38 86 Q60 78 82 86 L86 108 Q60 114 34 108 Z" fill="#8b5e34" stroke="#1b263b" stroke-width="2.2" />
        <ellipse cx="60" cy="99" rx="13" ry="11" fill="#e6ccb2" />
        <!-- Tête -->
        <ellipse cx="60" cy="57" rx="24" ry="22" fill="url(#${uid}-reindeer)" stroke="#1b263b" stroke-width="2.3" />
        <ellipse cx="60" cy="65" rx="14" ry="10" fill="#e6ccb2" />
        <circle cx="50" cy="51" r="3.4" fill="#1b263b" />
        <circle cx="70" cy="51" r="3.4" fill="#1b263b" />
        <circle cx="51.2" cy="49.8" r="1.2" fill="#ffffff" />
        <circle cx="71.2" cy="49.8" r="1.2" fill="#ffffff" />
        <!-- Nez rouge lumineux -->
        <circle cx="60" cy="61" r="6" fill="url(#${uid}-redNose)" stroke="#1b263b" stroke-width="1.8" />
        <circle cx="58" cy="59" r="1.7" fill="#ffffff" opacity="0.85" />
        <path d="M53 70 Q60 75 67 70" fill="none" stroke="#1b263b" stroke-width="2.1" stroke-linecap="round" />
      `;
      hatMarkup = `
        <path d="M41 40 Q60 15 79 40 Z" fill="url(#${uid}-hat)" stroke="#1b263b" stroke-width="2.2" />
        <ellipse cx="60" cy="40" rx="21" ry="5" fill="#ffffff" stroke="#1b263b" stroke-width="1.8" />
        <circle cx="60" cy="18" r="5.5" fill="#ffffff" stroke="#1b263b" stroke-width="1.8" />
      `;
      break;
    }

    case 'gingerbread': {
      bodyAndHead = `
        <!-- Corps biscuit -->
        <path d="M36 86 Q60 78 84 86 L88 108 Q60 114 32 108 Z" fill="url(#${uid}-ginger)" stroke="#582f0e" stroke-width="2.3" />
        <path d="M39 92 Q45 96 51 92 Q57 96 63 92 Q69 96 75 92 Q80 95 83 92" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" />
        <circle cx="60" cy="99" r="3.5" fill="#ef233c" />
        <circle cx="60" cy="107" r="3.5" fill="#2ec4b6" />
        <!-- Tête biscuit -->
        <circle cx="60" cy="56" r="24" fill="url(#${uid}-ginger)" stroke="#582f0e" stroke-width="2.3" />
        <path d="M46 44 Q50 40 54 44" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" />
        <path d="M66 44 Q70 40 74 44" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" />
        <circle cx="50" cy="54" r="3.6" fill="#1b263b" />
        <circle cx="70" cy="54" r="3.6" fill="#1b263b" />
        <circle cx="51.2" cy="52.7" r="1.3" fill="#ffffff" />
        <circle cx="71.2" cy="52.7" r="1.3" fill="#ffffff" />
        <ellipse cx="44" cy="61" rx="4.2" ry="2.6" fill="#ff758f" opacity="0.65" />
        <ellipse cx="76" cy="61" rx="4.2" ry="2.6" fill="#ff758f" opacity="0.65" />
        <path d="M50 65 Q60 74 70 65" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" />
      `;
      hatMarkup = `
        <path d="M37 40 Q60 12 83 40 Z" fill="url(#${uid}-hat)" stroke="#1b263b" stroke-width="2.2" />
        <rect x="35" y="37" width="50" height="7" rx="3.5" fill="#ffffff" stroke="#1b263b" stroke-width="1.8" />
        <circle cx="60" cy="16" r="5.5" fill="#ffffff" stroke="#1b263b" stroke-width="1.8" />
      `;
      break;
    }

    case 'snowman': {
      bodyAndHead = `
        <!-- Corps neige -->
        <ellipse cx="60" cy="97" rx="28" ry="18" fill="url(#${uid}-snow)" stroke="#4a5759" stroke-width="2.2" />
        <circle cx="60" cy="95" r="2.8" fill="#1b263b" />
        <circle cx="60" cy="104" r="2.8" fill="#1b263b" />
        <!-- Tête neige -->
        <circle cx="60" cy="57" r="23" fill="url(#${uid}-snow)" stroke="#4a5759" stroke-width="2.2" />
        <circle cx="51" cy="51" r="3.1" fill="#1b263b" />
        <circle cx="69" cy="51" r="3.1" fill="#1b263b" />
        <circle cx="52" cy="50" r="1.1" fill="#ffffff" />
        <circle cx="70" cy="50" r="1.1" fill="#ffffff" />
        <!-- Nez carotte -->
        <path d="M59 56 L77 60 L59 63 Z" fill="#fb8500" stroke="#1b263b" stroke-width="1.6" stroke-linejoin="round" />
        <circle cx="51" cy="67" r="1.6" fill="#1b263b" />
        <circle cx="56" cy="70" r="1.6" fill="#1b263b" />
        <circle cx="62" cy="70" r="1.6" fill="#1b263b" />
        <circle cx="67" cy="67" r="1.6" fill="#1b263b" />
      `;
      hatMarkup = `
        <!-- Haut-de-forme coloré -->
        <rect x="42" y="16" width="36" height="22" rx="4" fill="url(#${uid}-hat)" stroke="#1b263b" stroke-width="2.1" />
        <rect x="42" y="31" width="36" height="6" fill="#ffd166" />
        <rect x="33" y="36" width="54" height="6.5" rx="3.2" fill="url(#${uid}-hat)" stroke="#1b263b" stroke-width="2.1" />
      `;
      break;
    }

    case 'penguin': {
      bodyAndHead = `
        <!-- Corps pingouin -->
        <path d="M34 86 Q60 76 86 86 L90 109 Q60 115 30 109 Z" fill="#1d2d44" stroke="#0d1321" stroke-width="2.2" />
        <ellipse cx="60" cy="99" rx="18" ry="13" fill="#ffffff" />
        <!-- Tête pingouin -->
        <circle cx="60" cy="56" r="24" fill="#1d2d44" stroke="#0d1321" stroke-width="2.2" />
        <!-- Masque blanc -->
        <path d="M40 58 Q41 44 52 46 Q60 49 60 54 Q60 49 68 46 Q79 44 80 58 Q78 74 60 75 Q42 74 40 58 Z" fill="#ffffff" />
        <circle cx="50" cy="54" r="3.2" fill="#0d1321" />
        <circle cx="70" cy="54" r="3.2" fill="#0d1321" />
        <circle cx="51.1" cy="52.8" r="1.2" fill="#ffffff" />
        <circle cx="71.1" cy="52.8" r="1.2" fill="#ffffff" />
        <ellipse cx="43" cy="62" rx="4" ry="2.4" fill="#ff758f" opacity="0.6" />
        <ellipse cx="77" cy="62" rx="4" ry="2.4" fill="#ff758f" opacity="0.6" />
        <!-- Bec -->
        <path d="M53 60 L67 60 L60 69 Z" fill="#ffb703" stroke="#1b263b" stroke-width="1.7" stroke-linejoin="round" />
      `;
      hatMarkup = `
        <path d="M36 41 Q60 14 84 41 Z" fill="url(#${uid}-hat)" stroke="#1b263b" stroke-width="2.2" />
        <rect x="35" y="37" width="50" height="7" rx="3.5" fill="#ffffff" stroke="#1b263b" stroke-width="1.8" />
        <circle cx="60" cy="18" r="6" fill="#ffffff" stroke="#1b263b" stroke-width="1.8" />
      `;
      break;
    }
  }

  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}" role="img" aria-label="Avatar ${avatar.character}">
      <defs>
        <radialGradient id="${uid}-skin" cx="40%" cy="35%" r="65%">
          <stop offset="0%" stop-color="#ffe5d9" />
          <stop offset="100%" stop-color="#f4bfa3" />
        </radialGradient>
        <radialGradient id="${uid}-snow" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stop-color="#ffffff" />
          <stop offset="100%" stop-color="#cfe8ff" />
        </radialGradient>
        <radialGradient id="${uid}-reindeer" cx="40%" cy="35%" r="70%">
          <stop offset="0%" stop-color="#c68b59" />
          <stop offset="100%" stop-color="#8b5e34" />
        </radialGradient>
        <radialGradient id="${uid}-ginger" cx="40%" cy="35%" r="70%">
          <stop offset="0%" stop-color="#d48c46" />
          <stop offset="100%" stop-color="#9c5620" />
        </radialGradient>
        <radialGradient id="${uid}-redNose" cx="35%" cy="35%" r="65%">
          <stop offset="0%" stop-color="#ff758f" />
          <stop offset="100%" stop-color="#d90429" />
        </radialGradient>
        <linearGradient id="${uid}-elfSuit" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#38b000" />
          <stop offset="100%" stop-color="#007200" />
        </linearGradient>
        <linearGradient id="${uid}-hat" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${hatLight}" />
          <stop offset="55%" stop-color="${avatar.hatColor}" />
          <stop offset="100%" stop-color="${hatDark}" />
        </linearGradient>
        <linearGradient id="${uid}-scarf" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${scarfLight}" />
          <stop offset="55%" stop-color="${avatar.scarfColor}" />
          <stop offset="100%" stop-color="${scarfDark}" />
        </linearGradient>
      </defs>
      <!-- Socle glacé -->
      <ellipse cx="60" cy="110" rx="34" ry="7" fill="#90e0ef" opacity="0.45" />
      <ellipse cx="60" cy="109" rx="28" ry="4.5" fill="#001d3d" opacity="0.22" />
      ${bodyAndHead}
      ${scarfMarkup}
      ${hatMarkup}
    </svg>
  `;
}
