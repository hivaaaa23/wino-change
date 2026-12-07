import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CharacterFallback, CharacterPose } from './CharacterFallback';
import { ProceduralWinoRig } from './ProceduralWino';
import { LightingMood, ModelTransformSettings, AgeProfile } from '../../types/settings';
import { modelStore } from '../../services/modelStore';

// Legacy 23 GLB pose catalog (kept exported for Settings pose pickers & custom GLB mapping)
export const MODEL_CATALOG: Record<string, string> = {
  '01_wave_hi': '01_wave_hi.glb',
  '02_shy': '02_shy.glb',
  '03_thinking': '03_thinking.glb',
  '04_salute': '04_salute.glb',
  '05_sleeping': '05_sleeping.glb',
  '06_reading': '06_reading.glb',
  '07_tablet_love': '07_tablet_love.glb',
  '08_card_close': '08_card_close.glb',
  '09_error_card': '09_error_card.glb',
  '10_star': '10_star.glb',
  '11_shield': '11_shield.glb',
  '12_studying': '12_studying.glb',
  '13_tablet_stats': '13_tablet_stats.glb',
  '14_backpack': '14_backpack.glb',
  '15_cute_cheeks': '15_cute_cheeks.glb',
  s2_01_idle_standing: 's2_01_idle_standing.glb',
  s2_02_hand_on_cheek: 's2_02_hand_on_cheek.glb',
  s2_03_reading_sitting: 's2_03_reading_sitting.glb',
  s2_04_jumping_excited: 's2_04_jumping_excited.glb',
  s2_05_lying_rest: 's2_05_lying_rest.glb',
  s2_06_sitting_hands_clasped: 's2_06_sitting_hands_clasped.glb',
  s2_07_sitting_hand_on_chin: 's2_07_sitting_hand_on_chin.glb',
  s2_08_sitting_relaxed: 's2_08_sitting_relaxed.glb',
};

export const POSE_TO_GLB_MAP: Record<CharacterPose, string[]> = {
  idle: ['s2_01_idle_standing.glb', '01_wave_hi.glb', 'character.glb'],
  wave: ['01_wave_hi.glb', 's2_01_idle_standing.glb', 'character.glb'],
  star: ['10_star.glb', 's2_04_jumping_excited.glb', 'character.glb'],
  cheer: ['s2_04_jumping_excited.glb', '10_star.glb', 'character.glb'],
  shy: ['02_shy.glb', 's2_02_hand_on_cheek.glb', 'character.glb'],
  thinking: ['03_thinking.glb', 's2_07_sitting_hand_on_chin.glb', 'character.glb'],
  sitting_hands_clasped: ['s2_06_sitting_hands_clasped.glb', 's2_08_sitting_relaxed.glb', 'character.glb'],
  study: ['12_studying.glb', '06_reading.glb', 'character.glb'],
  reading: ['06_reading.glb', 's2_03_reading_sitting.glb', 'character.glb'],
  drink: ['10_star.glb', '07_tablet_love.glb', 'character.glb'],
  tablet_love: ['07_tablet_love.glb', '15_cute_cheeks.glb', 'character.glb'],
  sleep: ['05_sleeping.glb', 's2_05_lying_rest.glb', 'character.glb'],
  yalda: ['s2_04_jumping_excited.glb', '10_star.glb', 'character.glb'],
  nowruz: ['s2_04_jumping_excited.glb', '10_star.glb', 'character.glb'],
  festive: ['s2_04_jumping_excited.glb', '10_star.glb', 'character.glb'],
};

// Distinct 3-point lighting moods: studio rim spotlight, sunlit daylight, cozy warm desk lamp, moonlit night
const LIGHTING_PRESETS: Record<
  LightingMood,
  {
    hemiSky: number;
    hemiGround: number;
    hemi: number;
    keyColor: number;
    keyInt: number;
    keyPos: [number, number, number];
    fillColor: number;
    fillInt: number;
    fillPos: [number, number, number];
    rimColor: number;
    rimInt: number;
    rimPos: [number, number, number];
    envInt: number;
    exposure: number;
  }
