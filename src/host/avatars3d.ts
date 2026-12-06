import * as THREE from 'three';
import {
  INITIAL_LIVES,
  normalizeAvatarConfig,
  type AccessoryId,
  type AvatarConfig,
  type CharacterId,
  type ExpressionId,
  type HatStyle,
  type TrailEffectId,
} from '../shared/types';
import { cloneAvatarModel, type HostModelLibrary } from './models';

export interface AvatarVisualState {
  id: string;
  name: string;
  avatar: AvatarConfig;
  lives: number;
  maxLives?: number;
  ready: boolean;
  isBot: boolean;
  angle: number;
  jumpHeight: number;
  duckAmount: number;
  invincibleRemainingMs: number;
  eliminated: boolean;
  spectatorAngle: number;
  eliminationProgress: number; // 0 = piste, 1 = zone spectateur
}

interface AvatarRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  groundShadow: THREE.Mesh;
  auraRing: THREE.Mesh | null;
  auraEffect: TrailEffectId;
  leftArm: THREE.Object3D | null;
  rightArm: THREE.Object3D | null;
  isGlbRig: boolean;
  labelSprite: THREE.Sprite;
  labelCanvas: HTMLCanvasElement;
  labelTexture: THREE.CanvasTexture;
  lastName: string;
  lastLives: number;
  lastMaxLives: number;
  lastReady: boolean;
  lastEliminated: boolean;
  signature: string;
}

const SKIN_MAT = new THREE.MeshStandardMaterial({ color: 0xffd6ba, roughness: 0.55 });
const WHITE_MAT = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });
const DARK_MAT = new THREE.MeshStandardMaterial({ color: 0x1b263b, roughness: 0.5 });
const GOLD_MAT = new THREE.MeshStandardMaterial({
  color: 0xffd166,
  roughness: 0.22,
  metalness: 0.78,
});

function buildProceduralCharacterBody(
  character: CharacterId,
  avatar: AvatarConfig
): { bodyPivot: THREE.Group; leftArm: THREE.Mesh; rightArm: THREE.Mesh } {
  const pivot = new THREE.Group();
  const hatMat = new THREE.MeshStandardMaterial({ color: avatar.hatColor, roughness: 0.45 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: avatar.scarfColor, roughness: 0.5 });
  const torsoMat = new THREE.MeshStandardMaterial({ color: avatar.outfitColor, roughness: 0.52 });

  let headMat: THREE.Material = SKIN_MAT;
  if (character === 'reindeer') {
    headMat = new THREE.MeshStandardMaterial({ color: 0xa47148, roughness: 0.6 });
  } else if (character === 'gingerbread') {
    headMat = new THREE.MeshStandardMaterial({ color: 0xb5652d, roughness: 0.65 });
  } else if (character === 'snowman') {
    headMat = new THREE.MeshStandardMaterial({ color: 0xf4f9ff, roughness: 0.5 });
  } else if (character === 'penguin') {
    headMat = new THREE.MeshStandardMaterial({ color: 0x1d2d44, roughness: 0.45 });
  }

  const skateGeo = new THREE.BoxGeometry(0.16, 0.1, 0.3);
  const leftSkate = new THREE.Mesh(skateGeo, DARK_MAT);
  leftSkate.position.set(-0.16, 0.05, 0.04);
  const rightSkate = new THREE.Mesh(skateGeo, DARK_MAT);
  rightSkate.position.set(0.16, 0.05, 0.04);
  pivot.add(leftSkate, rightSkate);

  const torsoGeo =
    character === 'snowman'
      ? new THREE.SphereGeometry(0.38, 16, 14)
      : new THREE.CylinderGeometry(0.28, 0.36, 0.72, 16);
  const torso = new THREE.Mesh(torsoGeo, torsoMat);
  torso.position.y = character === 'snowman' ? 0.46 : 0.48;
  torso.castShadow = true;
  pivot.add(torso);

  const armGeo = new THREE.CapsuleGeometry(0.08, 0.32, 6, 8);
  const leftArm = new THREE.Mesh(armGeo, torsoMat);
  leftArm.position.set(-0.38, 0.62, 0);
  leftArm.rotation.z = 0.45;
  const rightArm = new THREE.Mesh(armGeo, torsoMat);
  rightArm.position.set(0.38, 0.62, 0);
  rightArm.rotation.z = -0.45;
  pivot.add(leftArm, rightArm);

  const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.075, 10, 18), scarfMat);
  scarfRing.rotation.x = Math.PI / 2;
  scarfRing.position.y = 0.84;
  pivot.add(scarfRing);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 16), headMat);
  head.position.y = 1.15;
  head.castShadow = true;
  pivot.add(head);

  if (avatar.hatStyle === 'classic') {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.065, 10, 18), WHITE_MAT);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 1.38;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.48, 16), hatMat);
    cone.position.set(0, 1.61, -0.02);
    cone.rotation.x = -0.14;
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), WHITE_MAT);
    pom.position.set(0, 1.84, -0.06);
    pivot.add(rim, cone, pom);
  }

  return { bodyPivot: pivot, leftArm, rightArm };
}

