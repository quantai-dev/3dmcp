import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { v4 as uuidv4 } from 'uuid';
import type {
  Vector3,
  Transform,
  Material,
  Light,
  CameraConfig,
  PrimitiveConfig,
  SceneNode,
  SceneSnapshot,
  AnimationState,
  VertexData,
} from './types.js';

// Headless Three.js setup
const createHeadlessRenderer = () => {
  // For server-side rendering, we use a minimal context
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000);
  return { scene, camera };
};

interface KeyframeTrack {
  times: number[];
  values: Vector3[];
}

interface PropertyAnimation {
  objectId: string;
  tracks: {
    position?: KeyframeTrack;
    rotation?: KeyframeTrack;
    scale?: KeyframeTrack;
  };
  duration: number;
  loop: boolean;
  speed: number;
  currentTime: number;
  playing: boolean;
}

interface SceneObject {
  id: string;
  threeObject: THREE.Object3D;
  animations: Map<string, THREE.AnimationClip>;
  mixer?: THREE.AnimationMixer;
  skeleton?: THREE.Skeleton;
}

export class SceneManager {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private objects: Map<string, SceneObject> = new Map();
  private lights: Map<string, THREE.Light> = new Map();
  private mixers: Map<string, THREE.AnimationMixer> = new Map();
  private activeAnimations: Map<string, AnimationState> = new Map();
  private propertyAnimations: Map<string, PropertyAnimation> = new Map();
  private clock = new THREE.Clock();
  private gltfLoader: GLTFLoader;
  private objLoader: OBJLoader;
  private textureLoader: THREE.TextureLoader;

  constructor() {
    const { scene, camera } = createHeadlessRenderer();
    this.scene = scene;
    this.camera = camera;
    this.gltfLoader = new GLTFLoader();
    this.objLoader = new OBJLoader();
    this.textureLoader = new THREE.TextureLoader();
  }

  // === Scene Management ===

  createScene(name: string): string {
    // Clear existing scene
    this.clearScene();
    const sceneId = uuidv4();
    this.scene.name = name;
    this.scene.userData = { id: sceneId, createdAt: Date.now() };

    // Add default ambient light
    this.addLight({
      type: 'ambient',
      intensity: 0.5,
      color: '#ffffff',
    });

    // Add default directional light
    this.addLight({
      type: 'directional',
      intensity: 1,
      color: '#ffffff',
      position: { x: 10, y: 10, z: 5 },
      castShadow: true,
    });

    return sceneId;
  }