> = {
  studio: {
    hemiSky: 0xdce8f8,
    hemiGround: 0x0b1220,
    hemi: 0.34,
    keyColor: 0xffffff,
    keyInt: 1.65,
    keyPos: [-2.2, 3.8, 2.1],
    fillColor: 0x9ec5fe,
    fillInt: 0.28,
    fillPos: [3.2, 1.0, 0.8],
    rimColor: 0x60a5fa,
    rimInt: 1.95,
    rimPos: [1.6, 2.4, -2.9],
    envInt: 0.24,
    exposure: 1.04,
  },
  daylight: {
    hemiSky: 0xf0f9ff,
    hemiGround: 0x475569,
    hemi: 1.08,
    keyColor: 0xfffbeb,
    keyInt: 1.38,
    keyPos: [2.4, 4.6, 2.6],
    fillColor: 0xbae6fd,
    fillInt: 0.68,
    fillPos: [-2.8, 2.2, 1.6],
    rimColor: 0xe0f2fe,
    rimInt: 0.85,
    rimPos: [0.0, 2.8, -3.0],
    envInt: 0.92,
    exposure: 1.08,
  },
  warm: {
    hemiSky: 0xfef08a,
    hemiGround: 0x451a03,
    hemi: 0.56,
    keyColor: 0xffb74d,
    keyInt: 1.52,
    keyPos: [-2.8, 2.8, 2.2],
    fillColor: 0xfda4af,
    fillInt: 0.5,
    fillPos: [2.8, 1.2, 1.4],
    rimColor: 0xf59e0b,
    rimInt: 1.45,
    rimPos: [0.6, 2.4, -3.0],
    envInt: 0.44,
    exposure: 1.02,
  },
  night: {
    hemiSky: 0x6366f1,
    hemiGround: 0x050814,
    hemi: 0.32,
    keyColor: 0x93c5fd,
    keyInt: 0.88,
    keyPos: [1.8, 3.6, 1.8],
    fillColor: 0x4338ca,
    fillInt: 0.34,
    fillPos: [-2.6, 1.2, 1.0],
    rimColor: 0x38bdf8,
    rimInt: 2.05,
    rimPos: [-1.5, 2.4, -2.8],
    envInt: 0.2,
    exposure: 0.88,
  },
};

const EYE_OR_FACE_REGEX =
  /eye|iris|pupil|sclera|cornea|eyelash|lash|lid|brow|visor|face|screen|display|mouth|smile|cheek|blush|lens|eyeball|ocular|retina|glow_face/i;

function isEyeOrFaceMesh(mesh: THREE.Object3D, root: THREE.Object3D): boolean {
  let curr: THREE.Object3D | null = mesh;
  while (curr && curr !== root) {
    if (curr.name && EYE_OR_FACE_REGEX.test(curr.name)) return true;
    curr = curr.parent;
  }
  return false;
}

