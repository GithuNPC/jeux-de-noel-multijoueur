import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { cloneDecorModel, type HostModelLibrary } from './models';

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface SmokePuff {
  mesh: THREE.Mesh;
  origin: THREE.Vector3;
  phase: number;
}

function createCandyCaneTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#e63946';
  for (let i = -256; i < 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 32, 0);
    ctx.lineTo(i + 288, 256);
    ctx.lineTo(i + 256, 256);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createIceRinkTextures(): {
  colorMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 1024;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const grad = cCtx.createRadialGradient(512, 512, 40, 512, 512, 512);
  grad.addColorStop(0, '#c8eeff');
  grad.addColorStop(0.55, '#9edcf9');
  grad.addColorStop(0.86, '#7ec9ef');
  grad.addColorStop(0.96, '#d9f4ff');
  grad.addColorStop(1, '#ffffff');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  // Flocon central subtil dessiné dans la glace
  cCtx.save();
  cCtx.translate(512, 512);
  cCtx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  cCtx.lineWidth = 4;
  for (let i = 0; i < 6; i += 1) {
    cCtx.rotate(Math.PI / 3);
    cCtx.beginPath();
    cCtx.moveTo(0, 55);
    cCtx.lineTo(0, 175);
    cCtx.moveTo(-24, 120);
    cCtx.lineTo(0, 142);
    cCtx.lineTo(24, 120);
    cCtx.stroke();
  }
  cCtx.restore();

  cCtx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  cCtx.lineWidth = 5;
  cCtx.beginPath();
  cCtx.arc(512, 512, 336, 0, Math.PI * 2);
  cCtx.stroke();

  cCtx.strokeStyle = 'rgba(230, 57, 70, 0.25)';
  cCtx.lineWidth = 7;
  cCtx.beginPath();
  cCtx.arc(512, 512, 195, 0, Math.PI * 2);
  cCtx.stroke();

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#181818';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 110; i += 1) {
    const a = (i / 110) * Math.PI * 2 + (i % 7) * 0.2;
    const r = 215 + (i % 10) * 22;
    const len = 0.22 + (i % 4) * 0.14;
    cCtx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    cCtx.lineWidth = 1.8;
    cCtx.beginPath();
    cCtx.arc(512, 512, r, a, a + len);
    cCtx.stroke();

    rCtx.strokeStyle = 'rgba(215, 215, 215, 0.42)';
    rCtx.lineWidth = 2.2;
    rCtx.beginPath();
    rCtx.arc(512, 512, r, a, a + len);
    rCtx.stroke();
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  return { colorMap, roughnessMap };
}

function createAuroraTexture(hexA: string, hexB: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 128, 0, 0);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.28, hexA);
  grad.addColorStop(0.68, hexB);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);

  // Rideaux verticaux doux
  ctx.globalCompositeOperation = 'destination-in';
  const curtain = ctx.createLinearGradient(0, 0, 512, 0);
  curtain.addColorStop(0, 'rgba(0,0,0,0)');
  curtain.addColorStop(0.18, 'rgba(255,255,255,0.85)');
  curtain.addColorStop(0.5, 'rgba(255,255,255,1)');
  curtain.addColorStop(0.82, 'rgba(255,255,255,0.8)');
  curtain.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = curtain;
  ctx.fillRect(0, 0, 512, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildWinterEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x091732);

  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(20, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0x10274e, side: THREE.BackSide })
  );
  envScene.add(skyDome);

  const auroraStrip = new THREE.Mesh(
    new THREE.CylinderGeometry(16, 16, 4.5, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x06d6a0, side: THREE.BackSide })
  );
  auroraStrip.position.y = 7;
  envScene.add(auroraStrip);

  const warmGlow = new THREE.Mesh(
    new THREE.SphereGeometry(2.8, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xffc857 })
  );
  warmGlow.position.set(10, 7, 8);
  envScene.add(warmGlow);

  const coolGlow = new THREE.Mesh(
    new THREE.SphereGeometry(3.2, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0x72efdd })
  );
  coolGlow.position.set(-10, 9, -8);
  envScene.add(coolGlow);

  const target = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return target.texture;
}

