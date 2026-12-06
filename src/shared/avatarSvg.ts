import { normalizeAvatarConfig, type AvatarConfig, type ExpressionId } from './types';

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

function renderEyesAndMouth(expression: ExpressionId, eyeY = 54, mouthY = 66, lightStroke = '#1b263b'): string {
  let eyes = '';
  let mouth = '';

  switch (expression) {
    case 'cool':
      eyes = `
        <path d="M45 ${eyeY - 5} L56 ${eyeY - 3}" stroke="#1b263b" stroke-width="2.5" stroke-linecap="round" />
        <path d="M64 ${eyeY - 3} L75 ${eyeY - 5}" stroke="#1b263b" stroke-width="2.5" stroke-linecap="round" />
        <circle cx="51" cy="${eyeY}" r="3.2" fill="#1b263b" />
        <circle cx="69" cy="${eyeY}" r="3.2" fill="#1b263b" />
        <circle cx="52.2" cy="${eyeY - 1.2}" r="1.1" fill="#ffffff" />
        <circle cx="70.2" cy="${eyeY - 1.2}" r="1.1" fill="#ffffff" />
      `;
      mouth = `<path d="M53 ${mouthY} Q62 ${mouthY + 6} 70 ${mouthY - 2}" fill="none" stroke="${lightStroke}" stroke-width="2.5" stroke-linecap="round" />`;
      break;

    case 'surprised':
      eyes = `
        <circle cx="50" cy="${eyeY}" r="4.1" fill="#1b263b" />
        <circle cx="70" cy="${eyeY}" r="4.1" fill="#1b263b" />
        <circle cx="51.4" cy="${eyeY - 1.4}" r="1.5" fill="#ffffff" />
        <circle cx="71.4" cy="${eyeY - 1.4}" r="1.5" fill="#ffffff" />
      `;
      mouth = `<ellipse cx="60" cy="${mouthY + 1}" rx="4.5" ry="5.5" fill="#d90429" stroke="${lightStroke}" stroke-width="2" />`;
      break;

    case 'determined':
      eyes = `
        <path d="M44 ${eyeY - 7} L56 ${eyeY - 2}" stroke="#1b263b" stroke-width="2.8" stroke-linecap="round" />
        <path d="M76 ${eyeY - 7} L64 ${eyeY - 2}" stroke="#1b263b" stroke-width="2.8" stroke-linecap="round" />
        <circle cx="51" cy="${eyeY + 1}" r="3.4" fill="#1b263b" />
        <circle cx="69" cy="${eyeY + 1}" r="3.4" fill="#1b263b" />
        <circle cx="52" cy="${eyeY - 0.3}" r="1.2" fill="#ffffff" />
        <circle cx="70" cy="${eyeY - 0.3}" r="1.2" fill="#ffffff" />
      `;
      mouth = `<path d="M53 ${mouthY + 2} Q60 ${mouthY - 2} 67 ${mouthY + 2}" fill="none" stroke="${lightStroke}" stroke-width="2.5" stroke-linecap="round" />`;
      break;

    case 'wink':
      eyes = `
        <circle cx="50" cy="${eyeY}" r="3.5" fill="#1b263b" />
        <circle cx="51.2" cy="${eyeY - 1.2}" r="1.2" fill="#ffffff" />
        <path d="M64 ${eyeY} Q69.5 ${eyeY - 5} 75 ${eyeY}" fill="none" stroke="#1b263b" stroke-width="2.8" stroke-linecap="round" />
      `;
      mouth = `<path d="M51 ${mouthY - 1} Q60 ${mouthY + 7} 69 ${mouthY - 1}" fill="none" stroke="${lightStroke}" stroke-width="2.5" stroke-linecap="round" />`;
      break;

    case 'happy':
    default:
      eyes = `
        <circle cx="50" cy="${eyeY}" r="3.5" fill="#1b263b" />
        <circle cx="70" cy="${eyeY}" r="3.5" fill="#1b263b" />
        <circle cx="51.2" cy="${eyeY - 1.3}" r="1.3" fill="#ffffff" />
        <circle cx="71.2" cy="${eyeY - 1.3}" r="1.3" fill="#ffffff" />
      `;
      mouth = `<path d="M51 ${mouthY - 1} Q60 ${mouthY + 7} 69 ${mouthY - 1}" fill="none" stroke="${lightStroke}" stroke-width="2.5" stroke-linecap="round" />`;
      break;
  }

  return `${eyes}${mouth}`;
}

