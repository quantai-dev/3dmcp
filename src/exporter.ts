// Scene exporter for saving to various formats
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';
import type { SceneManager } from './sceneManager.js';

export type ExportFormat = 'glb' | 'gltf' | 'obj';

export interface ExportOptions {
  format?: ExportFormat;
  binary?: boolean;
  includeAnimations?: boolean;
  prettyPrint?: boolean;
}

export class SceneExporter {
  constructor(private sceneManager: SceneManager) {}

  /**
   * Export the current scene to a format
   */
  async export(options: ExportOptions = {}): Promise<string> {
    const format = options.format || 'glb';
    const scene = this.sceneManager.getThreeScene();

    switch (format) {
      case 'glb':
      case 'gltf':
        return this.exportGLTF(scene, {
          binary: format === 'glb',
          includeAnimations: options.includeAnimations ?? true,
        });

      case 'obj':
        return this.exportOBJ(scene);

      default:
        throw new Error(`Unsupported export format: ${format}`);
    }
  }

  private exportGLTF(
    scene: THREE.Scene,
    options: { binary: boolean; includeAnimations: boolean }
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      const exporter = new GLTFExporter();

      const exportOptions: any = {
        binary: options.binary,
        includeCustomExtensions: false,
      };

      if (options.includeAnimations) {
        // Collect animations from scene
        exportOptions.animations = [];
        this.sceneManager.getThreeScene().traverse((child) => {
          if (child instanceof THREE.SkinnedMesh) {
            // Animation clips would need to be collected from the mixers
          }
        });
      }

      exporter.parse(
        scene,
        (result) => {
          if (options.binary) {
            // Binary result is an ArrayBuffer, convert to base64
            const base64 = this.arrayBufferToBase64(result as ArrayBuffer);
            resolve(base64);
          } else {
            // JSON result
            const json = JSON.stringify(result, null, 2);
            resolve(this.stringToBase64(json));
          }
        },
        (error) => reject(error),
        exportOptions
      );
    });
  }

  private exportOBJ(scene: THREE.Scene): string {
    const exporter = new OBJExporter();
    const result = exporter.parse(scene);
    return this.stringToBase64(result);
  }

  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  private stringToBase64(str: string): string {
    return btoa(unescape(encodeURIComponent(str)));
  }

  /**
   * Get scene statistics for export preview
   */
  getExportStats(): {
    vertexCount: number;
    triangleCount: number;
    materialCount: number;
    textureCount: number;
    animationCount: number;
  } {
    const scene = this.sceneManager.getThreeScene();
    let vertexCount = 0;
    let triangleCount = 0;
    let materialCount = 0;
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();

    scene.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        const geometry = child.geometry;
        if (geometry.attributes.position) {
          vertexCount += geometry.attributes.position.count;
        }
        if (geometry.index) {
          triangleCount += geometry.index.count / 3;
        } else {
          triangleCount += geometry.attributes.position.count / 3;
        }

        if (child.material) {
          if (Array.isArray(child.material)) {
            child.material.forEach((m) => {
              materials.add(m);
              this.collectTextures(m, textures);
            });
          } else {
            materials.add(child.material);
            this.collectTextures(child.material, textures);
          }
        }
      }
    });

    // Count active animations
    const snapshot = this.sceneManager.getSceneSnapshot();

    return {
      vertexCount,
      triangleCount: Math.floor(triangleCount),
      materialCount: materials.size,
      textureCount: textures.size,
      animationCount: snapshot.metadata.animationCount,
    };
  }

  private collectTextures(
    material: THREE.Material,
    textures: Set<THREE.Texture>
  ): void {
    const mat = material as THREE.MeshStandardMaterial;
    if (mat.map) textures.add(mat.map);
    if (mat.normalMap) textures.add(mat.normalMap);
    if (mat.roughnessMap) textures.add(mat.roughnessMap);
    if (mat.metalnessMap) textures.add(mat.metalnessMap);
    if (mat.emissiveMap) textures.add(mat.emissiveMap);
    if (mat.alphaMap) textures.add(mat.alphaMap);
  }
}