function buildModularHat(hatStyle: HatStyle, hatHex: string): THREE.Group | null {
  if (hatStyle === 'classic' || hatStyle === 'none') return null;
  const g = new THREE.Group();
  const hatMat = new THREE.MeshStandardMaterial({ color: hatHex, roughness: 0.38 });

  switch (hatStyle) {
    case 'tophat': {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.06, 20), hatMat);
      brim.position.y = 1.46;
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.27, 0.36, 20), hatMat);
      crown.position.y = 1.65;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.272, 0.272, 0.07, 20), GOLD_MAT);
      band.position.y = 1.52;
      g.add(brim, crown, band);
      break;
    }
    case 'crown': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.26, 0.14, 16), GOLD_MAT);
      base.position.y = 1.49;
      g.add(base);
      const gemColors = [0xef233c, 0x3a86ff, 0x06d6a0, 0xf15bb5, 0xffbe0b];
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.22, 6), GOLD_MAT);
        spike.position.set(Math.cos(a) * 0.23, 1.65, Math.sin(a) * 0.23);
        const gem = new THREE.Mesh(
          new THREE.SphereGeometry(0.036, 8, 8),
          new THREE.MeshStandardMaterial({
            color: gemColors[i],
            emissive: gemColors[i],
            emissiveIntensity: 1.2,
          })
        );
        gem.position.set(Math.cos(a) * 0.27, 1.5, Math.sin(a) * 0.27);
        g.add(spike, gem);
      }
      break;
    }
    case 'antlers': {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.04, 8, 18, Math.PI), hatMat);
      band.position.set(0, 1.32, 0);
      const antlerMat = new THREE.MeshStandardMaterial({ color: 0x582f0e, roughness: 0.72 });
      const bellMat = new THREE.MeshStandardMaterial({
        color: 0xffd166,
        emissive: 0xffb703,
        emissiveIntensity: 0.6,
        metalness: 0.8,
        roughness: 0.2,
      });
      for (const sx of [-0.22, 0.22]) {
        const sign = sx < 0 ? -1 : 1;
        const main = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.035, 0.42, 8), antlerMat);
        main.position.set(sx, 1.62, 0);
        main.rotation.z = sign * -0.38;
        const sub = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.2, 8), antlerMat);
        sub.position.set(sx + sign * 0.08, 1.7, 0);
        sub.rotation.z = sign * 0.35;
        const bell = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), bellMat);
        bell.position.set(sx * 0.85, 1.46, 0.14);
        g.add(main, sub, bell);
      }
      g.add(band);
      break;
    }
    case 'beanie': {
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.075, 10, 18), WHITE_MAT);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = 1.38;
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.305, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
        hatMat
      );
      dome.position.y = 1.38;
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), WHITE_MAT);
      pom.position.y = 1.72;
      g.add(cuff, dome, pom);
      break;
    }
  }
  return g;
}