function renderHat(avatar: AvatarConfig, uid: string): string {
  switch (avatar.hatStyle) {
    case 'none':
      return '';
    case 'tophat':
      return `
        <rect x="42" y="14" width="36" height="23" rx="4" fill="url(#${uid}-hat)" stroke="#1b263b" stroke-width="2.1" />
        <rect x="42" y="30" width="36" height="6" fill="#ffd166" />
        <rect x="33" y="35" width="54" height="6.5" rx="3.2" fill="url(#${uid}-hat)" stroke="#1b263b" stroke-width="2.1" />
      `;
    case 'crown':
      return `
        <path d="M39 40 L43 18 L53 29 L60 14 L67 29 L77 18 L81 40 Z" fill="url(#${uid}-gold)" stroke="#7f4f24" stroke-width="2" stroke-linejoin="round" />
        <circle cx="60" cy="31" r="3" fill="#ef233c" />
        <circle cx="48" cy="32" r="2.4" fill="#3a86ff" />
        <circle cx="72" cy="32" r="2.4" fill="#06d6a0" />
      `;
    case 'antlers':
      return `
        <path d="M44 37 L34 15 M38 24 L27 22 M41 28 L47 19" stroke="#6f4518" stroke-width="4.2" stroke-linecap="round" />
        <path d="M76 37 L86 15 M82 24 L93 22 M79 28 L73 19" stroke="#6f4518" stroke-width="4.2" stroke-linecap="round" />
        <path d="M39 39 Q60 31 81 39" fill="none" stroke="url(#${uid}-hat)" stroke-width="5" stroke-linecap="round" />
        <circle cx="45" cy="35" r="3.5" fill="#ffd166" stroke="#1b263b" stroke-width="1.3" />
        <circle cx="75" cy="35" r="3.5" fill="#ffd166" stroke="#1b263b" stroke-width="1.3" />
      `;
    case 'beanie':
      return `
        <path d="M37 41 Q60 13 83 41 Z" fill="url(#${uid}-hat)" stroke="#1b263b" stroke-width="2.2" />
        <rect x="35" y="36" width="50" height="8" rx="4" fill="#ffffff" stroke="#1b263b" stroke-width="1.8" />
        <circle cx="60" cy="17" r="6.5" fill="#ffffff" stroke="#1b263b" stroke-width="1.8" />
      `;
    case 'classic':
    default:
      return `
        <path d="M35 42 Q59 7 91 26 Q77 35 84 43 Z" fill="url(#${uid}-hat)" stroke="#1b263b" stroke-width="2.2" stroke-linejoin="round" />
        <ellipse cx="60" cy="42" rx="26" ry="6" fill="#ffffff" stroke="#1b263b" stroke-width="2" />
        <circle cx="91" cy="26" r="6" fill="${avatar.character === 'elf' ? '#ffd166' : '#ffffff'}" stroke="#1b263b" stroke-width="2" />
      `;
  }
}

