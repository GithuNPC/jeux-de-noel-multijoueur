import * as THREE from 'three';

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

function createIceRinkTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(256, 256, 25, 256, 256, 256);
  grad.addColorStop(0, '#e8f7ff');
  grad.addColorStop(0.65, '#bae6fd');
  grad.addColorStop(0.93, '#90e0ef');
  grad.addColorStop(1, '#ffffff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Anneau de piste des patineurs
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(256, 256, 165, 0, Math.PI * 2);
  ctx.stroke();

  // Traces de patins subtiles
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 36; i += 1) {
    const a = (i / 36) * Math.PI * 2;
    const r = 135 + (i % 5) * 14;
    ctx.beginPath();
    ctx.arc(256, 256, r, a, a + 0.45);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class RinkScene {
  public readonly scene = new THREE.Scene();
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer;

  private readonly lowBarPivot = new THREE.Group();
  private readonly highBarPivot = new THREE.Group();
  private readonly starMesh: THREE.Mesh;
  private readonly lowBarMat: THREE.MeshStandardMaterial;
  private readonly highBarMat: THREE.MeshStandardMaterial;
  private readonly garlandBulbs: THREE.Mesh[] = [];
  private readonly snowPoints: THREE.Points;
  private readonly snowPositions: Float32Array;
  private readonly bursts: BurstParticle[] = [];

  constructor(container: HTMLElement) {
    this.scene.background = new THREE.Color(0x07142b);
    this.scene.fog = new THREE.FogExp2(0x091936, 0.017);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 140);
    this.camera.position.set(0, 12.2, 18.6);
    this.camera.lookAt(0, 0.9, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    container.appendChild(this.renderer.domElement);

    this.setupLighting();
    this.buildSnowGroundAndRink();
    this.buildWoodenFence();
    this.starMesh = this.buildCandyCaneCenterPole();
    const bars = this.buildSpinningBars();
    this.lowBarMat = bars.lowMat;
    this.highBarMat = bars.highMat;
    this.buildWinterVillage();
    const snow = this.buildFallingSnow();
    this.snowPoints = snow.points;
    this.snowPositions = snow.positions;

    window.addEventListener('resize', () => this.handleResize(container));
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

    // Étoile centrale & alerte visuelle d'inversion
    this.starMesh.rotation.y = elapsedSec * 1.4;
    if (reverseWarningActive) {
      const pulse = (Math.sin(elapsedSec * 18) + 1) * 0.5;
      this.starMesh.scale.setScalar(1 + pulse * 0.4);
      this.lowBarMat.emissive.setHex(0xffbe0b);
      this.lowBarMat.emissiveIntensity = 0.25 + pulse * 0.65;
      this.highBarMat.emissive.setHex(0xffbe0b);
      this.highBarMat.emissiveIntensity = 0.25 + pulse * 0.65;
    } else {
      this.starMesh.scale.setScalar(1);
      this.lowBarMat.emissive.setHex(0x00b4d8);
      this.lowBarMat.emissiveIntensity = 0.25;
      this.highBarMat.emissive.setHex(0xd90429);
      this.highBarMat.emissiveIntensity = 0.2;
    }

    // Scintillement des guirlandes
    this.garlandBulbs.forEach((bulb, i) => {
      const mat = bulb.material as THREE.MeshStandardMaterial;
      const blink = (Math.sin(elapsedSec * 4 + i * 0.8) + 1) * 0.5;
      mat.emissiveIntensity = 0.4 + blink * 0.9;
    });

    // Chute de neige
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

    // Particules d'impact / confettis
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
    const hemi = new THREE.HemisphereLight(0xbde0fe, 0x1d3557, 1.05);
    this.scene.add(hemi);

    const moonLight = new THREE.DirectionalLight(0xe0f2fe, 1.55);
    moonLight.position.set(12, 22, 14);
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(2048, 2048);
    moonLight.shadow.camera.near = 2;
    moonLight.shadow.camera.far = 55;
    moonLight.shadow.camera.left = -16;
    moonLight.shadow.camera.right = 16;
    moonLight.shadow.camera.top = 16;
    moonLight.shadow.camera.bottom = -16;
    this.scene.add(moonLight);

    const centerGlow = new THREE.PointLight(0xffd166, 2.4, 22);
    centerGlow.position.set(0, 4.4, 0);
    this.scene.add(centerGlow);
  }

  private buildSnowGroundAndRink(): void {
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(42, 48),
      new THREE.MeshStandardMaterial({ color: 0xdfeeff, roughness: 0.9 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.04;
    ground.receiveShadow = true;
    this.scene.add(ground);

    const rink = new THREE.Mesh(
      new THREE.CircleGeometry(9.5, 64),
      new THREE.MeshStandardMaterial({
        map: createIceRinkTexture(),
        roughness: 0.16,
        metalness: 0.08,
      })
    );
    rink.rotation.x = -Math.PI / 2;
    rink.position.y = 0.01;
    rink.receiveShadow = true;
    this.scene.add(rink);
  }

  private buildWoodenFence(): void {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6f4518, roughness: 0.85 });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf8fbff, roughness: 0.7 });
    const bulbColors = [0xff595e, 0xffca3a, 0x8ac926, 0x1982c4];

    const postCount = 24;
    const radius = 9.85;
    const postGeo = new THREE.CylinderGeometry(0.16, 0.18, 1.05, 8);
    const capGeo = new THREE.SphereGeometry(0.2, 8, 8);

    for (let i = 0; i < postCount; i += 1) {
      const a = (i / postCount) * Math.PI * 2;
      const nextA = ((i + 1) / postCount) * Math.PI * 2;
      const x = Math.cos(a) * radius;
      const z = Math.sin(a) * radius;

      const post = new THREE.Mesh(postGeo, woodMat);
      post.position.set(x, 0.52, z);
      post.castShadow = true;
      this.scene.add(post);

      const snowCap = new THREE.Mesh(capGeo, snowMat);
      snowCap.scale.set(1, 0.55, 1);
      snowCap.position.set(x, 1.06, z);
      this.scene.add(snowCap);

      // Lisses entre deux poteaux
      const nx = Math.cos(nextA) * radius;
      const nz = Math.sin(nextA) * radius;
      const mx = (x + nx) / 2;
      const mz = (z + nz) / 2;
      const segLen = Math.hypot(nx - x, nz - z);
      const yaw = Math.atan2(nx - x, nz - z);

      for (const railY of [0.38, 0.78]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, segLen), woodMat);
        rail.position.set(mx, railY, mz);
        rail.rotation.y = yaw;
        rail.castShadow = true;
        this.scene.add(rail);
      }

      // Ampoule de guirlande entre poteaux
      const col = bulbColors[i % bulbColors.length];
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 8, 8),
        new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.75 })
      );
      bulb.position.set(mx, 0.9, mz);
      this.scene.add(bulb);
      this.garlandBulbs.push(bulb);
    }
  }

  private buildCandyCaneCenterPole(): THREE.Mesh {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.0, 1.25, 0.45, 24),
      new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.4, metalness: 0.35 })
    );
    base.position.y = 0.22;
    base.receiveShadow = true;
    this.scene.add(base);

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.46, 3.6, 24),
      new THREE.MeshStandardMaterial({ map: createCandyCaneTexture(), roughness: 0.35 })
    );
    pole.position.y = 1.9;
    pole.castShadow = true;
    this.scene.add(pole);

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
    this.scene.add(star);

    return star;
  }

  private buildSpinningBars(): {
    lowMat: THREE.MeshStandardMaterial;
    highMat: THREE.MeshStandardMaterial;
  } {
    this.scene.add(this.lowBarPivot);
    this.scene.add(this.highBarPivot);

    // Barre Basse (ras du sol -> SAUTER)
    const lowMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00b4d8,
      emissiveIntensity: 0.25,
      roughness: 0.25,
    });
    const lowBar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 9.1, 16), lowMat);
    lowBar.rotation.z = Math.PI / 2;
    lowBar.position.set(4.55, 0.36, 0);
    lowBar.castShadow = true;
    this.lowBarPivot.add(lowBar);

    const lowTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x90e0ef, emissiveIntensity: 0.5 })
    );
    lowTip.position.set(9.1, 0.36, 0);
    this.lowBarPivot.add(lowTip);

    // Barre Haute (hauteur de tête avec guirlandes -> SE BAISSER)
    const highMat = new THREE.MeshStandardMaterial({
      color: 0xe63946,
      emissive: 0xd90429,
      emissiveIntensity: 0.2,
      roughness: 0.35,
    });
    const highBar = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 9.1, 16), highMat);
    highBar.rotation.z = Math.PI / 2;
    highBar.position.set(4.55, 1.48, 0);
    highBar.castShadow = true;
    this.highBarPivot.add(highBar);

    // Guirlande verte + ampoules accrochées sur la barre haute
    const garlandMat = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.75 });
    const bulbPalette = [0xffd166, 0x06d6a0, 0x3a86ff, 0xf15bb5];
    for (let x = 1.4; x <= 8.6; x += 1.2) {
      const tuft = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.07, 8, 12), garlandMat);
      tuft.rotation.y = Math.PI / 2;
      tuft.position.set(x, 1.48, 0);
      this.highBarPivot.add(tuft);

      const bCol = bulbPalette[Math.round(x) % bulbPalette.length];
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 8, 8),
        new THREE.MeshStandardMaterial({ color: bCol, emissive: bCol, emissiveIntensity: 0.8 })
      );
      bulb.position.set(x, 1.24, 0);
      this.highBarPivot.add(bulb);
      this.garlandBulbs.push(bulb);
    }

    return { lowMat, highMat };
  }

  private buildWinterVillage(): void {
    const chaletAngles = [0.45, 1.75, 2.85, 4.15, 5.45];
    for (const a of chaletAngles) {
      this.addChalet(Math.cos(a) * 16.5, Math.sin(a) * 16.5, a + Math.PI);
    }

    for (let i = 0; i < 18; i += 1) {
      const a = (i / 18) * Math.PI * 2 + 0.14;
      const dist = 13.8 + (i % 3) * 2.1;
      this.addPineTree(Math.cos(a) * dist, Math.sin(a) * dist, 0.85 + (i % 3) * 0.25);
    }

    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2 + 0.78;
      this.addSnowman(Math.cos(a) * 12.6, Math.sin(a) * 12.6, a + Math.PI);
    }
  }

  private addChalet(x: number, z: number, rotY: number): void {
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
    g.add(cabin);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.55, 1.55, 4), snowRoof);
    roof.position.y = 2.8;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    g.add(roof);

    const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.08), winMat);
    w1.position.set(-0.7, 1.1, 1.31);
    const w2 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.08), winMat);
    w2.position.set(0.7, 1.1, 1.31);
    g.add(w1, w2);

    g.position.set(x, 0, z);
    g.rotation.y = Math.atan2(-x, -z) + (rotY * 0.01);
    this.scene.add(g);
  }

  private addPineTree(x: number, z: number, scale: number): void {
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
      g.add(cone);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.62 - tier * 0.12, 0.42, 9), snowMat);
      cap.position.y = 1.56 + tier * 0.78;
      g.add(cap);
    }

    g.position.set(x, 0, z);
    g.scale.setScalar(scale);
    this.scene.add(g);
  }

  private addSnowman(x: number, z: number, _rotY: number): void {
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
    const nose = new THREE.Mesh(
      new THREE.ConeGeometry(0.05, 0.22, 8),
      new THREE.MeshStandardMaterial({ color: 0xfb8500 })
    );
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 1.82, 0.32);
    g.add(b1, b2, b3, hat, nose);
    g.position.set(x, 0, z);
    g.rotation.y = Math.atan2(-x, -z);
    this.scene.add(g);
  }

  private buildFallingSnow(): { points: THREE.Points; positions: Float32Array } {
    const count = 340;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 34;
      positions[i * 3 + 1] = Math.random() * 16;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 34;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.18,
      transparent: true,
      opacity: 0.85,
    });
    const points = new THREE.Points(geo, mat);
    this.scene.add(points);
    return { points, positions };
  }
}
