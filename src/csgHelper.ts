// CSG (Constructive Solid Geometry) Helper for combining meshes
// Uses three-csg-ts for boolean operations

import * as THREE from 'three';
import { CSG } from 'three-csg-ts';
import type { SceneManager } from './sceneManager.js';

export class CSGHelper {
  constructor(private sceneManager: SceneManager) {}

  /**
   * Union two meshes - combines them into one
   */
  union(objectIdA: string, objectIdB: string, resultName: string): string {
    const meshA = this.getMesh(objectIdA);
    const meshB = this.getMesh(objectIdB);

    if (!meshA || !meshB) {
      throw new Error('One or both objects not found');
    }

    // Clone meshes to avoid modifying originals
    const cloneA = meshA.clone();
    const cloneB = meshB.clone();

    // Update matrices
    cloneA.updateMatrix();
    cloneB.updateMatrix();

    // Perform CSG operation
    const resultMesh = CSG.union(cloneA, cloneB);
    resultMesh.name = resultName;

    // Apply material from A
    if (meshA.material) {
      resultMesh.material = Array.isArray(meshA.material)
        ? meshA.material[0]
        : meshA.material;
    }

    // Get the transform from the scene manager
    const transform = this.sceneManager.getTransform(objectIdA);

    // Create the mesh in the scene
    return this.sceneManager.createFromVertexData(
      this.meshToVertexData(resultMesh),
      resultName,
      transform,
      { type: 'standard', color: '#cccccc' }
    );
  }

  /**
   * Subtract mesh B from mesh A (A - B)
   */
  subtract(objectIdA: string, objectIdB: string, resultName: string): string {
    const meshA = this.getMesh(objectIdA);
    const meshB = this.getMesh(objectIdB);

    if (!meshA || !meshB) {
      throw new Error('One or both objects not found');
    }

    const cloneA = meshA.clone();
    const cloneB = meshB.clone();

    cloneA.updateMatrix();
    cloneB.updateMatrix();

    const resultMesh = CSG.subtract(cloneA, cloneB);
    resultMesh.name = resultName;

    if (meshA.material) {
      resultMesh.material = Array.isArray(meshA.material)
        ? meshA.material[0]
        : meshA.material;
    }

    const transform = this.sceneManager.getTransform(objectIdA);

    return this.sceneManager.createFromVertexData(
      this.meshToVertexData(resultMesh),
      resultName,
      transform,
      { type: 'standard', color: '#cccccc' }
    );
  }

  /**
   * Intersect two meshes - keeps only overlapping parts
   */
  intersect(
    objectIdA: string,
    objectIdB: string,
    resultName: string
  ): string {
    const meshA = this.getMesh(objectIdA);
    const meshB = this.getMesh(objectIdB);

    if (!meshA || !meshB) {
      throw new Error('One or both objects not found');
    }

    const cloneA = meshA.clone();
    const cloneB = meshB.clone();

    cloneA.updateMatrix();
    cloneB.updateMatrix();

    const resultMesh = CSG.intersect(cloneA, cloneB);
    resultMesh.name = resultName;

    if (meshA.material) {
      resultMesh.material = Array.isArray(meshA.material)
        ? meshA.material[0]
        : meshA.material;
    }

    const transform = this.sceneManager.getTransform(objectIdA);

    return this.sceneManager.createFromVertexData(
      this.meshToVertexData(resultMesh),
      resultName,
      transform,
      { type: 'standard', color: '#cccccc' }
    );
  }

  private getMesh(objectId: string): THREE.Mesh | null {
    // Access the Three.js scene directly
    const scene = this.sceneManager.getThreeScene();
    let foundMesh: THREE.Mesh | null = null;

    scene.traverse((child) => {
      if (child instanceof THREE.Mesh && child.userData.id === objectId) {
        foundMesh = child;
      }
    });

    return foundMesh;
  }

  private meshToVertexData(mesh: THREE.Mesh) {
    const geometry = mesh.geometry;
    const positions = geometry.attributes.position
      ? Array.from(geometry.attributes.position.array)
      : [];
    const normals = geometry.attributes.normal
      ? Array.from(geometry.attributes.normal.array)
      : [];
    const uvs = geometry.attributes.uv
      ? Array.from(geometry.attributes.uv.array)
      : [];
    const indices = geometry.index
      ? Array.from(geometry.index.array)
      : [];

    return {
      positions,
      normals,
      uvs,
      indices,
    };
  }
}
