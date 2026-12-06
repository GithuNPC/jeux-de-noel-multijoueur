import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { normalizeAvatarConfig, type AvatarConfig, type CharacterId } from '../shared/types';

export type DecorModelKey =
  | 'chalet'
  | 'pine_tree'
  | 'snowman_prop'
  | 'candy_pole'
  | 'fence_post'
  | 'lamppost'
  | 'gift_cluster';

export interface HostModelLibrary {
  decor: Partial<Record<DecorModelKey, THREE.Group>>;
  avatars: Partial<Record<CharacterId, THREE.Group>>;
}

const DECOR_PATHS: Record<DecorModelKey, string> = {
  chalet: '/models/chalet.glb',
  pine_tree: '/models/pine_tree.glb',
  snowman_prop: '/models/snowman_prop.glb',
  candy_pole: '/models/candy_pole.glb',
  fence_post: '/models/fence_post.glb',
  lamppost: '/models/lamppost.glb',
  gift_cluster: '/models/gift_cluster.glb',
};

const AVATAR_PATHS: Record<CharacterId, string> = {
  elf: '/models/avatar_elf.glb',
  santa: '/models/avatar_santa.glb',
  reindeer: '/models/avatar_reindeer.glb',
  gingerbread: '/models/avatar_gingerbread.glb',
  snowman: '/models/avatar_snowman.glb',
  penguin: '/models/avatar_penguin.glb',
};

function prepareShadowTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });
}

async function loadGlb(loader: GLTFLoader, url: string): Promise<THREE.Group> {
  const gltf = await loader.loadAsync(url);
  prepareShadowTree(gltf.scene);
  return gltf.scene;
}

export async function loadHostModels(): Promise<HostModelLibrary> {
  const loader = new GLTFLoader();
  const lib: HostModelLibrary = { decor: {}, avatars: {} };

  const decorEntries = (Object.entries(DECOR_PATHS) as [DecorModelKey, string][]).map(
    async ([key, url]) => {
      try {
        lib.decor[key] = await loadGlb(loader, url);
      } catch (err) {
        console.warn(`[Models] Échec chargement ${url}`, err);
      }
    }
  );

  const avatarEntries = (Object.entries(AVATAR_PATHS) as [CharacterId, string][]).map(
    async ([charId, url]) => {
      try {
        lib.avatars[charId] = await loadGlb(loader, url);
      } catch (err) {
        console.warn(`[Models] Échec chargement ${url}`, err);
      }
    }
  );

  await Promise.all([...decorEntries, ...avatarEntries]);
  return lib;
}

export function cloneDecorModel(lib: HostModelLibrary, key: DecorModelKey): THREE.Group | null {
  const src = lib.decor[key];
  if (!src) return null;
  const clone = src.clone(true);
  prepareShadowTree(clone);
  return clone;
}

export interface ClonedAvatarRig {
  root: THREE.Group;
  leftArm: THREE.Object3D | null;
  rightArm: THREE.Object3D | null;
}

export function cloneAvatarModel(
  lib: HostModelLibrary,
  rawAvatar: AvatarConfig
): ClonedAvatarRig | null {
  const avatar = normalizeAvatarConfig(rawAvatar);
  const src = lib.avatars[avatar.character];
  if (!src) return null;

  const clone = src.clone(true);
  const hatColor = new THREE.Color(avatar.hatColor);
  const scarfColor = new THREE.Color(avatar.scarfColor);
  const outfitColor = new THREE.Color(avatar.outfitColor);
  const clonedMats = new Map<THREE.Material, THREE.Material>();

  const showClassicHat = avatar.hatStyle === 'classic';

  clone.traverse((obj) => {
    if (obj.name.startsWith('Hat_')) {
      obj.visible = showClassicHat;
    }

    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      const remapMat = (mat: THREE.Material): THREE.Material => {
        const isDynamic =
          mat.name === 'Mat_Hat' || mat.name === 'Mat_Scarf' || mat.name === 'Mat_Outfit';
        if (isDynamic) {
          let copy = clonedMats.get(mat);
          if (!copy) {
            copy = mat.clone();
            const std = copy as THREE.MeshStandardMaterial;
            if (std.color) {
              if (mat.name === 'Mat_Hat') std.color.copy(hatColor);
              else if (mat.name === 'Mat_Scarf') std.color.copy(scarfColor);
              else std.color.copy(outfitColor);
            }
            clonedMats.set(mat, copy);
          }
          return copy;
        }
        return mat;
      };

      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map(remapMat);
      } else if (mesh.material) {
        mesh.material = remapMat(mesh.material);
      }
    }
  });

  const leftArm = clone.getObjectByName('Arm_L') ?? null;
  const rightArm = clone.getObjectByName('Arm_R') ?? null;

  return { root: clone, leftArm, rightArm };
}