function buildModularAccessory(accessory: AccessoryId): THREE.Group | null {
  if (accessory === 'none') return null;
  const g = new THREE.Group();

  switch (accessory) {
    case 'shades': {
      const frameMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        metalness: 0.7,
        roughness: 0.15,
      });
      const visorMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x00b4d8,
        emissiveIntensity: 0.9,
        roughness: 0.08,
        metalness: 0.6,
      });
      const leftLens = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.07), visorMat);
      leftLens.position.set(-0.11, 1.22, 0.32);
      const rightLens = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.07), visorMat);
      rightLens.position.set(0.11, 1.22, 0.32);
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.06), frameMat);
      bridge.position.set(0, 1.23, 0.32);
      g.add(leftLens, rightLens, bridge);
      break;
    }
    case 'glasses': {
      const leftRing = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.015, 8, 16), GOLD_MAT);
      leftRing.position.set(-0.11, 1.22, 0.32);
      const rightRing = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.015, 8, 16), GOLD_MAT);
      rightRing.position.set(0.11, 1.22, 0.32);
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.016, 0.02), GOLD_MAT);
      bridge.position.set(0, 1.22, 0.32);
      g.add(leftRing, rightRing, bridge);
      break;
    }
    case 'mustache': {
      const musMat = new THREE.MeshStandardMaterial({ color: 0x3f2a1d, roughness: 0.75 });
      const left = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.08, 6, 8), musMat);
      left.position.set(-0.07, 1.07, 0.33);
      left.rotation.z = 1.2;
      const right = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.08, 6, 8), musMat);
      right.position.set(0.07, 1.07, 0.33);
      right.rotation.z = -1.2;
      g.add(left, right);
      break;
    }
    case 'bowtie': {
      const bowMat = new THREE.MeshStandardMaterial({ color: 0xef233c, roughness: 0.35 });
      const left = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.13, 6), bowMat);
      left.rotation.z = -Math.PI / 2;
      left.position.set(-0.07, 0.85, 0.32);
      const right = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.13, 6), bowMat);
      right.rotation.z = Math.PI / 2;
      right.position.set(0.07, 0.85, 0.32);
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), GOLD_MAT);
      knot.position.set(0, 0.85, 0.33);
      g.add(left, right, knot);
      break;
    }
    case 'halo': {
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.24, 0.035, 10, 24),
        new THREE.MeshStandardMaterial({
          color: 0xffd166,
          emissive: 0xffbe0b,
          emissiveIntensity: 2.8,
          roughness: 0.15,
        })
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.set(0, 2.04, 0);
      g.add(halo);
      break;
    }
  }
  return g;
}

function buildExpressionOverlay(expression: ExpressionId): THREE.Group | null {
  if (expression === 'happy') return null;
  const g = new THREE.Group();
  const browMat = new THREE.MeshStandardMaterial({ color: 0x1b263b, roughness: 0.5 });

  if (expression === 'determined') {
    const lb = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.028, 0.03), browMat);
    lb.position.set(-0.11, 1.31, 0.30);
    lb.rotation.z = -0.34;
    const rb = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.028, 0.03), browMat);
    rb.position.set(0.11, 1.31, 0.30);
    rb.rotation.z = 0.34;
    g.add(lb, rb);
  } else if (expression === 'surprised') {
    const o = new THREE.Mesh(
      new THREE.TorusGeometry(0.045, 0.015, 8, 14),
      new THREE.MeshStandardMaterial({ color: 0xd90429, roughness: 0.4 })
    );
    o.position.set(0, 1.05, 0.32);
    g.add(o);
  } else if (expression === 'wink') {
    const patch = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.028, 0.04), browMat);
    patch.position.set(0.12, 1.24, 0.31);
    g.add(patch);
  } else if (expression === 'cool') {
    const lb = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.024, 0.03), browMat);
    lb.position.set(-0.11, 1.30, 0.30);
    const rb = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.024, 0.03), browMat);
    rb.position.set(0.11, 1.31, 0.30);
    rb.rotation.z = 0.18;
    g.add(lb, rb);
  }

  return g;
}

function buildTrailAuraMesh(effect: TrailEffectId): THREE.Mesh | null {
  if (effect === 'none') return null;

  let color = 0x72efdd;
  if (effect === 'gold') color = 0xffd166;
  else if (effect === 'rainbow') color = 0xff4d6d;
  else if (effect === 'fire') color = 0xfb5607;

  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 2.1,
    transparent: true,
    opacity: 0.85,
    roughness: 0.2,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.042, 8, 28), mat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.04;
  return ring;
}