function buildVisorProtectionMask(sourceTex: THREE.Texture): THREE.DataTexture | null {
  try {
    const img = sourceTex.image as
      | HTMLImageElement
      | HTMLCanvasElement
      | ImageBitmap
      | OffscreenCanvas
      | undefined;
    if (!img) return null;

    const SIZE = 128;
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.drawImage(img as CanvasImageSource, 0, 0, SIZE, SIZE);
    const data = ctx.getImageData(0, 0, SIZE, SIZE).data;

    const isDarkVisor = new Uint8Array(SIZE * SIZE);
    const isOpaque = new Uint8Array(SIZE * SIZE);

    for (let i = 0; i < SIZE * SIZE; i++) {
      const r = data[i * 4];
      const g = data[i * 4 + 1];
      const b = data[i * 4 + 2];
      const a = data[i * 4 + 3];
      if (a > 24) isOpaque[i] = 1;
      const mx = Math.max(r, g, b);
      const mn = Math.min(r, g, b);
      if (a > 120 && mx <= 78 && r <= 56 && mx - mn <= 48) {
        isDarkVisor[i] = 1;
      }
    }

    const rawProtect = new Uint8Array(SIZE * SIZE);
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ];
    const MAX_RAY = 18;

    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const idx = y * SIZE + x;
        if (!isOpaque[idx]) continue;
        if (isDarkVisor[idx]) {
          rawProtect[idx] = 1;
          continue;
        }
        let hits = 0;
        for (let d = 0; d < dirs.length; d++) {
          const dx = dirs[d][0];
          const dy = dirs[d][1];
          for (let step = 1; step <= MAX_RAY; step++) {
            const nx = x + dx * step;
            const ny = y + dy * step;
            if (nx < 0 || nx >= SIZE || ny < 0 || ny >= SIZE) break;
            const nIdx = ny * SIZE + nx;
            if (!isOpaque[nIdx]) break;
            if (isDarkVisor[nIdx]) {
              hits++;
              break;
            }
          }
        }
        if (hits >= 6) {
          rawProtect[idx] = 1;
        }
      }
    }

    const dilated = new Uint8Array(SIZE * SIZE);
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        let on = 0;
        for (let oy = -2; oy <= 2 && !on; oy++) {
          const ny = y + oy;
          if (ny < 0 || ny >= SIZE) continue;
          for (let ox = -2; ox <= 2; ox++) {
            const nx = x + ox;
            if (nx >= 0 && nx < SIZE && rawProtect[ny * SIZE + nx]) {
              on = 1;
              break;
            }
          }
        }
        dilated[y * SIZE + x] = on;
      }
    }

    const maskBytes = new Uint8Array(SIZE * SIZE * 4);
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        let sum = 0;
        let cnt = 0;
        for (let oy = -1; oy <= 1; oy++) {
          const ny = y + oy;
          if (ny < 0 || ny >= SIZE) continue;
          for (let ox = -1; ox <= 1; ox++) {
            const nx = x + ox;
            if (nx >= 0 && nx < SIZE) {
              sum += dilated[ny * SIZE + nx];
              cnt++;
            }
          }
        }
        const val = Math.round((sum / Math.max(1, cnt)) * 255);
        const o = (y * SIZE + x) * 4;
        maskBytes[o] = val;
        maskBytes[o + 1] = val;
        maskBytes[o + 2] = val;
        maskBytes[o + 3] = 255;
      }
    }

    const maskTex = new THREE.DataTexture(maskBytes, SIZE, SIZE, THREE.RGBAFormat);
    maskTex.flipY = sourceTex.flipY;
    maskTex.wrapS = sourceTex.wrapS;
    maskTex.wrapT = sourceTex.wrapT;
    maskTex.minFilter = THREE.LinearFilter;
    maskTex.magFilter = THREE.LinearFilter;
    maskTex.needsUpdate = true;
    return maskTex;
  } catch {
    return null;
  }
}

const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
})();

interface CharacterViewportProps {
  pose: CharacterPose;
  scale?: number;
  lightingMood?: LightingMood;
  followCursor?: boolean;
  modelTransforms?: ModelTransformSettings;
  customModelAssignments?: Record<string, { modelId: string; fileName: string }>;
  auraColor?: string;
  onClick?: () => void;
  onDoubleClick?: () => void;
  isQuietMode?: boolean;
  isTypingActive?: boolean;
  hueDeg?: number;
  ageProfile?: AgeProfile;
  energyState?: 'fresh' | 'focused' | 'fatigued' | 'late-night';
  accessories?: string[];
}

