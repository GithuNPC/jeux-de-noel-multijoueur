import * as THREE from 'three';
import { INITIAL_LIVES, type AvatarConfig, type CharacterId } from '../shared/types';
import { cloneAvatarModel, type HostModelLibrary } from './models';

export interface AvatarVisualState {
  id: string;
  name: string;
  avatar: AvatarConfig;
  lives: number;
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
  leftArm: THREE.Object3D | null;
  rightArm: THREE.Object3D | null;
  isGlbRig: boolean;
  labelSprite: THREE.Sprite;
  labelCanvas: HTMLCanvasElement;
  labelTexture: THREE.CanvasTexture;
  lastName: string;
  lastLives: number;
  lastReady: boolean;
  lastEliminated: boolean;
  signature: string;
}

const SKIN_MAT = new THREE.MeshStandardMaterial({ color: 0xffd6ba, roughness: 0.55 });
const WHITE_MAT = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });
const DARK_MAT = new THREE.MeshStandardMaterial({ color: 0x1b263b, roughness: 0.5 });
const GOLD_MAT = new THREE.MeshStandardMaterial({
  color: 0xffd166,
  roughness: 0.3,
  metalness: 0.35,
});

function buildProceduralCharacterBody(
  character: CharacterId,
  hatHex: string,
  scarfHex: string
): { bodyPivot: THREE.Group; leftArm: THREE.Mesh; rightArm: THREE.Mesh } {
  const pivot = new THREE.Group();
  const hatMat = new THREE.MeshStandardMaterial({ color: hatHex, roughness: 0.45 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: scarfHex, roughness: 0.5 });

  let torsoColor = 0x2a9d8f;
  let headMat: THREE.Material = SKIN_MAT;

  switch (character) {
    case 'elf':
      torsoColor = 0x2d9b42;
      break;
    case 'santa':
      torsoColor = 0xd90429;
      break;
    case 'reindeer':
      torsoColor = 0x8b5e34;
      headMat = new THREE.MeshStandardMaterial({ color: 0xa47148, roughness: 0.6 });
      break;
    case 'gingerbread':
      torsoColor = 0xb5652d;
      headMat = new THREE.MeshStandardMaterial({ color: 0xb5652d, roughness: 0.65 });
      break;
    case 'snowman':
      torsoColor = 0xf4f9ff;
      headMat = new THREE.MeshStandardMaterial({ color: 0xf4f9ff, roughness: 0.5 });
      break;
    case 'penguin':
      torsoColor = 0x1d2d44;
      headMat = new THREE.MeshStandardMaterial({ color: 0x1d2d44, roughness: 0.45 });
      break;
  }

  const torsoMat = new THREE.MeshStandardMaterial({ color: torsoColor, roughness: 0.55 });

  const skateGeo = new THREE.BoxGeometry(0.16, 0.1, 0.3);
  const leftSkate = new THREE.Mesh(skateGeo, DARK_MAT);
  leftSkate.position.set(-0.16, 0.05, 0.04);
  leftSkate.castShadow = true;
  const rightSkate = new THREE.Mesh(skateGeo, DARK_MAT);
  rightSkate.position.set(0.16, 0.05, 0.04);
  rightSkate.castShadow = true;
  pivot.add(leftSkate, rightSkate);

  const torsoGeo =
    character === 'snowman'
      ? new THREE.SphereGeometry(0.38, 16, 14)
      : new THREE.CylinderGeometry(0.28, 0.36, 0.72, 16);
  const torso = new THREE.Mesh(torsoGeo, torsoMat);
  torso.position.y = character === 'snowman' ? 0.46 : 0.48;
  torso.castShadow = true;
  torso.receiveShadow = true;
  pivot.add(torso);

  if (character === 'penguin') {
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12), WHITE_MAT);
    belly.scale.set(0.9, 1.15, 0.55);
    belly.position.set(0, 0.46, 0.19);
    pivot.add(belly);
  } else if (character === 'santa') {
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.34, 0.12, 16), DARK_MAT);
    belt.position.y = 0.38;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.08), GOLD_MAT);
    buckle.position.set(0, 0.38, 0.32);
    pivot.add(belt, buckle);
  } else if (character === 'gingerbread' || character === 'snowman') {
    const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), DARK_MAT);
    b1.position.set(0, 0.55, 0.34);
    const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), DARK_MAT);
    b2.position.set(0, 0.39, 0.35);
    pivot.add(b1, b2);
  }

  const armGeo = new THREE.CapsuleGeometry(0.08, 0.32, 6, 8);
  const leftArm = new THREE.Mesh(armGeo, torsoMat);
  leftArm.position.set(-0.38, 0.62, 0);
  leftArm.rotation.z = 0.45;
  leftArm.castShadow = true;

  const rightArm = new THREE.Mesh(armGeo, torsoMat);
  rightArm.position.set(0.38, 0.62, 0);
  rightArm.rotation.z = -0.45;
  rightArm.castShadow = true;
  pivot.add(leftArm, rightArm);

  const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.075, 10, 18), scarfMat);
  scarfRing.rotation.x = Math.PI / 2;
  scarfRing.position.y = 0.84;
  scarfRing.castShadow = true;
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.32, 0.06), scarfMat);
  scarfTail.position.set(0.16, 0.68, 0.24);
  scarfTail.rotation.z = -0.25;
  pivot.add(scarfRing, scarfTail);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 16), headMat);
  head.position.y = 1.15;
  head.castShadow = true;
  pivot.add(head);

  const eyeGeo = new THREE.SphereGeometry(0.042, 10, 8);
  const leftEye = new THREE.Mesh(eyeGeo, DARK_MAT);
  leftEye.position.set(-0.11, 1.2, 0.28);
  const rightEye = new THREE.Mesh(eyeGeo, DARK_MAT);
  rightEye.position.set(0.11, 1.2, 0.28);
  pivot.add(leftEye, rightEye);

  if (character === 'santa') {
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 12), WHITE_MAT);
    beard.scale.set(1.05, 0.88, 0.75);
    beard.position.set(0, 1.0, 0.16);
    const nose = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xff5964, roughness: 0.4 })
    );
    nose.position.set(0, 1.13, 0.32);
    pivot.add(beard, nose);
  } else if (character === 'reindeer') {
    const snout = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xe6ccb2, roughness: 0.6 })
    );
    snout.scale.set(1.2, 0.85, 0.9);
    snout.position.set(0, 1.08, 0.26);
    const redNose = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 12, 10),
      new THREE.MeshStandardMaterial({
        color: 0xef233c,
        emissive: 0xd90429,
        emissiveIntensity: 0.45,
        roughness: 0.25,
      })
    );
    redNose.position.set(0, 1.12, 0.37);
    const antlerMat = new THREE.MeshStandardMaterial({ color: 0x582f0e, roughness: 0.7 });
    const leftAntler = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.34, 8), antlerMat);
    leftAntler.position.set(-0.2, 1.48, 0);
    leftAntler.rotation.z = 0.42;
    const rightAntler = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.34, 8), antlerMat);
    rightAntler.position.set(0.2, 1.48, 0);
    rightAntler.rotation.z = -0.42;
    pivot.add(snout, redNose, leftAntler, rightAntler);
  } else if (character === 'snowman') {
    const carrot = new THREE.Mesh(
      new THREE.ConeGeometry(0.05, 0.22, 10),
      new THREE.MeshStandardMaterial({ color: 0xfb8500, roughness: 0.5 })
    );
    carrot.rotation.x = Math.PI / 2;
    carrot.position.set(0, 1.13, 0.38);
    pivot.add(carrot);
  } else if (character === 'penguin') {
    const facePatch = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 12), WHITE_MAT);
    facePatch.scale.set(0.95, 0.92, 0.5);
    facePatch.position.set(0, 1.13, 0.18);
    const beak = new THREE.Mesh(
      new THREE.ConeGeometry(0.075, 0.16, 10),
      new THREE.MeshStandardMaterial({ color: 0xffb703, roughness: 0.4 })
    );
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 1.11, 0.34);
    pivot.add(facePatch, beak);
  } else if (character === 'elf') {
    const earGeo = new THREE.ConeGeometry(0.06, 0.2, 8);
    const leftEar = new THREE.Mesh(earGeo, SKIN_MAT);
    leftEar.position.set(-0.34, 1.18, 0);
    leftEar.rotation.z = Math.PI / 2.2;
    const rightEar = new THREE.Mesh(earGeo, SKIN_MAT);
    rightEar.position.set(0.34, 1.18, 0);
    rightEar.rotation.z = -Math.PI / 2.2;
    pivot.add(leftEar, rightEar);
  }

  if (character === 'snowman') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 16), hatMat);
    brim.position.y = 1.43;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.32, 16), hatMat);
    crown.position.y = 1.59;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.06, 16), GOLD_MAT);
    band.position.y = 1.48;
    pivot.add(brim, crown, band);
  } else {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.065, 10, 18), WHITE_MAT);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 1.38;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.48, 16), hatMat);
    cone.position.set(0, 1.61, -0.02);
    cone.rotation.x = -0.14;
    const pom = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 10, 8),
      character === 'elf' ? GOLD_MAT : WHITE_MAT
    );
    pom.position.set(0, 1.84, -0.06);
    pivot.add(rim, cone, pom);
  }

  return { bodyPivot: pivot, leftArm, rightArm };
}