function renderAccessory(avatar: AvatarConfig): string {
  switch (avatar.accessory) {
    case 'shades':
      return `
        <rect x="39" y="47" width="19" height="12" rx="4" fill="#0f172a" stroke="#38bdf8" stroke-width="2" />
        <rect x="62" y="47" width="19" height="12" rx="4" fill="#0f172a" stroke="#38bdf8" stroke-width="2" />
        <line x1="58" y1="52" x2="62" y2="52" stroke="#38bdf8" stroke-width="2.2" />
        <line x1="42" y1="50" x2="49" y2="56" stroke="#7dd3fc" stroke-width="1.6" stroke-linecap="round" />
        <line x1="65" y1="50" x2="72" y2="56" stroke="#7dd3fc" stroke-width="1.6" stroke-linecap="round" />
      `;
    case 'glasses':
      return `
        <circle cx="50" cy="54" r="8.5" fill="rgba(224,242,254,0.22)" stroke="#ffd166" stroke-width="2.2" />
        <circle cx="70" cy="54" r="8.5" fill="rgba(224,242,254,0.22)" stroke="#ffd166" stroke-width="2.2" />
        <line x1="58.5" y1="54" x2="61.5" y2="54" stroke="#ffd166" stroke-width="2.2" />
      `;
    case 'mustache':
      return `
        <path d="M60 61 Q51 56 43 63 Q48 68 60 64 Q72 68 77 63 Q69 56 60 61 Z" fill="#3f2a1d" stroke="#1b263b" stroke-width="1.5" />
      `;
    case 'bowtie':
      return `
        <path d="M51 82 L60 86 L51 90 Z M69 82 L60 86 L69 90 Z" fill="#ef233c" stroke="#1b263b" stroke-width="1.5" stroke-linejoin="round" />
        <circle cx="60" cy="86" r="2.6" fill="#ffd166" stroke="#1b263b" stroke-width="1.2" />
      `;
    case 'halo':
      return `
        <ellipse cx="60" cy="10" rx="20" ry="5" fill="none" stroke="#ffd166" stroke-width="3.6" />
        <ellipse cx="60" cy="10" rx="20" ry="5" fill="none" stroke="#ffffff" stroke-width="1.2" opacity="0.7" />
      `;
    case 'none':
    default:
      return '';
  }
}

function renderTrailAura(avatar: AvatarConfig): string {
  switch (avatar.trailEffect) {
    case 'snow':
      return `
        <ellipse cx="60" cy="110" rx="38" ry="8.5" fill="#72efdd" opacity="0.38" />
        <circle cx="24" cy="96" r="3" fill="#bde0fe" />
        <circle cx="96" cy="93" r="3.4" fill="#ffffff" />
        <circle cx="30" cy="76" r="2.2" fill="#90e0ef" />
      `;
    case 'gold':
      return `
        <ellipse cx="60" cy="110" rx="39" ry="8.5" fill="#ffd166" opacity="0.45" />
        <text x="20" y="96" font-size="11">⭐</text>
        <text x="90" y="92" font-size="11">✨</text>
      `;
    case 'rainbow':
      return `
        <ellipse cx="60" cy="110" rx="40" ry="9" fill="none" stroke="#ff595e" stroke-width="3" opacity="0.8" />
        <ellipse cx="60" cy="110" rx="35" ry="7.2" fill="none" stroke="#ffca3a" stroke-width="2.5" opacity="0.85" />
        <ellipse cx="60" cy="110" rx="30" ry="5.5" fill="none" stroke="#38bdf8" stroke-width="2.5" opacity="0.9" />
      `;
    case 'fire':
      return `
        <ellipse cx="60" cy="110" rx="38" ry="8.5" fill="#fb5607" opacity="0.48" />
        <path d="M24 104 Q20 92 27 86 Q29 95 33 90 Q35 100 28 106 Z" fill="#ffbe0b" />
        <path d="M94 104 Q99 92 92 86 Q89 95 86 90 Q84 100 90 106 Z" fill="#ff5400" />
      `;
    case 'none':
    default:
      return `<ellipse cx="60" cy="110" rx="34" ry="7" fill="#90e0ef" opacity="0.45" />`;
  }
}