export class RinkScene {
  public readonly scene = new THREE.Scene();
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer;

  private readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;
  private readonly lowBarPivot = new THREE.Group();
  private readonly highBarPivot = new THREE.Group();
  private readonly directionArrowsGroup = new THREE.Group();
  private readonly directionArrows: { mesh: THREE.Group; baseAngle: number }[] = [];
  private directionArrowDir: 1 | -1 = 1;
  private readonly decorRoot = new THREE.Group();
  private readonly fencePostsRoot = new THREE.Group();
  private readonly centerPoleRoot = new THREE.Group();
  private readonly auroraMeshes: THREE.Mesh[] = [];
  private readonly smokePuffs: SmokePuff[] = [];

  private starMesh: THREE.Object3D;
  private starMaterial: THREE.MeshStandardMaterial | null = null;
  private readonly lowBarMat: THREE.MeshPhysicalMaterial;
  private readonly highBarMat: THREE.MeshPhysicalMaterial;
  private readonly garlandBulbs: THREE.Mesh[] = [];
  private readonly snowPoints: THREE.Points;
  private readonly snowPositions: Float32Array;
  private readonly bursts: BurstParticle[] = [];

  private readonly chaletCoords = [0.42, 1.85, 2.95, 4.25, 5.55];
  private readonly lampAngles = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2 + 0.25);
  private readonly giftAngles = [0.65, 2.2, 3.7, 5.2];
  private readonly treeSpecs = Array.from({ length: 22 }, (_, i) => ({
    angle: (i / 22) * Math.PI * 2 + 0.14,
    dist: 14.0 + (i % 4) * 2.3,
    scale: 0.92 + (i % 3) * 0.26,
  }));
  private readonly snowmanAngles = [0.82, 2.32, 3.92, 5.45];

  constructor(container: HTMLElement) {
    this.scene.background = new THREE.Color(0x040d1e);
    this.scene.fog = new THREE.FogExp2(0x061329, 0.013);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 170);
    this.updateCameraFraming(width, height);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.52, 0.42, 0.82);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.scene.environment = buildWinterEnvironment(this.renderer);
    this.scene.environmentIntensity = 0.78;

    this.scene.add(this.decorRoot);
    this.scene.add(this.fencePostsRoot);
    this.scene.add(this.centerPoleRoot);

    this.setupLighting();
    this.buildSkyStarsAndAurora();
    this.buildSculptedSnowTerrainAndMirrorRink();
    this.buildWoodenFenceAndCatenaryGarlands();
    this.buildFallbackFencePosts();
    this.starMesh = this.buildFallbackCandyPole();
    this.buildDirectionArrows();
    const bars = this.buildSpinningBars();
    this.lowBarMat = bars.lowMat;
    this.highBarMat = bars.highMat;
    this.buildFallbackWinterVillage();

    const snow = this.buildFallingSnow();
    this.snowPoints = snow.points;
    this.snowPositions = snow.positions;

    window.addEventListener('resize', () => this.handleResize(container));
    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(() => this.handleResize(container)).observe(container);
    }
  }

  public applyBlenderModels(lib: HostModelLibrary): void {
    const poleModel = cloneDecorModel(lib, 'candy_pole');
    if (poleModel) {
      this.centerPoleRoot.clear();
      this.centerPoleRoot.add(poleModel);
      const star = poleModel.getObjectByName('Star_Top');
      if (star) {
        this.starMesh = star;
        star.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
            if (mat && 'emissiveIntensity' in mat) {
              this.starMaterial = mat;
            }
          }
        });
      }
    }

    if (lib.decor.fence_post) {
      this.fencePostsRoot.clear();
      const postCount = 24;
      const radius = 9.85;
      for (let i = 0; i < postCount; i += 1) {
        const a = (i / postCount) * Math.PI * 2;
        const post = cloneDecorModel(lib, 'fence_post');
        if (post) {
          post.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius);
          post.rotation.y = a;
          this.fencePostsRoot.add(post);
        }
      }
    }

    this.decorRoot.clear();
    this.smokePuffs.length = 0;

    for (const a of this.chaletCoords) {
      const x = Math.cos(a) * 16.5;
      const z = Math.sin(a) * 16.5;
      const y = this.sampleTerrainHeight(x, z);
      const chalet = cloneDecorModel(lib, 'chalet');
      if (chalet) {
        chalet.position.set(x, y, z);
        chalet.rotation.y = Math.atan2(-x, -z);
        this.decorRoot.add(chalet);
      } else {
        this.addFallbackChalet(x, z);
      }
      this.addChimneySmoke(x, y + 3.85, z);
    }

    for (const a of this.lampAngles) {
      const x = Math.cos(a) * 10.95;
      const z = Math.sin(a) * 10.95;
      const lamp = cloneDecorModel(lib, 'lamppost');
      if (lamp) {
        lamp.position.set(x, 0.04, z);
        lamp.rotation.y = Math.atan2(-x, -z);
        this.decorRoot.add(lamp);
      }
    }

    for (const a of this.giftAngles) {
      const x = Math.cos(a) * 11.4;
      const z = Math.sin(a) * 11.4;
      const gifts = cloneDecorModel(lib, 'gift_cluster');
      if (gifts) {
        gifts.position.set(x, 0.04, z);
        gifts.rotation.y = a * 1.4;
        this.decorRoot.add(gifts);
      }
    }

    for (const spec of this.treeSpecs) {
      const x = Math.cos(spec.angle) * spec.dist;
      const z = Math.sin(spec.angle) * spec.dist;
      const y = this.sampleTerrainHeight(x, z);
      const tree = cloneDecorModel(lib, 'pine_tree');
      if (tree) {
        tree.position.set(x, y, z);
        tree.rotation.y = spec.angle * 1.7;
        tree.scale.setScalar(spec.scale);
        this.decorRoot.add(tree);
      } else {
        this.addFallbackPineTree(x, z, spec.scale);
      }
    }

    for (const a of this.snowmanAngles) {
      const x = Math.cos(a) * 12.6;
      const z = Math.sin(a) * 12.6;
      const y = this.sampleTerrainHeight(x, z);
      const sm = cloneDecorModel(lib, 'snowman_prop');
      if (sm) {
        sm.position.set(x, y, z);
        sm.rotation.y = Math.atan2(-x, -z);
        this.decorRoot.add(sm);
      } else {
        this.addFallbackSnowman(x, z);
      }
    }
  }

  private updateCameraFraming(w: number, h: number): void {
    const aspect = w / Math.max(1, h);
    const zoom = aspect < 1.52 ? 1.52 / Math.max(0.85, aspect) : 1;
    this.camera.aspect = aspect;
    this.camera.position.set(0, 14.2 * zoom, 18.0 * zoom);
    this.camera.lookAt(0, 0.55, 0.4);
    this.camera.updateProjectionMatrix();
  }

  public handleResize(container: HTMLElement): void {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.updateCameraFraming(w, h);
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
  }

  public spawnImpactBurst(x: number, y: number, z: number, colorHex = 0xff4d6d): void {
    const geo = new THREE.OctahedronGeometry(0.14, 0);
    for (let i = 0; i < 14; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? colorHex : 0xffffff,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      const angle = (i / 14) * Math.PI * 2 + Math.random() * 0.4;
      const speed = 2.4 + Math.random() * 2.8;
      this.bursts.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(angle) * speed, 2.5 + Math.random() * 3, Math.sin(angle) * speed),
        life: 0,
        maxLife: 0.7,
      });
    }
  }

  public spawnVictoryConfetti(): void {
    const colors = [0xffd166, 0xef233c, 0x06d6a0, 0x3a86ff, 0xf15bb5];
    const geo = new THREE.BoxGeometry(0.18, 0.04, 0.12);
    for (let i = 0; i < 65; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length],
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set((Math.random() - 0.5) * 10, 6 + Math.random() * 4, (Math.random() - 0.5) * 10);
      this.scene.add(mesh);
      this.bursts.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 3, -1.5 + Math.random() * 2, (Math.random() - 0.5) * 3),
        life: 0,
        maxLife: 3.2,
      });
    }
  }

  public update(
    dt: number,
    elapsedSec: number,
    lowBarAngle: number,
    highBarAngle: number,
    reverseWarningActive: boolean,
    lowBarVisible = true,
    highBarVisible = true,
    direction: 1 | -1 = 1,
    showDirectionArrows = false
  ): void {
    this.lowBarPivot.visible = lowBarVisible;
    this.highBarPivot.visible = highBarVisible;
    this.lowBarPivot.rotation.y = -lowBarAngle;
    this.highBarPivot.rotation.y = -highBarAngle;

    this.directionArrowsGroup.visible = showDirectionArrows;
    if (showDirectionArrows) {
      if (this.directionArrowDir !== direction) {
        this.orientDirectionArrows(direction);
      }
      this.directionArrowsGroup.rotation.y -= direction * dt * 1.15;
    }

    this.starMesh.rotation.y = elapsedSec * 1.5;
    if (reverseWarningActive) {
      const pulse = (Math.sin(elapsedSec * 18) + 1) * 0.5;
      this.starMesh.scale.setScalar(1 + pulse * 0.42);
      if (this.starMaterial) {
        this.starMaterial.emissiveIntensity = 2.2 + pulse * 3.0;
      }
      this.lowBarMat.emissive.setHex(0xffbe0b);
      this.lowBarMat.emissiveIntensity = 0.4 + pulse * 0.9;
      this.highBarMat.emissive.setHex(0xffbe0b);
      this.highBarMat.emissiveIntensity = 0.4 + pulse * 0.9;
    } else {
      this.starMesh.scale.setScalar(1);
      if (this.starMaterial) {
        this.starMaterial.emissiveIntensity = 1.65;
      }
      this.lowBarMat.emissive.setHex(0x00d4ff);
      this.lowBarMat.emissiveIntensity = 0.42;
      this.highBarMat.emissive.setHex(0xe63946);
      this.highBarMat.emissiveIntensity = 0.35;
    }

    this.garlandBulbs.forEach((bulb, i) => {
      const mat = bulb.material as THREE.MeshStandardMaterial;
      const blink = (Math.sin(elapsedSec * 3.6 + i * 0.8) + 1) * 0.5;
      mat.emissiveIntensity = 1.1 + blink * 1.8;
    });

    this.auroraMeshes.forEach((mesh, idx) => {
      mesh.position.x = Math.sin(elapsedSec * 0.22 + idx * 1.4) * 2.5;
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.42 + Math.sin(elapsedSec * 0.55 + idx) * 0.12;
    });

    for (const puff of this.smokePuffs) {
      const t = ((elapsedSec * 0.28 + puff.phase) % 1 + 1) % 1;
      puff.mesh.position.set(
        puff.origin.x + Math.sin(elapsedSec * 1.2 + puff.phase * 6) * 0.25,
        puff.origin.y + t * 2.6,
        puff.origin.z
      );
      puff.mesh.scale.setScalar(0.5 + t * 1.3);
      (puff.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.28;
    }

    const count = this.snowPositions.length / 3;
    for (let i = 0; i < count; i += 1) {
      const idx = i * 3;
      this.snowPositions[idx + 1] -= dt * (1.8 + (i % 3) * 0.5);
      this.snowPositions[idx] += Math.sin(elapsedSec + i) * dt * 0.35;
      if (this.snowPositions[idx + 1] < 0) {
        this.snowPositions[idx + 1] = 17;
      }
    }
    (this.snowPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    for (let i = this.bursts.length - 1; i >= 0; i -= 1) {
      const b = this.bursts[i];
      b.life += dt;
      if (b.life >= b.maxLife) {
        this.scene.remove(b.mesh);
        (b.mesh.material as THREE.Material).dispose();
        this.bursts.splice(i, 1);
        continue;
      }
      b.vel.y -= 7.5 * dt;
      b.mesh.position.addScaledVector(b.vel, dt);
      b.mesh.rotation.x += dt * 5;
      b.mesh.rotation.y += dt * 4;
      const mat = b.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = 1 - b.life / b.maxLife;
    }

    this.composer.render();
  }

  private sampleTerrainHeight(x: number, z: number): number {
    const r = Math.hypot(x, z);
    if (r <= 11.2) return 0;
    const blend = Math.min(1, (r - 11.2) / 14);
    const wave =
      Math.sin(x * 0.14) * Math.cos(z * 0.14) * 1.15 +
      Math.sin((x + z) * 0.08) * 0.75 +
      0.45;
    return Math.max(0, wave * blend);
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight(0x7cc4ff, 0x0b1630, 0.52);
    this.scene.add(hemi);

    const moonLight = new THREE.DirectionalLight(0xa5d8ff, 1.9);
    moonLight.position.set(14, 24, 15);
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(2048, 2048);
    moonLight.shadow.camera.near = 2;
    moonLight.shadow.camera.far = 58;
    moonLight.shadow.camera.left = -18;
    moonLight.shadow.camera.right = 18;
    moonLight.shadow.camera.top = 18;
    moonLight.shadow.camera.bottom = -18;
    moonLight.shadow.bias = -0.0005;
    this.scene.add(moonLight);

    const centerGlow = new THREE.PointLight(0xffd166, 3.2, 22);
    centerGlow.position.set(0, 4.1, 0);
    this.scene.add(centerGlow);

    // Lumières chaudes des lampadaires autour de la patinoire
    for (const a of this.lampAngles) {
      const lampLight = new THREE.PointLight(0xffb347, 2.2, 10.5);
      lampLight.position.set(Math.cos(a) * 10.9, 3.1, Math.sin(a) * 10.9);
      this.scene.add(lampLight);
    }

    for (const a of this.chaletCoords) {
      const warm = new THREE.PointLight(0xff9f1c, 3.0, 14);
      warm.position.set(Math.cos(a) * 14.0, 2.0, Math.sin(a) * 14.0);
      this.scene.add(warm);
    }
  }

  private buildSkyStarsAndAurora(): void {
    const starCount = 340;
    const pos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i += 1) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * 0.45 * Math.PI;
      const r = 72;
      pos[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
      pos[i * 3 + 1] = Math.sin(phi) * r + 7;
      pos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.scene.add(
      new THREE.Points(
        geo,
        new THREE.PointsMaterial({ color: 0xfff8e7, size: 0.48, transparent: true, opacity: 0.9 })
      )
    );

    const auroraSpecs = [
      { colA: 'rgba(6, 214, 160, 0.85)', colB: 'rgba(56, 189, 248, 0.5)', y: 12.5, z: -32, w: 66, h: 11 },
      { colA: 'rgba(114, 239, 221, 0.7)', colB: 'rgba(155, 93, 229, 0.55)', y: 15.2, z: -37, w: 72, h: 12 },
    ];
    for (const s of auroraSpecs) {
      const mat = new THREE.MeshBasicMaterial({
        map: createAuroraTexture(s.colA, s.colB),
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h, 16, 2), mat);
      plane.position.set(0, s.y, s.z);
      plane.rotation.x = 0.16;
      this.scene.add(plane);
      this.auroraMeshes.push(plane);
    }
  }

  private buildSculptedSnowTerrainAndMirrorRink(): void {
    // Terrain enneigé sculpté avec collines douces en périphérie
    const terrainGeo = new THREE.CircleGeometry(54, 72, 0, Math.PI * 2);
    // Subdiviser en anneaux via PlaneGeometry ou déplacer radialement : Ring/Plane est mieux subdivisé !
    terrainGeo.dispose();

    const planeGeo = new THREE.PlaneGeometry(108, 108, 84, 84);
    planeGeo.rotateX(-Math.PI / 2);
    const pos = planeGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      const h = r < 9.8 ? -0.05 : this.sampleTerrainHeight(x, z) - 0.03;
      pos.setY(i, h);
    }
    planeGeo.computeVertexNormals();

    const snowGround = new THREE.Mesh(
      planeGeo,
      new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.85, metalness: 0.02 })
    );
    snowGround.receiveShadow = true;
    this.scene.add(snowGround);

    // Glace miroir temps réel (Reflector) + couche givrée translucide par-dessus
    const reflector = new Reflector(new THREE.CircleGeometry(9.48, 64), {
      clipBias: 0.003,
      textureWidth: 512,
      textureHeight: 512,
      color: 0x56a8d6,
    });
    reflector.rotation.x = -Math.PI / 2;
    reflector.position.y = 0.004;
    this.scene.add(reflector);

    const { colorMap, roughnessMap } = createIceRinkTextures();
    const iceTop = new THREE.Mesh(
      new THREE.CircleGeometry(9.5, 72),
      new THREE.MeshPhysicalMaterial({
        map: colorMap,
        roughnessMap,
        roughness: 0.12,
        metalness: 0.04,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        transparent: true,
        opacity: 0.64,
        depthWrite: false,
      })
    );
    iceTop.rotation.x = -Math.PI / 2;
    iceTop.position.y = 0.016;
    iceTop.receiveShadow = true;
    this.scene.add(iceTop);

    // Bourrelet de neige en bordure de piste
    const snowRim = new THREE.Mesh(
      new THREE.TorusGeometry(9.65, 0.30, 12, 72),
      new THREE.MeshStandardMaterial({ color: 0xf1f7ff, roughness: 0.65 })
    );
    snowRim.rotation.x = Math.PI / 2;
    snowRim.position.y = 0.05;
    snowRim.receiveShadow = true;
    this.scene.add(snowRim);
  }

  private buildWoodenFenceAndCatenaryGarlands(): void {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6f4518, roughness: 0.82 });
    const wireMat = new THREE.MeshStandardMaterial({ color: 0x1b4332, roughness: 0.7 });
    const bulbColors = [0xff4d6d, 0xffd166, 0x06d6a0, 0x38bdf8];
    const postCount = 24;
    const radius = 9.85;

    for (let i = 0; i < postCount; i += 1) {
      const a = (i / postCount) * Math.PI * 2;
      const nextA = ((i + 1) / postCount) * Math.PI * 2;
      const x = Math.cos(a) * radius;
      const z = Math.sin(a) * radius;
      const nx = Math.cos(nextA) * radius;
      const nz = Math.sin(nextA) * radius;
      const mx = (x + nx) / 2;
      const mz = (z + nz) / 2;
      const segLen = Math.hypot(nx - x, nz - z);
      const yaw = Math.atan2(nx - x, nz - z);

      for (const railY of [0.38, 0.78]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, segLen), woodMat);
        rail.position.set(mx, railY, mz);
        rail.rotation.y = yaw;
        rail.castShadow = true;
        this.scene.add(rail);
      }

      // Chaînette de guirlande courbe entre les poteaux
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(x, 0.94, z),
        new THREE.Vector3(mx, 0.68, mz),
        new THREE.Vector3(nx, 0.94, nz)
      );
      const cord = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.02, 6, false), wireMat);
      this.scene.add(cord);

      for (const t of [0.3, 0.5, 0.7]) {
        const pt = curve.getPoint(t);
        const col = bulbColors[(i + Math.round(t * 10)) % bulbColors.length];
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.085, 8, 8),
          new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.8 })
        );
        bulb.position.copy(pt);
        this.scene.add(bulb);
        this.garlandBulbs.push(bulb);
      }
    }
  }

  private buildFallbackFencePosts(): void {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6f4518, roughness: 0.85 });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf8fbff, roughness: 0.7 });
    const postCount = 24;
    const radius = 9.85;
    const postGeo = new THREE.CylinderGeometry(0.16, 0.18, 1.05, 8);
    const capGeo = new THREE.SphereGeometry(0.2, 8, 8);

    for (let i = 0; i < postCount; i += 1) {
      const a = (i / postCount) * Math.PI * 2;
      const x = Math.cos(a) * radius;
      const z = Math.sin(a) * radius;
      const post = new THREE.Mesh(postGeo, woodMat);
      post.position.set(x, 0.52, z);
      post.castShadow = true;
      const cap = new THREE.Mesh(capGeo, snowMat);
      cap.scale.set(1, 0.55, 1);
      cap.position.set(x, 1.06, z);
      this.fencePostsRoot.add(post, cap);
    }
  }

  private buildFallbackCandyPole(): THREE.Mesh {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.0, 1.2, 0.4, 24),
      new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.4, metalness: 0.35 })
    );
    base.position.y = 0.2;
    base.receiveShadow = true;
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.40, 2.7, 24),
      new THREE.MeshStandardMaterial({ map: createCandyCaneTexture(), roughness: 0.3 })
    );
    pole.position.y = 1.5;
    pole.castShadow = true;
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.45, 0),
      new THREE.MeshStandardMaterial({
        color: 0xffd166,
        emissive: 0xffb703,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      })
    );
    star.position.y = 3.2;
    this.centerPoleRoot.add(base, pole, star);
    return star;
  }

  private buildDirectionArrows(): void {
    this.scene.add(this.directionArrowsGroup);
    this.directionArrowsGroup.visible = false;

    const arrowMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xffb703,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    const shaftGeo = new THREE.BoxGeometry(0.18, 0.08, 0.65);
    const headGeo = new THREE.ConeGeometry(0.28, 0.45, 8);

    const radius = 4.1;
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2;
      const g = new THREE.Group();
      const shaft = new THREE.Mesh(shaftGeo, arrowMat);
      shaft.position.z = -0.22;
      const head = new THREE.Mesh(headGeo, arrowMat);
      head.rotation.x = Math.PI / 2;
      head.position.z = 0.28;
      g.add(shaft, head);
      g.position.set(Math.cos(a) * radius, 0.14, Math.sin(a) * radius);
      this.directionArrowsGroup.add(g);
      this.directionArrows.push({ mesh: g, baseAngle: a });
    }
    this.orientDirectionArrows(1);
  }

  private orientDirectionArrows(direction: 1 | -1): void {
    this.directionArrowDir = direction;
    const radius = 4.1;
    for (const item of this.directionArrows) {
      const a = item.baseAngle;
      const x = Math.cos(a) * radius;
      const z = Math.sin(a) * radius;
      const tx = -Math.sin(a) * direction;
      const tz = Math.cos(a) * direction;
      item.mesh.lookAt(x + tx, 0.14, z + tz);
    }
  }

  private buildSpinningBars(): {
    lowMat: THREE.MeshPhysicalMaterial;
    highMat: THREE.MeshPhysicalMaterial;
  } {
    this.scene.add(this.lowBarPivot);
    this.scene.add(this.highBarPivot);

    const lowMat = new THREE.MeshPhysicalMaterial({
      color: 0x00e5ff,
      emissive: 0x00d4ff,
      emissiveIntensity: 0.42,
      roughness: 0.16,
      clearcoat: 0.9,
    });
    const lowBar = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 9.1, 18), lowMat);
    lowBar.rotation.z = Math.PI / 2;
    lowBar.position.set(4.55, 0.36, 0);
    lowBar.castShadow = true;
    this.lowBarPivot.add(lowBar);

    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x72efdd,
      emissiveIntensity: 1.4,
      roughness: 0.15,
    });
    for (let x = 2.0; x <= 8.5; x += 1.6) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.045, 8, 14), ringMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(x, 0.36, 0);
      this.lowBarPivot.add(ring);
    }

    const lowTip = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 12), ringMat);
    lowTip.position.set(9.1, 0.36, 0);
    this.lowBarPivot.add(lowTip);

    const highMat = new THREE.MeshPhysicalMaterial({
      color: 0xe63946,
      emissive: 0xe63946,
      emissiveIntensity: 0.35,
      roughness: 0.22,
      clearcoat: 0.75,
    });
    const highBar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 9.1, 18), highMat);
    highBar.rotation.z = Math.PI / 2;
    highBar.position.set(4.55, 1.48, 0);
    highBar.castShadow = true;
    this.highBarPivot.add(highBar);

    const garlandMat = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.72 });
    const bulbPalette = [0xffd166, 0x06d6a0, 0x38bdf8, 0xf15bb5];
    for (let x = 1.4; x <= 8.6; x += 1.2) {
      const tuft = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.075, 8, 12), garlandMat);
      tuft.rotation.y = Math.PI / 2;
      tuft.position.set(x, 1.48, 0);
      this.highBarPivot.add(tuft);

      const bCol = bulbPalette[Math.round(x) % bulbPalette.length];
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 10, 8),
        new THREE.MeshStandardMaterial({ color: bCol, emissive: bCol, emissiveIntensity: 1.7 })
      );
      bulb.position.set(x, 1.22, 0);
      this.highBarPivot.add(bulb);
      this.garlandBulbs.push(bulb);
    }

    return { lowMat, highMat };
  }

  private addChimneySmoke(x: number, y: number, z: number): void {
    const geo = new THREE.SphereGeometry(0.22, 8, 8);
    for (let i = 0; i < 4; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      this.smokePuffs.push({ mesh, origin: new THREE.Vector3(x, y, z), phase: i * 0.25 });
    }
  }

  private buildFallbackWinterVillage(): void {
    for (const a of this.chaletCoords) {
      this.addFallbackChalet(Math.cos(a) * 16.5, Math.sin(a) * 16.5);
    }
    for (const spec of this.treeSpecs) {
      this.addFallbackPineTree(
        Math.cos(spec.angle) * spec.dist,
        Math.sin(spec.angle) * spec.dist,
        spec.scale
      );
    }
    for (const a of this.snowmanAngles) {
      this.addFallbackSnowman(Math.cos(a) * 12.6, Math.sin(a) * 12.6);
    }
  }

  private addFallbackChalet(x: number, z: number): void {
    const g = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: 0x7f4f24, roughness: 0.85 });
    const snowRoof = new THREE.MeshStandardMaterial({ color: 0xf8fbff, roughness: 0.6 });
    const winMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xffaa00,
      emissiveIntensity: 2.2,
    });

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.1, 2.6), wood);
    cabin.position.y = 1.05;
    cabin.castShadow = true;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.55, 1.55, 4), snowRoof);
    roof.position.y = 2.8;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.08), winMat);
    w1.position.set(-0.7, 1.1, 1.31);
    const w2 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.08), winMat);
    w2.position.set(0.7, 1.1, 1.31);
    g.add(cabin, roof, w1, w2);
    g.position.set(x, this.sampleTerrainHeight(x, z), z);
    g.rotation.y = Math.atan2(-x, -z);
    this.decorRoot.add(g);
  }

  private addFallbackPineTree(x: number, z: number, scale: number): void {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.24, 0.9, 8),
      new THREE.MeshStandardMaterial({ color: 0x582f0e, roughness: 0.9 })
    );
    trunk.position.y = 0.45;
    g.add(trunk);

    const pineMat = new THREE.MeshStandardMaterial({ color: 0x1b4332, roughness: 0.8 });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf0f7ff, roughness: 0.65 });

    for (let tier = 0; tier < 3; tier += 1) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.15 - tier * 0.25, 1.25, 9), pineMat);
      cone.position.y = 1.15 + tier * 0.78;
      cone.castShadow = true;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.62 - tier * 0.12, 0.42, 9), snowMat);
      cap.position.y = 1.56 + tier * 0.78;
      g.add(cone, cap);
    }

    g.position.set(x, this.sampleTerrainHeight(x, z), z);
    g.scale.setScalar(scale);
    this.decorRoot.add(g);
  }

  private addFallbackSnowman(x: number, z: number): void {
    const g = new THREE.Group();
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf8fbff, roughness: 0.6 });
    const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), snowMat);
    b1.position.y = 0.52;
    const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 10), snowMat);
    b2.position.y = 1.25;
    const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), snowMat);
    b3.position.y = 1.82;
    const hat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.3, 12),
      new THREE.MeshStandardMaterial({ color: 0x1b263b })
    );
    hat.position.y = 2.15;
    g.add(b1, b2, b3, hat);
    g.position.set(x, this.sampleTerrainHeight(x, z), z);
    g.rotation.y = Math.atan2(-x, -z);
    this.decorRoot.add(g);
  }

  private buildFallingSnow(): { points: THREE.Points; positions: Float32Array } {
    const count = 460;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 38;
      positions[i * 3 + 1] = Math.random() * 17;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 38;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.19,
      transparent: true,
      opacity: 0.85,
    });
    const points = new THREE.Points(geo, mat);
    this.scene.add(points);
    return { points, positions };
  }
}
