// Core types for the 3D Scene MCP Server

export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export interface Quaternion {
  x: number;
  y: number;
  z: number;
  w: number;
}

export interface Transform {
  position?: Vector3;
  rotation?: Quaternion | Vector3; // Euler angles or quaternion
  scale?: Vector3;
}

export interface Material {
  type: 'standard' | 'physical' | 'basic';
  color?: string;
  roughness?: number;
  metalness?: number;
  transparent?: boolean;
  opacity?: number;
  textureUrl?: string;
  normalMapUrl?: string;
}

export interface Light {
  type: 'ambient' | 'directional' | 'point' | 'spot';
  intensity: number;
  color: string;
  position?: Vector3;
  target?: Vector3;
  castShadow?: boolean;
}

export interface CameraConfig {
  type: 'perspective' | 'orthographic';
  position: Vector3;
  target: Vector3;
  fov?: number;
  near?: number;
  far?: number;
}

export interface PrimitiveConfig {
  type: 'box' | 'sphere' | 'cylinder' | 'cone' | 'torus' | 'plane' | 'capsule';
  parameters: Record<string, number>;
}

export interface ModelReference {
  source: 'library' | 'url' | 'procedural';
  libraryId?: string;
  url?: string;
  procedural?: PrimitiveConfig;
}

export interface SceneNode {
  id: string;
  name: string;
  parentId?: string;
  transform: Transform;
  visible: boolean;
  children: string[];
  meshData?: {
    geometry: string; // primitive type (box, sphere, cylinder, etc.) or 'loaded' | 'custom'
    geometryParams?: Record<string, number>;
    sourceUrl?: string;
    material?: Material;
    skeleton?: SkeletonData;
  };
}

export interface SkeletonData {
  bones: BoneData[];
  animations: AnimationClip[];
}

export interface BoneData {
  name: string;
  index: number;
  parentIndex: number;
  bindMatrix: number[];
}

export interface AnimationClip {
  name: string;
  duration: number;
  tracks: AnimationTrack[];
}

export interface AnimationTrack {
  type: 'position' | 'rotation' | 'scale';
  boneName: string;
  times: number[];
  values: number[];
}

export interface AnimationState {
  clipName: string;
  time: number;
  speed: number;
  loop: boolean;
  playing: boolean;
}

export interface SceneSnapshot {
  id: string;
  name: string;
  nodes: SceneNode[];
  lights: Light[];
  camera: CameraConfig;
  animations: Record<string, AnimationState>;
  metadata: {
    nodeCount: number;
    triangleCount: number;
    animationCount: number;
  };
}

// Asset Library Types
export interface AssetLibraryItem {
  id: string;
  name: string;
  category: string;
  tags: string[];
  url: string;
  format: 'gltf' | 'glb' | 'obj' | 'fbx';
  hasSkeleton: boolean;
  hasAnimations: boolean;
  thumbnail?: string;
  license: string;
  polyCount?: number;
}

export interface AssetQuery {
  category?: string;
  tags?: string[];
  hasSkeleton?: boolean;
  hasAnimations?: boolean;
  maxPolyCount?: number;
  search?: string;
}

// Procedural generation types
export interface CSGOperation {
  type: 'union' | 'subtract' | 'intersect';
  operandA: string; // node id
  operandB: string; // node id
}

export interface VertexData {
  positions: number[];
  normals: number[];
  uvs: number[];
  indices: number[];
  boneWeights?: number[];
  boneIndices?: number[];
}