export function renderCartoonAvatarSvg(rawAvatar: Partial<AvatarConfig>, size = 140): string {
  const avatar = normalizeAvatarConfig(rawAvatar);
  svgCounter += 1;
  const uid = `av${svgCounter}`;
  const hatLight = adjustHex(avatar.hatColor, 36);
  const hatDark = adjustHex(avatar.hatColor, -40);
  const scarfLight = adjustHex(avatar.scarfColor, 32);
  const scarfDark = adjustHex(avatar.scarfColor, -36);
  const outfitLight = adjustHex(avatar.outfitColor, 28);
  const outfitDark = adjustHex(avatar.outfitColor, -36);

  const faceSvg = renderEyesAndMouth(
    avatar.expression,
    54,
    66,
    avatar.character === 'gingerbread' ? '#ffffff' : '#1b263b'
  );

  let bodyAndHead = '';
  switch (avatar.character) {
    case 'elf':
      bodyAndHead = `
        <path d="M38 86 Q60 78 82 86 L86 108 Q60 114 34 108 Z" fill="url(#${uid}-outfit)" stroke="#1b263b" stroke-width="2.2" />
        <rect x="56" y="88" width="8" height="20" rx="3" fill="#ffd166" />
        <path d="M36 53 L22 45 L35 62 Z" fill="#ffd6ba" stroke="#1b263b" stroke-width="2" stroke-linejoin="round" />
        <path d="M84 53 L98 45 L85 62 Z" fill="#ffd6ba" stroke="#1b263b" stroke-width="2" stroke-linejoin="round" />
        <circle cx="60" cy="56" r="24" fill="url(#${uid}-skin)" stroke="#1b263b" stroke-width="2.3" />
        <ellipse cx="45" cy="61" rx="4.5" ry="2.8" fill="#ff758f" opacity="0.55" />
        <ellipse cx="75" cy="61" rx="4.5" ry="2.8" fill="#ff758f" opacity="0.55" />
        ${faceSvg}
      `;
      break;

    case 'santa':
      bodyAndHead = `
        <path d="M34 86 Q60 78 86 86 L90 109 Q60 115 30 109 Z" fill="url(#${uid}-outfit)" stroke="#1b263b" stroke-width="2.3" />
        <rect x="33" y="96" width="54" height="7" fill="#1b263b" />
        <rect x="54" y="95" width="12" height="9" rx="2" fill="#ffd166" stroke="#1b263b" stroke-width="1.5" />
        <circle cx="60" cy="55" r="23" fill="url(#${uid}-skin)" stroke="#1b263b" stroke-width="2.3" />
        <path d="M36 58 Q34 84 60 86 Q86 84 84 58 Q74 66 60 64 Q46 66 36 58 Z" fill="#ffffff" stroke="#1b263b" stroke-width="2.1" />
        <circle cx="60" cy="57" r="4.3" fill="#ff5964" stroke="#1b263b" stroke-width="1.6" />
        ${renderEyesAndMouth(avatar.expression, 49, 64)}
      `;
      break;

    case 'reindeer':
      bodyAndHead = `
        <path d="M43 37 L33 17 M37 25 L26 24 M40 29 L46 21" stroke="#6f4518" stroke-width="4.2" stroke-linecap="round" />
        <path d="M77 37 L87 17 M83 25 L94 24 M80 29 L74 21" stroke="#6f4518" stroke-width="4.2" stroke-linecap="round" />
        <ellipse cx="34" cy="48" rx="8" ry="4.5" transform="rotate(-22 34 48)" fill="#a47148" stroke="#1b263b" stroke-width="2" />
        <ellipse cx="86" cy="48" rx="8" ry="4.5" transform="rotate(22 86 48)" fill="#a47148" stroke="#1b263b" stroke-width="2" />
        <path d="M38 86 Q60 78 82 86 L86 108 Q60 114 34 108 Z" fill="url(#${uid}-outfit)" stroke="#1b263b" stroke-width="2.2" />
        <ellipse cx="60" cy="99" rx="13" ry="11" fill="#e6ccb2" />
        <ellipse cx="60" cy="57" rx="24" ry="22" fill="url(#${uid}-reindeer)" stroke="#1b263b" stroke-width="2.3" />
        <ellipse cx="60" cy="65" rx="14" ry="10" fill="#e6ccb2" />
        ${renderEyesAndMouth(avatar.expression, 51, 69)}
        <circle cx="60" cy="61" r="6" fill="url(#${uid}-redNose)" stroke="#1b263b" stroke-width="1.8" />
        <circle cx="58" cy="59" r="1.7" fill="#ffffff" opacity="0.85" />
      `;
      break;

    case 'gingerbread':
      bodyAndHead = `
        <path d="M36 86 Q60 78 84 86 L88 108 Q60 114 32 108 Z" fill="url(#${uid}-outfit)" stroke="#582f0e" stroke-width="2.3" />
        <path d="M39 92 Q45 96 51 92 Q57 96 63 92 Q69 96 75 92 Q80 95 83 92" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" />
        <circle cx="60" cy="99" r="3.5" fill="#ef233c" />
        <circle cx="60" cy="107" r="3.5" fill="#2ec4b6" />
        <circle cx="60" cy="56" r="24" fill="url(#${uid}-ginger)" stroke="#582f0e" stroke-width="2.3" />
        <ellipse cx="44" cy="61" rx="4.2" ry="2.6" fill="#ff758f" opacity="0.65" />
        <ellipse cx="76" cy="61" rx="4.2" ry="2.6" fill="#ff758f" opacity="0.65" />
        ${faceSvg}
      `;
      break;

    case 'snowman':
      bodyAndHead = `
        <ellipse cx="60" cy="97" rx="28" ry="18" fill="url(#${uid}-outfit)" stroke="#4a5759" stroke-width="2.2" />
        <circle cx="60" cy="95" r="2.8" fill="#1b263b" />
        <circle cx="60" cy="104" r="2.8" fill="#1b263b" />
        <circle cx="60" cy="57" r="23" fill="url(#${uid}-snow)" stroke="#4a5759" stroke-width="2.2" />
        ${renderEyesAndMouth(avatar.expression, 51, 67)}
        <path d="M59 56 L77 60 L59 63 Z" fill="#fb8500" stroke="#1b263b" stroke-width="1.6" stroke-linejoin="round" />
      `;
      break;

    case 'penguin':
      bodyAndHead = `
        <path d="M34 86 Q60 76 86 86 L90 109 Q60 115 30 109 Z" fill="url(#${uid}-outfit)" stroke="#0d1321" stroke-width="2.2" />
        <ellipse cx="60" cy="99" rx="18" ry="13" fill="#ffffff" />
        <circle cx="60" cy="56" r="24" fill="#1d2d44" stroke="#0d1321" stroke-width="2.2" />
        <path d="M40 58 Q41 44 52 46 Q60 49 60 54 Q60 49 68 46 Q79 44 80 58 Q78 74 60 75 Q42 74 40 58 Z" fill="#ffffff" />
        <ellipse cx="43" cy="62" rx="4" ry="2.4" fill="#ff758f" opacity="0.6" />
        <ellipse cx="77" cy="62" rx="4" ry="2.4" fill="#ff758f" opacity="0.6" />
        ${renderEyesAndMouth(avatar.expression, 53, 68)}
        <path d="M53 60 L67 60 L60 67 Z" fill="#ffb703" stroke="#1b263b" stroke-width="1.7" stroke-linejoin="round" />
      `;
      break;
  }

  const scarfMarkup = `
    <g>
      <rect x="40" y="77" width="40" height="12" rx="6" fill="url(#${uid}-scarf)" stroke="#1b263b" stroke-width="2" />
      <path d="M68 83 L79 102 Q80 105 76 106 L65 103 L63 85 Z" fill="url(#${uid}-scarf)" stroke="#1b263b" stroke-width="2" stroke-linejoin="round" />
      <line x1="46" y1="83" x2="74" y2="83" stroke="#ffffff" stroke-opacity="0.35" stroke-width="2" stroke-linecap="round" />
    </g>
  `;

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
        <linearGradient id="${uid}-gold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fff099" />
          <stop offset="50%" stop-color="#ffd166" />
          <stop offset="100%" stop-color="#d97706" />
        </linearGradient>
        <linearGradient id="${uid}-outfit" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="${outfitLight}" />
          <stop offset="55%" stop-color="${avatar.outfitColor}" />
          <stop offset="100%" stop-color="${outfitDark}" />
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
      ${renderTrailAura(avatar)}
      <ellipse cx="60" cy="109" rx="28" ry="4.5" fill="#001d3d" opacity="0.22" />
      ${bodyAndHead}
      ${scarfMarkup}
      ${renderHat(avatar, uid)}
      ${renderAccessory(avatar)}
    </svg>
  `;
}