function drawLabelCanvas(
  canvas: HTMLCanvasElement,
  name: string,
  lives: number,
  maxLives: number,
  ready: boolean,
  eliminated: boolean
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = eliminated ? 'rgba(40, 20, 35, 0.82)' : 'rgba(9, 23, 46, 0.85)';
  ctx.strokeStyle = eliminated
    ? '#ef233c'
    : ready
      ? '#06d6a0'
      : 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 4;

  const r = 22;
  const x = 10;
  const y = 8;
  const w = canvas.width - 20;
  const h = canvas.height - 16;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.font = 'bold 30px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(name.slice(0, 14), canvas.width / 2, 42);

  if (eliminated) {
    ctx.font = 'bold 24px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText('👏 SPECTATEUR', canvas.width / 2, 84);
  } else {
    const total = Math.max(1, maxLives);
    const step = total >= 5 ? 36 : 44;
    const startX = canvas.width / 2 - ((total - 1) * step) / 2;
    for (let i = 0; i < total; i += 1) {
      const alive = i < lives;
      ctx.font = `${total >= 5 ? 24 : 28}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
      ctx.globalAlpha = alive ? 1 : 0.25;
      ctx.fillText(alive ? '❤️' : '🖤', startX + i * step, 84);
    }
    ctx.globalAlpha = 1;
  }
}

export class Avatars3DManager {
  private readonly group = new THREE.Group();
  private readonly rigs = new Map<string, AvatarRig>();
  private modelLib: HostModelLibrary | null = null;
  private libVersion = 0;

  constructor(parent: THREE.Scene) {
    parent.add(this.group);
  }

  public setModelLibrary(lib: HostModelLibrary): void {
    this.modelLib = lib;
    this.libVersion += 1;
  }

  public sync(players: readonly AvatarVisualState[], elapsedSec: number): void {
    const activeIds = new Set(players.map((p) => p.id));

    for (const [id, rig] of this.rigs.entries()) {
      if (!activeIds.has(id)) {
        this.group.remove(rig.root);
        rig.labelTexture.dispose();
        this.rigs.delete(id);
      }
    }

    for (const p of players) {
      const av = normalizeAvatarConfig(p.avatar);
      const sig = [
        this.libVersion,
        av.character,
        av.hatStyle,
        av.accessory,
        av.expression,
        av.outfitColor,
        av.hatColor,
        av.scarfColor,
        av.trailEffect,
      ].join('|');

      let rig = this.rigs.get(p.id);
      if (!rig || rig.signature !== sig) {
        if (rig) {
          this.group.remove(rig.root);
          rig.labelTexture.dispose();
        }
        rig = this.createRig(p, av, sig);
        this.rigs.set(p.id, rig);
        this.group.add(rig.root);
      }

      const maxLives = p.maxLives ?? INITIAL_LIVES;
      if (
        rig.lastName !== p.name ||
        rig.lastLives !== p.lives ||
        rig.lastMaxLives !== maxLives ||
        rig.lastReady !== p.ready ||
        rig.lastEliminated !== p.eliminated
      ) {
        rig.lastName = p.name;
        rig.lastLives = p.lives;
        rig.lastMaxLives = maxLives;
        rig.lastReady = p.ready;
        rig.lastEliminated = p.eliminated;
        drawLabelCanvas(rig.labelCanvas, p.name, p.lives, maxLives, p.ready, p.eliminated);
        rig.labelTexture.needsUpdate = true;
      }

      const rinkRadius = 6.2;
      const specRadius = 11.4;
      const t = p.eliminationProgress;
      const radius = THREE.MathUtils.lerp(rinkRadius, specRadius, t);
      const angle = THREE.MathUtils.lerp(p.angle, p.spectatorAngle, t);
      const arcBoost = t > 0 && t < 1 ? Math.sin(t * Math.PI) * 3.2 : 0;

      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;

      const cheerHop = p.eliminated
        ? Math.abs(Math.sin(elapsedSec * 5.2 + angle * 2)) * 0.35
        : Math.sin(elapsedSec * 2.5 + angle) * 0.03;

      rig.root.position.set(x, p.jumpHeight + arcBoost + cheerHop, z);
      rig.root.rotation.y = Math.atan2(-x, -z);

      const heightOffset = p.jumpHeight + arcBoost + cheerHop;
      rig.groundShadow.position.y = -heightOffset + 0.03;
      const shadowScale = Math.max(0.45, 1 - heightOffset * 0.22);
      rig.groundShadow.scale.setScalar(shadowScale);
      rig.groundShadow.visible = !p.eliminated || p.eliminationProgress >= 1;

      if (rig.auraRing) {
        rig.auraRing.position.y = -heightOffset + 0.04;
        rig.auraRing.visible = !p.eliminated;
        const pulse = 1 + Math.sin(elapsedSec * 4.5 + angle) * 0.07;
        rig.auraRing.scale.setScalar(pulse);
        if (rig.auraEffect === 'rainbow') {
          const mat = rig.auraRing.material as THREE.MeshStandardMaterial;
          const hue = (elapsedSec * 0.35 + angle * 0.1) % 1;
          mat.color.setHSL(hue, 0.9, 0.55);
          mat.emissive.setHSL(hue, 0.95, 0.52);
        }
      }

      const squashY = p.duckAmount > 0 ? 1 - p.duckAmount * 0.48 : 1 + p.jumpHeight * 0.05;
      const squashXZ = p.duckAmount > 0 ? 1 + p.duckAmount * 0.22 : 1 - p.jumpHeight * 0.025;
      rig.bodyPivot.scale.set(squashXZ, squashY, squashXZ);

      if (rig.leftArm && rig.rightArm) {
        const sign = rig.isGlbRig ? -1 : 1;
        if (p.eliminated) {
          const wave = Math.sin(elapsedSec * 8 + angle * 3) * 0.7;
          rig.leftArm.rotation.z = sign * (2.2 + wave);
          rig.rightArm.rotation.z = -sign * (2.2 + wave);
        } else if (p.jumpHeight > 0.05) {
          rig.leftArm.rotation.z = sign * 2.0;
          rig.rightArm.rotation.z = -sign * 2.0;
        } else if (p.duckAmount > 0.1) {
          rig.leftArm.rotation.z = sign * 0.2;
          rig.rightArm.rotation.z = -sign * 0.2;
        } else {
          const sway = Math.sin(elapsedSec * 3.2 + angle) * 0.18;
          rig.leftArm.rotation.z = sign * (0.42 + sway);
          rig.rightArm.rotation.z = -sign * (0.42 - sway);
        }
      }

      if (p.invincibleRemainingMs > 0 && !p.eliminated) {
        rig.bodyPivot.visible = Math.floor(p.invincibleRemainingMs / 95) % 2 === 0;
      } else {
        rig.bodyPivot.visible = true;
      }
    }
  }

  private createRig(p: AvatarVisualState, avatar: AvatarConfig, signature: string): AvatarRig {
    const root = new THREE.Group();
    let bodyPivot: THREE.Group;
    let leftArm: THREE.Object3D | null;
    let rightArm: THREE.Object3D | null;
    let isGlbRig = false;

    const glbRig = this.modelLib ? cloneAvatarModel(this.modelLib, avatar) : null;

    if (glbRig) {
      bodyPivot = glbRig.root;
      leftArm = glbRig.leftArm;
      rightArm = glbRig.rightArm;
      isGlbRig = true;
    } else {
      const proc = buildProceduralCharacterBody(avatar.character, avatar);
      bodyPivot = proc.bodyPivot;
      leftArm = proc.leftArm;
      rightArm = proc.rightArm;
    }

    const modHat = buildModularHat(avatar.hatStyle, avatar.hatColor);
    if (modHat) bodyPivot.add(modHat);

    const modAcc = buildModularAccessory(avatar.accessory);
    if (modAcc) bodyPivot.add(modAcc);

    const modExpr = buildExpressionOverlay(avatar.expression);
    if (modExpr) bodyPivot.add(modExpr);

    root.add(bodyPivot);

    const groundShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.44, 18),
      new THREE.MeshBasicMaterial({
        color: 0x07142b,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      })
    );
    groundShadow.rotation.x = -Math.PI / 2;
    groundShadow.position.y = 0.03;
    root.add(groundShadow);

    const auraRing = buildTrailAuraMesh(avatar.trailEffect);
    if (auraRing) {
      root.add(auraRing);
    }

    const maxLives = p.maxLives ?? INITIAL_LIVES;
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 112;
    drawLabelCanvas(canvas, p.name, p.lives, maxLives, p.ready, p.eliminated);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const spriteMat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.position.set(0, 2.32, 0);
    sprite.scale.set(1.85, 0.64, 1);
    root.add(sprite);

    return {
      root,
      bodyPivot,
      groundShadow,
      auraRing,
      auraEffect: avatar.trailEffect,
      leftArm,
      rightArm,
      isGlbRig,
      labelSprite: sprite,
      labelCanvas: canvas,
      labelTexture: texture,
      lastName: p.name,
      lastLives: p.lives,
      lastMaxLives: maxLives,
      lastReady: p.ready,
      lastEliminated: p.eliminated,
      signature,
    };
  }
}