export const CharacterViewport: React.FC<CharacterViewportProps> = ({
  pose,
  scale = 1.0,
  lightingMood = 'studio',
  followCursor = true,
  modelTransforms = { rotationY: 0, zoomMultiplier: 1.0, brightness: 1.0 },
  customModelAssignments = {},
  auraColor = 'rgba(65, 90, 119, 0.32)',
  onClick,
  onDoubleClick,
  isQuietMode = false,
  isTypingActive = false,
  hueDeg = 0,
  ageProfile = 'student',
  energyState = 'fresh',
  accessories = [],
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [customModelUrl, setCustomModelUrl] = useState<string | null>(null);
  const [webGlFailed, setWebGlFailed] = useState<boolean>(false);

  // Live reactive refs so pose/hue/lighting changes animate smoothly without tearing down WebGL
  const poseRef = useRef<CharacterPose>(pose);
  const quietRef = useRef<boolean>(isQuietMode);
  const typingRef = useRef<boolean>(isTypingActive);
  const hueDegRef = useRef<number>(hueDeg);
  const ageProfileRef = useRef<AgeProfile>(ageProfile);
  const accessoriesRef = useRef<string[]>(accessories);
  const energyStateRef = useRef<'fresh' | 'focused' | 'fatigued' | 'late-night'>(energyState);
  const followCursorRef = useRef<boolean>(followCursor);
  const lightingRef = useRef<LightingMood>(lightingMood);
  const transformsRef = useRef<ModelTransformSettings>(modelTransforms);
  const mouseTargetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const scaleRef = useRef<number>(scale);

  poseRef.current = pose;
  quietRef.current = isQuietMode;
  typingRef.current = isTypingActive;
  hueDegRef.current = hueDeg;
  ageProfileRef.current = ageProfile;
  energyStateRef.current = energyState;
  accessoriesRef.current = accessories;
  followCursorRef.current = followCursor;
  lightingRef.current = lightingMood;
  transformsRef.current = modelTransforms;
  scaleRef.current = scale;

  const rendererHandleRef = useRef<{
    renderer: THREE.WebGLRenderer;
    camera: THREE.PerspectiveCamera;
  } | null>(null);

  // Track cursor coordinates smoothly for 3D look-at
  useEffect(() => {
    if (!followCursor || isQuietMode) {
      mouseTargetRef.current = { x: 0, y: 0 };
      return;
    }

    const handleMove = (e: MouseEvent) => {
      mouseTargetRef.current = {
        x: (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 0.42,
        y: (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 0.22,
      };
    };

    const handleLeave = () => {
      mouseTargetRef.current = { x: 0, y: 0 };
    };

    window.addEventListener('mousemove', handleMove, { passive: true });
    window.addEventListener('mouseleave', handleLeave, { passive: true });
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseleave', handleLeave);
    };
  }, [followCursor, isQuietMode]);

  // Check if the user explicitly assigned a custom uploaded GLB for this pose or default
  useEffect(() => {
    let cancelled = false;
    async function checkCustomModel() {
      const assigned = customModelAssignments[pose] || customModelAssignments['default'];
      if (assigned?.modelId) {
        try {
          const blobUrl = await modelStore.getModelBlobUrl(assigned.modelId);
          if (blobUrl && !cancelled) {
            setCustomModelUrl(blobUrl);
            return;
          }
        } catch {
          // fall back to procedural 3D Wino
        }
      }
      if (!cancelled) {
        setCustomModelUrl(null);
      }
    }
    checkCustomModel();
    return () => {
      cancelled = true;
    };
  }, [pose, customModelAssignments]);

  // Resize existing persistent WebGL canvas smoothly when user adjusts characterScale
  useEffect(() => {
    const handle = rendererHandleRef.current;
    if (!handle || !mountRef.current) return;
    const width = Math.round(224 * scale);
    const height = Math.round(248 * scale);
    handle.camera.aspect = width / Math.max(1, height);
    handle.camera.updateProjectionMatrix();
    handle.renderer.setSize(width, height);
  }, [scale]);

  // Initialize persistent Three.js WebGLRenderer & scene ONCE (only swaps inner mesh when customModelUrl changes)
  const swapModelRef = useRef<((url: string | null) => void) | null>(null);

  useEffect(() => {
    if (swapModelRef.current) {
      swapModelRef.current(customModelUrl);
    }
  }, [customModelUrl]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.round(224 * scaleRef.current);
    const height = Math.round(248 * scaleRef.current);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !isSoftwareGl,
        powerPreference: 'default',
      });
    } catch {
      setWebGlFailed(true);
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, width / Math.max(1, height), 0.1, 100);
    camera.position.set(0, 0.22, 3.55);
    camera.lookAt(0, 0.14, 0);

    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebGlFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    rendererHandleRef.current = { renderer, camera };

    let envTexture: THREE.Texture | null = null;
    try {
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTexture;
      pmremGenerator.dispose();
    } catch {
      envTexture = null;
    }

    // Soft off-axis studio lighting rig (avoids direct harsh frontal glare on visor & hood)
    const hemiLight = new THREE.HemisphereLight(0xeaf1f8, 0x1b263b, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xf8fafc, 0.95);
    keyLight.position.set(-2.6, 4.2, 1.3);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbe6f2, 0.44);
    fillLight.position.set(3.0, 1.4, 0.8);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x7b98b8, 0.75);
    rimLight.position.set(0.2, 2.5, -3.4);
    scene.add(rimLight);

    // Master character pivot
    const pivot = new THREE.Group();
    scene.add(pivot);

    // Default ultra-lightweight procedural 3D Wino (<50 KB, instant load, zero external files)
    let proceduralRig: ProceduralWinoRig;
    try {
      const maxAniso = renderer.capabilities.getMaxAnisotropy?.() || 4;
      proceduralRig = new ProceduralWinoRig(maxAniso);
      pivot.add(proceduralRig.root);
    } catch {
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      if (container.contains(renderer.domElement)) container.removeChild(renderer.domElement);
      envTexture?.dispose();
      renderer.dispose();
      setWebGlFailed(true);
      return;
    }

    // Optional custom GLB holder (used only when user uploads/assigns a custom .glb)
    let customRoot: THREE.Object3D | null = null;
    let customMixer: THREE.AnimationMixer | null = null;
    let customBaseScale = 1;
    let customHueUniforms: Array<{ value: number }> = [];
    let customMaskTextures: THREE.DataTexture[] = [];
    let dracoLoader: DRACOLoader | null = null;
    let gltfLoader: GLTFLoader | null = null;
    let loadSeq = 0;

    const cleanupCustomGlb = () => {
      if (customMixer) {
        customMixer.stopAllAction();
        if (customRoot) customMixer.uncacheRoot(customRoot);
        customMixer = null;
      }
      if (customRoot) {
        pivot.remove(customRoot);
        customRoot.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.geometry?.dispose();
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            mats.forEach((mat) => mat?.dispose());
          }
        });
        customRoot = null;
      }
      customMaskTextures.forEach((t) => t.dispose());
      customMaskTextures = [];
      customHueUniforms = [];
    };

    const loadOrUseProcedural = (url: string | null) => {
      const seq = ++loadSeq;
      cleanupCustomGlb();

      if (!url) {
        proceduralRig.root.visible = true;
        return;
      }

      if (!dracoLoader) {
        dracoLoader = new DRACOLoader();
        dracoLoader.setDecoderPath('./draco/');
      }
      if (!gltfLoader) {
        gltfLoader = new GLTFLoader();
        gltfLoader.setDRACOLoader(dracoLoader);
      }

      gltfLoader.load(
        url,
        (gltf: GLTF) => {
          if (disposed || seq !== loadSeq) return;
          const loadedMesh = gltf.scene;
          const box = new THREE.Box3().setFromObject(loadedMesh, true);
          const center = box.getCenter(new THREE.Vector3());
          const size = box.getSize(new THREE.Vector3());
          if (!Number.isFinite(size.length()) || size.length() < 0.001) {
            proceduralRig.root.visible = true;
            return;
          }
          const maxDim = Math.max(size.x, size.y, size.z) || 1;
          customBaseScale = 1.38 / maxDim;
          loadedMesh.scale.setScalar(customBaseScale);
          loadedMesh.position.set(
            -center.x * customBaseScale,
            -center.y * customBaseScale,
            -center.z * customBaseScale
          );

          const eyeMeshMaterials = new Set<THREE.Material>();
          const bodyMeshList: THREE.Mesh[] = [];
          loadedMesh.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            if (!mesh.isMesh || !mesh.material) return;
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            mats.forEach((m) => {
              const std = m as THREE.MeshStandardMaterial;
              if (std && typeof std.envMapIntensity === 'number') {
                std.envMapIntensity = Math.min(std.envMapIntensity, 0.42);
              }
            });
            if (isEyeOrFaceMesh(mesh, loadedMesh)) {
              mats.forEach((m) => m && eyeMeshMaterials.add(m));
            } else {
              bodyMeshList.push(mesh);
            }
          });

          const patchedMaterials = new Set<THREE.Material>();
          const maskCache = new Map<THREE.Texture, THREE.DataTexture | null>();

          bodyMeshList.forEach((mesh) => {
            const origMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            let didCloneArray = false;
            const nextMats = origMats.map((rawMat) => {
              if (!rawMat) return rawMat;
              if (rawMat.name && EYE_OR_FACE_REGEX.test(rawMat.name)) return rawMat;

              let mat = rawMat;
              if (eyeMeshMaterials.has(rawMat)) {
                mat = rawMat.clone();
                didCloneArray = true;
              }
              if (patchedMaterials.has(mat)) return mat;
              patchedMaterials.add(mat);

              const stdMat = mat as THREE.MeshStandardMaterial;
              let visorMask: THREE.DataTexture | null = null;
              if (stdMat.map) {
                if (!maskCache.has(stdMat.map)) {
                  const built = buildVisorProtectionMask(stdMat.map);
                  maskCache.set(stdMat.map, built);
                  if (built) customMaskTextures.push(built);
                }
                visorMask = maskCache.get(stdMat.map) || null;
              }

              const uHue = { value: ((hueDegRef.current || 0) * Math.PI) / 180 };
              const uHasMask = { value: visorMask ? 1.0 : 0.0 };
              const uMaskTex = { value: visorMask };
              customHueUniforms.push(uHue);

              const prevCacheKey = mat.customProgramCacheKey?.bind(mat);
              mat.customProgramCacheKey = () =>
                (prevCacheKey ? prevCacheKey() + ':' : '') +
                (visorMask ? 'wino-hue-v3-mask' : 'wino-hue-v3-nomask');

              const prevOnBefore = mat.onBeforeCompile?.bind(mat);
              mat.onBeforeCompile = (shader, rdr) => {
                if (prevOnBefore) prevOnBefore(shader, rdr);
                shader.uniforms.uWinoHueShift = uHue;
                shader.uniforms.uWinoHasVisorMask = uHasMask;
                if (visorMask) {
                  shader.uniforms.uWinoVisorMask = uMaskTex;
                }
                shader.fragmentShader = shader.fragmentShader
                  .replace(
                    '#include <common>',
                    `#include <common>
uniform float uWinoHueShift;
uniform float uWinoHasVisorMask;
${visorMask ? 'uniform sampler2D uWinoVisorMask;' : ''}
vec3 winoHueRotate(vec3 col, float angle) {
  const vec3 k = vec3(0.57735026919, 0.57735026919, 0.57735026919);
  float c = cos(angle);
  return clamp(col * c + cross(k, col) * sin(angle) + k * dot(k, col) * (1.0 - c), 0.0, 1.0);
}`
                  )
                  .replace(
                    '#include <color_fragment>',
                    `#include <color_fragment>
float cmax = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
vec3 srgbCol = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(1.0 / 2.2));
cmax = max(srgbCol.r, max(srgbCol.g, srgbCol.b));
float cmin = min(srgbCol.r, min(srgbCol.g, srgbCol.b));
float satWeight = smoothstep(0.035, 0.12, cmax - cmin);
float visorProtect = 0.0;
${
  visorMask
    ? `#ifdef USE_MAP
if (uWinoHasVisorMask > 0.5) {
  visorProtect = texture2D(uWinoVisorMask, vMapUv).r;
}
#endif`
    : ''
}
float coatMask = satWeight * (1.0 - visorProtect);
float luma = dot(srgbCol, vec3(0.299, 0.587, 0.114));
vec3 vividColor = clamp(mix(vec3(luma), srgbCol, 2.05) * 0.86, 0.0, 1.0);
srgbCol = mix(srgbCol, vividColor, coatMask);
float effectiveAngle = uWinoHueShift * coatMask;
if (abs(effectiveAngle) > 0.001) {
  srgbCol = winoHueRotate(srgbCol, effectiveAngle);
}
diffuseColor.rgb = pow(max(srgbCol, vec3(0.0)), vec3(2.2));`
                  );
              };
              mat.needsUpdate = true;
              return mat;
            });

            if (didCloneArray) {
              mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
            }
          });

          if (gltf.animations && gltf.animations.length > 0) {
            customMixer = new THREE.AnimationMixer(loadedMesh);
            const clip =
              gltf.animations.find((a) => a.name.toLowerCase().includes(poseRef.current)) ||
              gltf.animations[0];
            customMixer.clipAction(clip).play();
          }

          customRoot = loadedMesh;
          proceduralRig.root.visible = false;
          pivot.add(loadedMesh);
        },
        undefined,
        () => {
          if (!disposed) {
            proceduralRig.root.visible = true;
          }
        }
      );
    };

    swapModelRef.current = loadOrUseProcedural;
    loadOrUseProcedural(customModelUrl);

    if (!isSoftwareGl) {
      try {
        renderer.compile(scene, camera);
      } catch {
        // non-fatal precompile error; render loop will still attempt drawing
      }
    }

    const clock = new THREE.Clock();
    let reqId = 0;
    let timeoutId = 0;
    let disposed = false;
    let paused = typeof document !== 'undefined' ? document.hidden : false;
    let lastDrawMs = 0;

    const onDocVisibility = () => {
      paused = document.hidden;
      if (!paused) clock.getDelta();
    };
    document.addEventListener('visibilitychange', onDocVisibility);
    const unsubWinVisible = window.novaDesktop?.onVisibilityChanged?.((visible) => {
      paused = !visible;
      if (visible) clock.getDelta();
    });

    function afterDraw(cb: () => void) {
      try {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          timeoutId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            timeoutId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            timeoutId = window.setTimeout(cb, 80);
          }
        };
        timeoutId = window.setTimeout(poll, 5);
      } catch {
        timeoutId = window.setTimeout(cb, 80);
      }
    }

    const stepScene = () => {
      const delta = Math.min(clock.getDelta(), 0.08);
      const t = clock.getElapsedTime();

      const lCfg = LIGHTING_PRESETS[lightingRef.current] || LIGHTING_PRESETS.studio;
      const bright = transformsRef.current.brightness || 1.0;
      hemiLight.color.setHex(lCfg.hemiSky);
      hemiLight.groundColor.setHex(lCfg.hemiGround);
      hemiLight.intensity = lCfg.hemi * bright;
      keyLight.color.setHex(lCfg.keyColor);
      keyLight.intensity = lCfg.keyInt * bright;
      keyLight.position.set(...lCfg.keyPos);
      fillLight.color.setHex(lCfg.fillColor);
      fillLight.intensity = lCfg.fillInt * bright;
      fillLight.position.set(...lCfg.fillPos);
      rimLight.color.setHex(lCfg.rimColor);
      rimLight.intensity = lCfg.rimInt * bright;
      rimLight.position.set(...lCfg.rimPos);
      if ('environmentIntensity' in scene) {
        (scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity = lCfg.envInt;
      }
      renderer.toneMappingExposure = lCfg.exposure * Math.min(1.35, Math.max(0.65, bright));

      const hueDegNow = hueDegRef.current || 0;
      const activePose = poseRef.current;
      const quiet = quietRef.current;
      const typing = typingRef.current && !quiet && activePose !== 'sleep';
      const lookX = followCursorRef.current && !quiet ? mouseTargetRef.current.x : 0;
      const lookY = followCursorRef.current && !quiet ? mouseTargetRef.current.y : 0;
      const baseRotY = ((transformsRef.current.rotationY || 0) * Math.PI) / 180;
      const zoomMult = Math.min(transformsRef.current.zoomMultiplier || 1.0, 1.3);

      pivot.rotation.y = THREE.MathUtils.damp(pivot.rotation.y, baseRotY + lookX * 0.58, 6, delta);
      pivot.rotation.x = THREE.MathUtils.damp(pivot.rotation.x, lookY * 0.32, 6, delta);
      pivot.scale.setScalar(zoomMult);

      if (customRoot) {
        const hueRad = (hueDegNow * Math.PI) / 180;
        for (let i = 0; i < customHueUniforms.length; i++) {
          customHueUniforms[i].value = hueRad;
        }
        if (customMixer) {
          customMixer.update(delta);
        }
        pivot.position.y = Math.sin(t * (quiet ? 1.2 : 2.1)) * (quiet ? 0.015 : 0.045);
      } else {
        pivot.position.y = 0;
        proceduralRig.update({
          delta,
          elapsed: t,
          pose: activePose,
          quiet,
          typing,
          hueDeg: hueDegNow,
          lookX,
          lookY,
          ageProfile: ageProfileRef.current,
          energyState: energyStateRef.current,
          accessories: accessoriesRef.current,
        });
      }

      renderer.render(scene, camera);
    };

    const tick = () => {
      if (disposed) return;

      if (paused) {
        timeoutId = window.setTimeout(tick, 220);
        return;
      }

      if (isSoftwareGl) {
        stepScene();
        afterDraw(tick);
        return;
      }

      reqId = requestAnimationFrame(tick);
      const nowMs = performance.now();
      // Adaptive CPU-friendly frame cap: ~24fps when awake (smooth blinks, waves & star glow), ~15fps in sleep/quiet
      const activeAnim =
        typingRef.current || (!quietRef.current && poseRef.current !== 'sleep');
      const minInterval = activeAnim ? 42 : 68;
      if (nowMs - lastDrawMs < minInterval) return;
      lastDrawMs = nowMs;
      stepScene();
    };

    if (isSoftwareGl) {
      stepScene();
      afterDraw(tick);
    } else {
      reqId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      swapModelRef.current = null;
      rendererHandleRef.current = null;
      cancelAnimationFrame(reqId);
      clearTimeout(timeoutId);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      document.removeEventListener('visibilitychange', onDocVisibility);
      if (unsubWinVisible) unsubWinVisible();
      cleanupCustomGlb();
      proceduralRig.dispose();
      envTexture?.dispose();
      dracoLoader?.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webGlFailed) {
    return (
      <CharacterFallback
        pose={pose}
        scale={scale * (modelTransforms.zoomMultiplier || 1.0)}
        brightness={modelTransforms.brightness || 1.0}
        rotationY={modelTransforms.rotationY || 0}
        followCursor={followCursor}
        auraColor={auraColor}
        onClick={onClick}
        onDoubleClick={onDoubleClick}
        isQuietMode={isQuietMode}
        isTypingActive={isTypingActive}
        hueDeg={hueDeg}
        ageProfile={ageProfile}
      />
    );
  }

  const studioAuraStyle: React.CSSProperties | undefined =
    lightingMood === 'studio'
      ? {
          background:
            'radial-gradient(ellipse 68% 62% at 50% 48%, rgba(96, 165, 250, 0.22) 0%, rgba(15, 23, 42, 0.14) 48%, rgba(0, 0, 0, 0) 76%)',
        }
      : lightingMood === 'warm'
        ? {
            background:
              'radial-gradient(ellipse 65% 60% at 50% 52%, rgba(251, 191, 36, 0.2) 0%, rgba(245, 158, 11, 0.07) 48%, rgba(0, 0, 0, 0) 75%)',
          }
        : lightingMood === 'night'
          ? {
              background:
                'radial-gradient(ellipse 65% 60% at 50% 48%, rgba(56, 189, 248, 0.18) 0%, rgba(49, 46, 129, 0.14) 46%, rgba(0, 0, 0, 0) 75%)',
            }
          : undefined;

  return (
    <div
      className="relative cursor-pointer select-none flex items-center justify-center rounded-full transition-all duration-300"
      style={{
        width: `${Math.round(224 * scale)}px`,
        height: `${Math.round(248 * scale)}px`,
        ...studioAuraStyle,
      }}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
    >
      <div ref={mountRef} className="w-full h-full" />
    </div>
  );
};
