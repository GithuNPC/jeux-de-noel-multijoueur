import * as THREE from 'three';
import { cloneDecorModel, type HostModelLibrary } from './models';

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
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
  grad.addColorStop(0, '#eef9ff');
  grad.addColorStop(0.58, '#bde8fd');
  grad.addColorStop(0.88, '#8ad9f5');
  grad.addColorStop(0.97, '#d8f3ff');
  grad.addColorStop(1, '#ffffff');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  cCtx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  cCtx.lineWidth = 6;
  cCtx.beginPath();
  cCtx.arc(512, 512, 330, 0, Math.PI * 2);
  cCtx.stroke();

  cCtx.strokeStyle = 'rgba(230, 57, 70, 0.22)';
  cCtx.lineWidth = 8;
  cCtx.beginPath();
  cCtx.arc(512, 512, 190, 0, Math.PI * 2);
  cCtx.stroke();

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#242424';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 95; i += 1) {
    const a = (i / 95) * Math.PI * 2 + (i % 7) * 0.2;
    const r = 220 + (i % 9) * 24;
    const len = 0.25 + (i % 4) * 0.14;
    cCtx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
    cCtx.lineWidth = 2;
    cCtx.beginPath();
    cCtx.arc(512, 512, r, a, a + len);
    cCtx.stroke();

    rCtx.strokeStyle = 'rgba(220, 220, 220, 0.45)';
    rCtx.lineWidth = 2.5;
    rCtx.beginPath();
    rCtx.arc(512, 512, r, a, a + len);
    rCtx.stroke();
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  return { colorMap, roughnessMap };
}

function buildWinterEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0c1e3e);

  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(20, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0x16325c, side: THREE.BackSide })
  );
  envScene.add(skyDome);

  const auroraStrip = new THREE.Mesh(
    new THREE.CylinderGeometry(16, 16, 4, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x2ec4b6, side: THREE.BackSide })
  );
  auroraStrip.position.y = 7;
  envScene.add(auroraStrip);

  const warmGlow = new THREE.Mesh(
    new THREE.SphereGeometry(2.5, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xffd166 })
  );
  warmGlow.position.set(10, 8, 8);
  envScene.add(warmGlow);

  const coolGlow = new THREE.Mesh(
    new THREE.SphereGeometry(3, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0x90e0ef })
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

  private readonly lowBarPivot = new THREE.Group();
  private readonly highBarPivot = new THREE.Group();
  private readonly decorRoot = new THREE.Group();
  private readonly fencePostsRoot = new THREE.Group();
  private readonly centerPoleRoot = new THREE.Group();
  private readonly auroraMeshes: THREE.Mesh[] = [];

  private starMesh: THREE.Object3D;
  private starMaterial: THREE.MeshStandardMaterial | null = null;
  private readonly lowBarMat: THREE.MeshStandardMaterial;
  private readonly highBarMat: THREE.MeshStandardMaterial;
  private readonly garlandBulbs: THREE.Mesh[] = [];
  private readonly snowPoints: THREE.Points;
  private readonly snowPositions: Float32Array;
  private readonly bursts: BurstParticle[] = [];

  private readonly chaletCoords = [0.45, 1.75, 2.85, 4.15, 5.45];
  private readonly treeSpecs = Array.from({ length: 18 }, (_, i) => ({
    angle: (i / 18) * Math.PI * 2 + 0.14,
    dist: 13.8 + (i % 3) * 2.1,
    scale: 0.9 + (i % 3) * 0.24,
  }));
  private readonly snowmanAngles = [0.78, 2.35, 3.92, 5.49];

  constructor(container: HTMLElement) {
    this.scene.background = new THREE.Color(0x061226);
    this.scene.fog = new THREE.FogExp2(0x081834, 0.0145);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 160);
    this.camera.position.set(0, 12.2, 18.8);
    this.camera.lookAt(0, 0.95, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    container.appendChild(this.renderer.domElement);

    this.scene.environment = buildWinterEnvironment(this.renderer);
    this.scene.environmentIntensity = 0.72;

    this.scene.add(this.decorRoot);
    this.scene.add(this.fencePostsRoot);
    this.scene.add(this.centerPoleRoot);

    this.setupLighting();
    this.buildSkyStarsAndAurora();
    this.buildSnowGroundAndRink();
    this.buildWoodenFenceRails();
    this.buildFallbackFencePosts();
    this.starMesh = this.buildFallbackCandyPole();
    const bars = this.buildSpinningBars();
    this.lowBarMat = bars.lowMat;
    this.highBarMat = bars.highMat;
    this.buildFallbackWinterVillage();

    const snow = this.buildFallingSnow();
    this.snowPoints = snow.points;
    this.snowPositions = snow.positions;

    window.addEventListener('resize', () => this.handleResize(container));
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
    for (const a of this.chaletCoords) {
      const x = Math.cos(a) * 16.5;
      const z = Math.sin(a) * 16.5;
      const chalet = cloneDecorModel(lib, 'chalet');
      if (chalet) {
        chalet.position.set(x, 0, z);
        chalet.rotation.y = Math.atan2(-x, -z);
        this.decorRoot.add(chalet);
      } else {
        this.addFallbackChalet(x, z);
      }
    }

    for (const spec of this.treeSpecs) {
      const x = Math.cos(spec.angle) * spec.dist;
      const z = Math.sin(spec.angle) * spec.dist;
      const tree = cloneDecorModel(lib, 'pine_tree');
      if (tree) {
        tree.position.set(x, 0, z);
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
      const sm = cloneDecorModel(lib, 'snowman_prop');
      if (sm) {
        sm.position.set(x, 0, z);
        sm.rotation.y = Math.atan2(-x, -z);
        this.decorRoot.add(sm);
      } else {
        this.addFallbackSnowman(x, z);
      }
    }
  }

  public handleResize(container: HTMLElement): void {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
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
    reverseWarningActive: boolean
  ): void {
    this.lowBarPivot.rotation.y = -lowBarAngle;
    this.highBarPivot.rotation.y = -highBarAngle;

    this.starMesh.rotation.y = elapsedSec * 1.4;
    if (reverseWarningActive) {
      const pulse = (Math.sin(elapsedSec * 18) + 1) * 0.5;
      this.starMesh.scale.setScalar(1 + pulse * 0.4);
      if (this.starMaterial) {
        this.starMaterial.emissiveIntensity = 1.8 + pulse * 2.4;
      }
      this.lowBarMat.emissive.setHex(0xffbe0b);
      this.lowBarMat.emissiveIntensity = 0.25 + pulse * 0.65;
      this.highBarMat.emissive.setHex(0xffbe0b);
      this.highBarMat.emissiveIntensity = 0.25 + pulse * 0.65;
    } else {
      this.starMesh.scale.setScalar(1);
      if (this.starMaterial) {
        this.starMaterial.emissiveIntensity = 1.25;
      }
      this.lowBarMat.emissive.setHex(0x00b4d8);
      this.lowBarMat.emissiveIntensity = 0.25;
      this.highBarMat.emissive.setHex(0xd90429);
      this.highBarMat.emissiveIntensity = 0.2;
    }

    this.garlandBulbs.forEach((bulb, i) => {
      const mat = bulb.material as THREE.MeshStandardMaterial;
      const blink = (Math.sin(elapsedSec * 4 + i * 0.8) + 1) * 0.5;
      mat.emissiveIntensity = 0.45 + blink * 0.95;
    });

    this.auroraMeshes.forEach((mesh, idx) => {
      mesh.rotation.y = elapsedSec * (0.04 + idx * 0.02);
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.14 + Math.sin(elapsedSec * 0.6 + idx) * 0.05;
    });

    const count = this.snowPositions.length / 3;
    for (let i = 0; i < count; i += 1) {
      const idx = i * 3;
      this.snowPositions[idx + 1] -= dt * (1.8 + (i % 3) * 0.5);
      this.snowPositions[idx] += Math.sin(elapsedSec + i) * dt * 0.35;
      if (this.snowPositions[idx + 1] < 0) {
        this.snowPositions[idx + 1] = 16;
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

    this.renderer.render(this.scene, this.camera);
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight(0xcbe8ff, 0x1b3358, 1.05);
    this.scene.add(hemi);

    const moonLight = new THREE.DirectionalLight(0xe0f2fe, 1.65);
    moonLight.position.set(12, 22, 14);
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(2048, 2048);
    moonLight.shadow.camera.near = 2;
    moonLight.shadow.camera.far = 55;
    moonLight.shadow.camera.left = -16;
    moonLight.shadow.camera.right = 16;
    moonLight.shadow.camera.top = 16;
    moonLight.shadow.camera.bottom = -16;
    moonLight.shadow.bias = -0.0005;
    this.scene.add(moonLight);

    const centerGlow = new THREE.PointLight(0xffd166, 2.8, 24);
    centerGlow.position.set(0, 4.7, 0);
    this.scene.add(centerGlow);

    for (const a of this.chaletCoords) {
      const warm = new THREE.PointLight(0xffaa33, 2.4, 12);
      warm.position.set(Math.cos(a) * 14.5, 1.8, Math.sin(a) * 14.5);
      this.scene.add(warm);
    }
  }

  private buildSkyStarsAndAurora(): void {
    const starCount = 260;
    const pos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i += 1) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * 0.42 * Math.PI;
      const r = 68;
      pos[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
      pos[i * 3 + 1] = Math.sin(phi) * r + 8;
      pos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.scene.add(
      new THREE.Points(
        geo,
        new THREE.PointsMaterial({ color: 0xfff8e7, size: 0.42, transparent: true, opacity: 0.85 })
      )
    );

    const auroraColors = [0x06d6a0, 0x38bdf8, 0x9b5de5];
    auroraColors.forEach((col, i) => {
      const arc = new THREE.Mesh(
        new THREE.CylinderGeometry(42 + i * 4, 46 + i * 4, 8.5, 40, 1, true, 0, Math.PI * 1.15),
        new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      arc.position.y = 15 + i * 2.2;
      arc.rotation.y = i * 1.3;
      this.scene.add(arc);
      this.auroraMeshes.push(arc);
    });
  }

  private buildSnowGroundAndRink(): void {
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(46, 56),
      new THREE.MeshStandardMaterial({ color: 0xe3f1ff, roughness: 0.88 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.04;
    ground.receiveShadow = true;
    this.scene.add(ground);

    const { colorMap, roughnessMap } = createIceRinkTextures();
    const rink = new THREE.Mesh(
      new THREE.CircleGeometry(9.5, 72),
      new THREE.MeshPhysicalMaterial({
        map: colorMap,
        roughnessMap,
        roughness: 0.14,
        metalness: 0.04,
        clearcoat: 1.0,
        clearcoatRoughness: 0.07,
        reflectivity: 0.9,
      })
    );
    rink.rotation.x = -Math.PI / 2;
    rink.position.y = 0.01;
    rink.receiveShadow = true;
    this.scene.add(rink);

    const snowRim = new THREE.Mesh(
      new THREE.TorusGeometry(9.65, 0.28, 10, 64),
      new THREE.MeshStandardMaterial({ color: 0xf4f9ff, roughness: 0.72 })
    );
    snowRim.rotation.x = Math.PI / 2;
    snowRim.position.y = 0.05;
    snowRim.receiveShadow = true;
    this.scene.add(snowRim);
  }

  private buildWoodenFenceRails(): void {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6f4518, roughness: 0.85 });
    const bulbColors = [0xff595e, 0xffca3a, 0x8ac926, 0x1982c4];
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

      const col = bulbColors[i % bulbColors.length];
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.115, 10, 8),
        new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.85 })
      );
      bulb.position.set(mx, 0.9, mz);
      this.scene.add(bulb);
      this.garlandBulbs.push(bulb);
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
      new THREE.CylinderGeometry(1.0, 1.25, 0.45, 24),
      new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.4, metalness: 0.35 })
    );
    base.position.y = 0.22;
    base.receiveShadow = true;
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.46, 3.6, 24),
      new THREE.MeshStandardMaterial({ map: createCandyCaneTexture(), roughness: 0.35 })
    );
    pole.position.y = 1.9;
    pole.castShadow = true;
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.55, 0),
      new THREE.MeshStandardMaterial({
        color: 0xffd166,
        emissive: 0xffb703,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      })
    );
    star.position.y = 4.05;
    this.centerPoleRoot.add(base, pole, star);
    return star;
  }

  private buildSpinningBars(): {
    lowMat: THREE.MeshStandardMaterial;
    highMat: THREE.MeshStandardMaterial;
  } {
    this.scene.add(this.lowBarPivot);
    this.scene.add(this.highBarPivot);

    const lowMat = new THREE.MeshPhysicalMaterial({
      color: 0x00e5ff,
      emissive: 0x00b4d8,
      emissiveIntensity: 0.28,
      roughness: 0.18,
      clearcoat: 0.85,
    });
    const lowBar = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 9.1, 18), lowMat);
    lowBar.rotation.z = Math.PI / 2;
    lowBar.position.set(4.55, 0.36, 0);
    lowBar.castShadow = true;
    this.lowBarPivot.add(lowBar);

    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x90e0ef,
      emissiveIntensity: 0.45,
      roughness: 0.2,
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
      emissive: 0xd90429,
      emissiveIntensity: 0.22,
      roughness: 0.25,
      clearcoat: 0.7,
    });
    const highBar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 9.1, 18), highMat);
    highBar.rotation.z = Math.PI / 2;
    highBar.position.set(4.55, 1.48, 0);
    highBar.castShadow = true;
    this.highBarPivot.add(highBar);

    const garlandMat = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.75 });
    const bulbPalette = [0xffd166, 0x06d6a0, 0x3a86ff, 0xf15bb5];
    for (let x = 1.4; x <= 8.6; x += 1.2) {
      const tuft = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.075, 8, 12), garlandMat);
      tuft.rotation.y = Math.PI / 2;
      tuft.position.set(x, 1.48, 0);
      this.highBarPivot.add(tuft);

      const bCol = bulbPalette[Math.round(x) % bulbPalette.length];
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 10, 8),
        new THREE.MeshStandardMaterial({ color: bCol, emissive: bCol, emissiveIntensity: 0.85 })
      );
      bulb.position.set(x, 1.22, 0);
      this.highBarPivot.add(bulb);
      this.garlandBulbs.push(bulb);
    }

    return { lowMat, highMat };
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
      emissiveIntensity: 1.1,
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
    g.position.set(x, 0, z);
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

    g.position.set(x, 0, z);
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
    g.position.set(x, 0, z);
    g.rotation.y = Math.atan2(-x, -z);
    this.decorRoot.add(g);
  }

  private buildFallingSnow(): { points: THREE.Points; positions: Float32Array } {
    const count = 420;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 36;
      positions[i * 3 + 1] = Math.random() * 16;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 36;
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