  clearScene(): void {
    this.objects.forEach((obj) => {
      this.scene.remove(obj.threeObject);
      obj.threeObject.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          if (Array.isArray(child.material)) {
            child.material.forEach((m) => m.dispose());
          } else {
            child.material.dispose();
          }
        }
      });
    });
    this.objects.clear();
    this.lights.clear();
    this.mixers.clear();
    this.activeAnimations.clear();
  }

  // === Object Creation ===

  createPrimitive(
    config: PrimitiveConfig,
    name: string,
    transform: Transform = {},
    material?: Material
  ): string {
    const id = uuidv4();
    let geometry: THREE.BufferGeometry;

    switch (config.type) {
      case 'box':
        geometry = new THREE.BoxGeometry(
          config.parameters.width || 1,
          config.parameters.height || 1,
          config.parameters.depth || 1
        );
        break;
      case 'sphere':
        geometry = new THREE.SphereGeometry(
          config.parameters.radius || 1,
          config.parameters.widthSegments || 32,
          config.parameters.heightSegments || 16
        );
        break;
      case 'cylinder':
        geometry = new THREE.CylinderGeometry(
          config.parameters.radiusTop || 1,
          config.parameters.radiusBottom || 1,
          config.parameters.height || 1,
          config.parameters.radialSegments || 32
        );
        break;
      case 'cone':
        geometry = new THREE.ConeGeometry(
          config.parameters.radius || 1,
          config.parameters.height || 1,
          config.parameters.radialSegments || 32
        );
        break;
      case 'torus':
        geometry = new THREE.TorusGeometry(
          config.parameters.radius || 1,
          config.parameters.tube || 0.4,
          config.parameters.radialSegments || 16,
          config.parameters.tubularSegments || 100
        );
        break;
      case 'plane':
        geometry = new THREE.PlaneGeometry(
          config.parameters.width || 1,
          config.parameters.height || 1
        );
        break;
      case 'capsule':
        geometry = new THREE.CapsuleGeometry(
          config.parameters.radius || 1,
          config.parameters.length || 1,
          config.parameters.capSegments || 4,
          config.parameters.radialSegments || 8
        );
        break;
      default:
        throw new Error(`Unknown primitive type: ${config.type}`);
    }

    const mat = this.createMaterial(material);
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.name = name;
    mesh.userData = { id, type: 'primitive', config };

    this.applyTransform(mesh, transform);

    this.scene.add(mesh);
    this.objects.set(id, {
      id,
      threeObject: mesh,
      animations: new Map(),
    });

    return id;
  }

  createFromVertexData(
    vertexData: VertexData,
    name: string,
    transform: Transform = {},
    material?: Material
  ): string {
    const id = uuidv4();
    const geometry = new THREE.BufferGeometry();

    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(vertexData.positions, 3)
    );

    if (vertexData.normals.length > 0) {
      geometry.setAttribute(
        'normal',
        new THREE.Float32BufferAttribute(vertexData.normals, 3)
      );
    } else {
      geometry.computeVertexNormals();
    }

    if (vertexData.uvs.length > 0) {
      geometry.setAttribute(
        'uv',
        new THREE.Float32BufferAttribute(vertexData.uvs, 2)
      );
    }

    if (vertexData.indices.length > 0) {
      geometry.setIndex(vertexData.indices);
    }

    // Handle skinning data if present
    if (vertexData.boneWeights && vertexData.boneIndices) {
      geometry.setAttribute(
        'skinIndex',
        new THREE.Uint16BufferAttribute(vertexData.boneIndices, 4)
      );
      geometry.setAttribute(
        'skinWeight',
        new THREE.Float32BufferAttribute(vertexData.boneWeights, 4)
      );
    }

    const mat = this.createMaterial(material);
    const mesh = new THREE.SkinnedMesh(geometry, mat);
    mesh.name = name;
    mesh.userData = { id, type: 'custom' };

    this.applyTransform(mesh, transform);
    this.scene.add(mesh);

    this.objects.set(id, {
      id,
      threeObject: mesh,
      animations: new Map(),
    });

    return id;
  }

  async loadModel(
    url: string,
    name: string,
    transform: Transform = {},
    autoScale: boolean = true
  ): Promise<string> {
    const id = uuidv4();
    const format = url.split('.').pop()?.toLowerCase();

    try {
      let object: THREE.Object3D;
      let animations: THREE.AnimationClip[] = [];
      let skeleton: THREE.Skeleton | undefined;

      if (format === 'glb' || format === 'gltf') {
        const gltf = await this.loadGLTF(url);
        object = gltf.scene;
        animations = gltf.animations;

        // Extract skeleton from skinned meshes
        object.traverse((child) => {
          if (child instanceof THREE.SkinnedMesh && child.skeleton) {
            skeleton = child.skeleton;
          }
        });
      } else if (format === 'obj') {
        object = await this.loadOBJ(url);
      } else {
        throw new Error(`Unsupported format: ${format}`);
      }

      object.name = name;
      object.userData = { id, type: 'loaded', sourceUrl: url };

      // Auto-scale to fit in view
      if (autoScale) {
        const box = new THREE.Box3().setFromObject(object);
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);
        if (maxDim > 10) {
          const scale = 10 / maxDim;
          object.scale.setScalar(scale);
        }
      }

      this.applyTransform(object, transform);
      this.scene.add(object);

      // Setup animation mixer if there are animations
      let mixer: THREE.AnimationMixer | undefined;
      if (animations.length > 0) {
        mixer = new THREE.AnimationMixer(object);
        this.mixers.set(id, mixer);
      }

      const sceneObj: SceneObject = {
        id,
        threeObject: object,
        animations: new Map(animations.map((a) => [a.name, a])),
        mixer,
        skeleton,
      };

      this.objects.set(id, sceneObj);

      return id;
    } catch (error) {
      throw new Error(`Failed to load model from ${url}: ${error}`);
    }
  }

  private async loadGLTF(url: string): Promise<{
    scene: THREE.Group; animations: THREE.AnimationClip[] }> {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    const arrayBuffer = await response.arrayBuffer();
    // Use the URL's directory as the base path so relative resources (textures, .bin) resolve correctly
    const baseUrl = url.substring(0, url.lastIndexOf('/') + 1);
    return new Promise((resolve, reject) => {
      this.gltfLoader.parse(
        arrayBuffer,
        baseUrl,
        (gltf) => resolve({ scene: gltf.scene, animations: gltf.animations }),
        (error) => reject(error)
      );
    });
  }

  private loadOBJ(url: string): Promise<THREE.Group> {
    return new Promise((resolve, reject) => {
      this.objLoader.load(
        url,
        (obj) => resolve(obj),
        undefined,
        (error) => reject(error)
      );
    });
  }

  // === Transform Operations ===

  setTransform(objectId: string, transform: Transform): void {
    const obj = this.objects.get(objectId);
    if (!obj) throw new Error(`Object not found: ${objectId}`);
    this.applyTransform(obj.threeObject, transform);
  }

  getTransform(objectId: string): Transform {
    const obj = this.objects.get(objectId);
    if (!obj) throw new Error(`Object not found: ${objectId}`);

    const t = obj.threeObject;
    return {
      position: { x: t.position.x, y: t.position.y, z: t.position.z },
      rotation: { x: t.quaternion.x, y: t.quaternion.y, z: t.quaternion.z, w: t.quaternion.w },
      scale: { x: t.scale.x, y: t.scale.y, z: t.scale.z },
    };
  }

  private applyTransform(obj: THREE.Object3D, transform: Transform): void {
    if (transform.position) {
      obj.position.set(
        transform.position.x,
        transform.position.y,
        transform.position.z
      );
    }

    if (transform.rotation) {
      if ('w' in transform.rotation) {
        // Quaternion
        obj.quaternion.set(
          transform.rotation.x,
          transform.rotation.y,
          transform.rotation.z,
          transform.rotation.w
        );
      } else {
        // Euler angles
        obj.rotation.set(
          transform.rotation.x,
          transform.rotation.y,
          transform.rotation.z
        );
      }
    }

    if (transform.scale) {
      obj.scale.set(transform.scale.x, transform.scale.y, transform.scale.z);
    }
  }

  // === Animation System ===

  playAnimation(
    objectId: string,
    clipName: string,
    options: { loop?: boolean; speed?: number; time?: number } = {}
  ): void {
    const obj = this.objects.get(objectId);
    if (!obj || !obj.mixer) {
      throw new Error(`Object not found or has no animations: ${objectId}`);
    }

    const clip = obj.animations.get(clipName);
    if (!clip) {
      throw new Error(
        `Animation clip "${clipName}" not found. Available: ${[...obj.animations.keys()].join(', ')}`
      );
    }

    const action = obj.mixer.clipAction(clip);

    if (options.loop !== undefined) {
      action.loop = options.loop ? THREE.LoopRepeat : THREE.LoopOnce;
      action.clampWhenFinished = !options.loop;
    }

    if (options.speed !== undefined) {
      action.timeScale = options.speed;
    }

    if (options.time !== undefined) {
      action.time = options.time;
    }

    action.play();

    this.activeAnimations.set(`${objectId}.${clipName}`, {
      clipName,
      time: options.time || 0,
      speed: options.speed || 1,
      loop: options.loop ?? true,
      playing: true,
    });
  }

  stopAnimation(objectId: string, clipName: string): void {
    const obj = this.objects.get(objectId);
    if (!obj || !obj.mixer) return;

    const clip = obj.animations.get(clipName);
    if (!clip) return;

    const action = obj.mixer.clipAction(clip);
    action.stop();

    const key = `${objectId}.${clipName}`;
    const state = this.activeAnimations.get(key);
    if (state) {
      state.playing = false;
    }
  }

  pauseAnimation(objectId: string, clipName: string): void {
    const obj = this.objects.get(objectId);
    if (!obj || !obj.mixer) return;

    const clip = obj.animations.get(clipName);
    if (!clip) return;

    const action = obj.mixer.clipAction(clip);
    action.paused = true;

    const key = `${objectId}.${clipName}`;
    const state = this.activeAnimations.get(key);
    if (state) {
      state.playing = false;
    }
  }

  animateObject(
    objectId: string,
    tracks: {
      position?: { times: number[]; values: Vector3[] };
      rotation?: { times: number[]; values: Vector3[] };
      scale?: { times: number[]; values: Vector3[] };
    },
    options: { duration: number; loop?: boolean; speed?: number } = { duration: 1 }
  ): string {
    const obj = this.objects.get(objectId);
    if (!obj) throw new Error(`Object not found: ${objectId}`);

    const animId = uuidv4();
    this.propertyAnimations.set(animId, {
      objectId,
      tracks,
      duration: options.duration,
      loop: options.loop ?? true,
      speed: options.speed ?? 1,
      currentTime: 0,
      playing: true,
    });
    return animId;
  }

  stopPropertyAnimation(animId: string): void {
    this.propertyAnimations.delete(animId);
  }

  stopAllPropertyAnimations(objectId: string): void {
    this.propertyAnimations.forEach((anim, id) => {
      if (anim.objectId === objectId) this.propertyAnimations.delete(id);
    });
  }

  private interpolateVec3(track: KeyframeTrack, t: number): Vector3 {
    const { times, values } = track;
    if (times.length === 0) return { x: 0, y: 0, z: 0 };
    if (t <= times[0]) return { ...values[0] };
    if (t >= times[times.length - 1]) return { ...values[times.length - 1] };

    let i = 0;
    while (i < times.length - 1 && times[i + 1] <= t) i++;

    const alpha = (t - times[i]) / (times[i + 1] - times[i]);
    const v0 = values[i];
    const v1 = values[i + 1];
    return {
      x: v0.x + (v1.x - v0.x) * alpha,
      y: v0.y + (v1.y - v0.y) * alpha,
      z: v0.z + (v1.z - v0.z) * alpha,
    };
  }

  setAnimationTime(objectId: string, clipName: string, time: number): void {
    const obj = this.objects.get(objectId);
    if (!obj || !obj.mixer) return;

    const clip = obj.animations.get(clipName);
    if (!clip) return;

    const action = obj.mixer.clipAction(clip);
    action.time = time % clip.duration;

    // Update manually for precise control
    obj.mixer.update(0);

    const key = `${objectId}.${clipName}`;
    const state = this.activeAnimations.get(key);
    if (state) {
      state.time = time % clip.duration;
    }
  }

  getAnimations(objectId: string): string[] {
    const obj = this.objects.get(objectId);
    if (!obj) return [];
    return [...obj.animations.keys()];
  }

  getPropertyAnimations(objectId: string): { id: string; playing: boolean; currentTime: number; duration: number; loop: boolean }[] {
    const results: { id: string; playing: boolean; currentTime: number; duration: number; loop: boolean }[] = [];
    this.propertyAnimations.forEach((anim, id) => {
      if (anim.objectId === objectId) {
        results.push({ id, playing: anim.playing, currentTime: anim.currentTime, duration: anim.duration, loop: anim.loop });
      }
    });
    return results;
  }

  updateAnimations(): void {
    const delta = this.clock.getDelta();
    this.mixers.forEach((mixer) => mixer.update(delta));

    // Update skeletal animation states
    this.activeAnimations.forEach((state) => {
      if (state.playing) {
        state.time += delta * state.speed;
      }
    });

    // Update property (keyframe) animations
    this.propertyAnimations.forEach((anim, animId) => {
      if (!anim.playing) return;

      const obj = this.objects.get(anim.objectId);
      if (!obj) {
        this.propertyAnimations.delete(animId);
        return;
      }

      anim.currentTime += delta * anim.speed;
      if (anim.currentTime >= anim.duration) {
        if (anim.loop) {
          anim.currentTime = anim.currentTime % anim.duration;
        } else {
          anim.currentTime = anim.duration;
          anim.playing = false;
        }
      }

      const t = obj.threeObject;
      if (anim.tracks.position) {
        const pos = this.interpolateVec3(anim.tracks.position, anim.currentTime);
        t.position.set(pos.x, pos.y, pos.z);
      }
      if (anim.tracks.rotation) {
        const rot = this.interpolateVec3(anim.tracks.rotation, anim.currentTime);
        t.rotation.set(rot.x, rot.y, rot.z);
      }
      if (anim.tracks.scale) {
        const scl = this.interpolateVec3(anim.tracks.scale, anim.currentTime);
        t.scale.set(scl.x, scl.y, scl.z);
      }
    });
  }

  // === Material System ===

  setMaterial(objectId: string, material: Material): void {
    const obj = this.objects.get(objectId);
    if (!obj) throw new Error(`Object not found: ${objectId}`);

    const mat = this.createMaterial(material);

    obj.threeObject.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.material = mat;
      }
    });
  }

  private createMaterial(material?: Material): THREE.Material {
    if (!material) {
      return new THREE.MeshStandardMaterial({ color: 0xcccccc });
    }

    let mat: THREE.Material;

    switch (material.type) {
      case 'basic':
        mat = new THREE.MeshBasicMaterial({ color: material.color || 0xffffff });
        break;
      case 'physical':
        mat = new THREE.MeshPhysicalMaterial({
          color: material.color || 0xffffff,
          roughness: material.roughness ?? 0.5,
          metalness: material.metalness ?? 0.0,
          transparent: material.transparent ?? false,
          opacity: material.opacity ?? 1.0,
        });
        break;
      case 'standard':
      default:
        mat = new THREE.MeshStandardMaterial({
          color: material.color || 0xffffff,
          roughness: material.roughness ?? 0.5,
          metalness: material.metalness ?? 0.0,
          transparent: material.transparent ?? false,
          opacity: material.opacity ?? 1.0,
        });
    }

    if (material.textureUrl && mat instanceof THREE.MeshStandardMaterial) {
      this.textureLoader.load(
        material.textureUrl,
        (texture) => {
          mat.map = texture;
          mat.needsUpdate = true;
        },
        undefined,
        (err) => console.warn(`Failed to load texture: ${material.textureUrl}`)
      );
    }

    if (material.normalMapUrl && mat instanceof THREE.MeshStandardMaterial) {
      this.textureLoader.load(
        material.normalMapUrl,
        (texture) => {
          mat.normalMap = texture;
          mat.needsUpdate = true;
        },
        undefined,
        (err) => console.warn(`Failed to load normal map: ${material.normalMapUrl}`)
      );
    }

    return mat;
  }

  // === Lighting ===

  addLight(config: Light): string {
    const id = uuidv4();
    let light: THREE.Light;

    switch (config.type) {
      case 'ambient':
        light = new THREE.AmbientLight(config.color, config.intensity);
        break;
      case 'directional':
        light = new THREE.DirectionalLight(config.color, config.intensity);
        if (config.position) {
          light.position.set(config.position.x, config.position.y, config.position.z);
        }
        if (config.castShadow) {
          (light as THREE.DirectionalLight).castShadow = true;
        }
        break;
      case 'point':
        light = new THREE.PointLight(config.color, config.intensity);
        if (config.position) {
          light.position.set(config.position.x, config.position.y, config.position.z);
        }
        if (config.castShadow) {
          (light as THREE.PointLight).castShadow = true;
        }
        break;
      case 'spot':
        light = new THREE.SpotLight(config.color, config.intensity);
        if (config.position) {
          light.position.set(config.position.x, config.position.y, config.position.z);
        }
        if (config.target) {
          (light as THREE.SpotLight).target.position.set(
            config.target.x,
            config.target.y,
            config.target.z
          );
        }
        if (config.castShadow) {
          (light as THREE.SpotLight).castShadow = true;
        }
        break;
      default:
        throw new Error(`Unknown light type: ${config.type}`);
    }

    light.userData = { id, type: 'light' };
    this.scene.add(light);
    this.lights.set(id, light);
    return id;
  }

  removeLight(lightId: string): void {
    const light = this.lights.get(lightId);
    if (light) {
      this.scene.remove(light);
      this.lights.delete(lightId);
    }
  }

  setCamera(config: CameraConfig): void {
    this.camera.fov = config.fov || 75;
    this.camera.near = config.near || 0.1;
    this.camera.far = config.far || 1000;
    this.camera.position.set(config.position.x, config.position.y, config.position.z);
    this.camera.lookAt(config.target.x, config.target.y, config.target.z);
    this.camera.updateProjectionMatrix();
  }

  // === Scene Graph Operations ===

  reparent(childId: string, newParentId: string | null): void {
    const child = this.objects.get(childId);
    if (!child) throw new Error(`Child object not found: ${childId}`);

    // Remove from current parent
    const currentParent = child.threeObject.parent;
    if (currentParent) {
      currentParent.remove(child.threeObject);
    }

    // Add to new parent (or scene if null)
    if (newParentId) {
      const parent = this.objects.get(newParentId);
      if (!parent) throw new Error(`Parent object not found: ${newParentId}`);
      parent.threeObject.add(child.threeObject);
    } else {
      this.scene.add(child.threeObject);
    }
  }

  deleteObject(objectId: string): void {
    const obj = this.objects.get(objectId);
    if (!obj) return;

    // Remove from scene
    if (obj.threeObject.parent) {
      obj.threeObject.parent.remove(obj.threeObject);
    }

    // Dispose geometries and materials
    obj.threeObject.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose());
        } else {
          child.material.dispose();
        }
      }
    });

    // Clean up mixer
    if (obj.mixer) {
      this.mixers.delete(objectId);
    }

    this.objects.delete(objectId);
  }

  // === Serialization ===

  getSceneSnapshot(): SceneSnapshot {
    const nodes: SceneNode[] = [];
    let triangleCount = 0;

    this.objects.forEach((obj, id) => {
      const t = obj.threeObject;

      // Count triangles
      obj.threeObject.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const geo = child.geometry;
          if (geo.index) {
            triangleCount += geo.index.count / 3;
          } else {
            triangleCount += geo.attributes.position.count / 3;
          }
        }
      });

      // Get parent ID
      let parentId: string | undefined;
      if (t.parent && t.parent !== this.scene) {
        parentId = t.parent.userData.id;
      }

      // Get children IDs
      const children: string[] = [];
      t.children.forEach((child) => {
        if (child.userData.id) {
          children.push(child.userData.id);
        }
      });

      // Extract material from first mesh found in object
      let materialData: Material | undefined;
      obj.threeObject.traverse((child) => {
        if (child instanceof THREE.Mesh && !materialData) {
          const mat = child.material as THREE.MeshStandardMaterial;
          if (mat && mat.color) {
            materialData = {
              type: mat instanceof THREE.MeshPhysicalMaterial ? 'physical'
                : mat instanceof THREE.MeshStandardMaterial ? 'standard' : 'basic',
              color: `#${mat.color.getHexString()}`,
              roughness: 'roughness' in mat ? (mat as THREE.MeshStandardMaterial).roughness : undefined,
              metalness: 'metalness' in mat ? (mat as THREE.MeshStandardMaterial).metalness : undefined,
            };
          }
        }
      });

      nodes.push({
        id,
        name: t.name,
        parentId,
        transform: {
          position: { x: t.position.x, y: t.position.y, z: t.position.z },
          rotation: { x: t.rotation.x, y: t.rotation.y, z: t.rotation.z },
          scale: { x: t.scale.x, y: t.scale.y, z: t.scale.z },
        },
        visible: t.visible,
        children,
        meshData: {
          geometry: t.userData.config?.type || t.userData.type || 'unknown',
          geometryParams: t.userData.config?.parameters,
          sourceUrl: t.userData.sourceUrl,
          material: materialData,
          skeleton: obj.skeleton
            ? {
                bones: obj.skeleton.bones.map((b, i) => ({
                  name: b.name,
                  index: i,
                  parentIndex: b.parent
                    ? obj.skeleton!.bones.indexOf(b.parent as THREE.Bone)
                    : -1,
                  bindMatrix: b.matrixWorld.toArray(),
                })),
                animations: [], // Would need to extract from clips
              }
            : undefined,
        },
      });
    });

    // Get lights
    const lights: Light[] = [];
    this.lights.forEach((light) => {
      const type = light.type.toLowerCase() as Light['type'];
      const l: Light = {
        type,
        intensity: light.intensity,
        color: `#${light.color.getHexString()}`,
        position:
          light.position.x !== 0 ||
          light.position.y !== 0 ||
          light.position.z !== 0
            ? { x: light.position.x, y: light.position.y, z: light.position.z }
            : undefined,
      };
      lights.push(l);
    });

    // Get camera
    const target = new THREE.Vector3(0, 0, -1);
    target.applyQuaternion(this.camera.quaternion);
    target.add(this.camera.position);

    // Merge skeletal and property animations for the snapshot
    const allAnimations: Record<string, AnimationState> = Object.fromEntries(this.activeAnimations);
    this.propertyAnimations.forEach((anim, id) => {
      allAnimations[id] = {
        clipName: `property:${id.slice(0, 8)}`,
        time: anim.currentTime,
        speed: anim.speed,
        loop: anim.loop,
        playing: anim.playing,
      };
    });

    return {
      id: this.scene.userData.id || 'unknown',
      name: this.scene.name,
      nodes,
      lights,
      camera: {
        type: 'perspective',
        position: {
          x: this.camera.position.x,
          y: this.camera.position.y,
          z: this.camera.position.z,
        },
        target: { x: target.x, y: target.y, z: target.z },
        fov: this.camera.fov,
        near: this.camera.near,
        far: this.camera.far,
      },
      animations: allAnimations,
      metadata: {
        nodeCount: this.objects.size,
        triangleCount: Math.floor(triangleCount),
        animationCount: this.activeAnimations.size + this.propertyAnimations.size,
      },
    };
  }

  // Get Three.js scene for external rendering (preview, export, etc.)
  getThreeScene(): THREE.Scene {
    return this.scene;
  }

  getThreeCamera(): THREE.PerspectiveCamera {
    return this.camera;
  }

  // === Utility ===

  raycast(origin: Vector3, direction: Vector3): { objectId: string; distance: number; point: Vector3 }[] {
    const raycaster = new THREE.Raycaster();
    raycaster.set(
      new THREE.Vector3(origin.x, origin.y, origin.z),
      new THREE.Vector3(direction.x, direction.y, direction.z).normalize()
    );

    const intersects = raycaster.intersectObjects(this.scene.children, true);

    return intersects.map((hit) => {
      let obj = hit.object;
      while (obj && !obj.userData.id) {
        obj = obj.parent!;
      }
      return {
        objectId: obj?.userData?.id || 'unknown',
        distance: hit.distance,
        point: { x: hit.point.x, y: hit.point.y, z: hit.point.z },
      };
    });
  }
}