function drawLabelCanvas(
  canvas: HTMLCanvasElement,
  name: string,
  lives: number,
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
    const startX = canvas.width / 2 - 44;
    for (let i = 0; i < INITIAL_LIVES; i += 1) {
      const alive = i < lives;
      ctx.font = '28px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
      ctx.globalAlpha = alive ? 1 : 0.25;
      ctx.fillText(alive ? '❤️' : '🖤', startX + i * 44, 84);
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
      const sig = `${this.libVersion}|${p.avatar.character}|${p.avatar.hatColor}|${p.avatar.scarfColor}`;
      let rig = this.rigs.get(p.id);

      if (!rig || rig.signature !== sig) {
        if (rig) {
          this.group.remove(rig.root);
          rig.labelTexture.dispose();
        }
        rig = this.createRig(p, sig);
        this.rigs.set(p.id, rig);
        this.group.add(rig.root);
      }

      if (
        rig.lastName !== p.name ||
        rig.lastLives !== p.lives ||
        rig.lastReady !== p.ready ||
        rig.lastEliminated !== p.eliminated
      ) {
        rig.lastName = p.name;
        rig.lastLives = p.lives;
        rig.lastReady = p.ready;
        rig.lastEliminated = p.eliminated;
        drawLabelCanvas(rig.labelCanvas, p.name, p.lives, p.ready, p.eliminated);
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

      // Ombre glacée ancrée au sol (y ≈ 0.03) pour lire la hauteur de saut
      const heightOffset = p.jumpHeight + arcBoost + cheerHop;
      rig.groundShadow.position.y = -heightOffset + 0.03;
      const shadowScale = Math.max(0.45, 1 - heightOffset * 0.22);
      rig.groundShadow.scale.setScalar(shadowScale);
      rig.groundShadow.visible = !p.eliminated || p.eliminationProgress >= 1;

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

  private createRig(p: AvatarVisualState, signature: string): AvatarRig {
    const root = new THREE.Group();
    let bodyPivot: THREE.Group;
    let leftArm: THREE.Object3D | null;
    let rightArm: THREE.Object3D | null;
    let isGlbRig = false;

    const glbRig = this.modelLib
      ? cloneAvatarModel(
          this.modelLib,
          p.avatar.character,
          p.avatar.hatColor,
          p.avatar.scarfColor
        )
      : null;

    if (glbRig) {
      bodyPivot = glbRig.root;
      leftArm = glbRig.leftArm;
      rightArm = glbRig.rightArm;
      isGlbRig = true;
    } else {
      const proc = buildProceduralCharacterBody(
        p.avatar.character,
        p.avatar.hatColor,
        p.avatar.scarfColor
      );
      bodyPivot = proc.bodyPivot;
      leftArm = proc.leftArm;
      rightArm = proc.rightArm;
    }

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

    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 112;
    drawLabelCanvas(canvas, p.name, p.lives, p.ready, p.eliminated);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const spriteMat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.position.set(0, 2.42, 0);
    sprite.scale.set(2.3, 0.8, 1);
    root.add(sprite);

    return {
      root,
      bodyPivot,
      groundShadow,
      leftArm,
      rightArm,
      isGlbRig,
      labelSprite: sprite,
      labelCanvas: canvas,
      labelTexture: texture,
      lastName: p.name,
      lastLives: p.lives,
      lastReady: p.ready,
      lastEliminated: p.eliminated,
      signature,
    };
  }
}
