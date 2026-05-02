// Optional preview server for rendering scenes
// This provides HTTP endpoints to visualize the scene

import express from 'express';
import type { Request, Response } from 'express';
import type { SceneManager } from './sceneManager.js';

interface PreviewServerConfig {
  port: number;
  sceneManager: SceneManager;
}

export function createPreviewServer(config: PreviewServerConfig): express.Application {
  const app = express();
  const { sceneManager } = config;

  // Enable CORS
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
    next();
  });

  // Static files for the preview UI
  app.get('/', (req: Request, res: Response) => {
    res.send(`
<!DOCTYPE html>
<html>
<head>
  <title>3D Scene Preview</title>
  <style>
    body { margin: 0; overflow: hidden; background: #222; font-family: sans-serif; }
    #canvas { width: 100vw; height: 100vh; }
    #info {
      position: absolute; top: 10px; left: 10px; color: white; background: rgba(0,0,0,0.7);
      padding: 10px; border-radius: 5px; font-size: 12px; max-width: 300px;
    }
    #controls {
      position: absolute; bottom: 10px; left: 10px; color: white; background: rgba(0,0,0,0.7);
      padding: 10px; border-radius: 5px;
    }
    button { margin: 2px; padding: 5px 10px; cursor: pointer; }
    #object-list {
      max-height: 200px; overflow-y: auto; font-family: monospace; font-size: 11px;
    }
    .object-item { margin: 2px 0; padding: 2px; background: rgba(255,255,255,0.1); }
  </style>
</head>
<body>
  <canvas id="canvas"></canvas>
  <div id="info">
    <h3>Scene Info</h3>
    <div id="stats">Loading...</div>
    <h4>Objects:</h4>
    <div id="object-list"></div>
  </div>
  <div id="controls">
    <button onclick="fetch('/api/reload')">Reload</button>
    <button onclick="fetch('/api/reset-camera')">Reset Camera</button>
  </div>

  <script type="importmap">
  {
    "imports": {
      "three": "https://unpkg.com/three@0.160.0/build/three.module.js",
      "three/addons/": "https://unpkg.com/three@0.160.0/examples/jsm/"
    }
  }
  </script>

  <script type="module">
    import * as THREE from 'three';
    import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

    const canvas = document.getElementById('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x222222);

    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(5, 5, 5);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;

    // Grid helper
    const grid = new THREE.GridHelper(20, 20, 0x444444, 0x333333);
    scene.add(grid);

    // Axis helper
    const axes = new THREE.AxesHelper(2);
    scene.add(axes);

    // Scene data
    let sceneData = null;
    let objectMeshes = new Map();

    async function loadScene() {
      try {
        const response = await fetch('/api/scene-data');
        sceneData = await response.json();
        updateScene();
        updateInfo();
      } catch (e) {
        console.error('Failed to load scene:', e);
      }
    }

    function updateScene() {
      // Clear existing objects
      objectMeshes.forEach((mesh) => scene.remove(mesh));
      objectMeshes.clear();

      if (!sceneData || !sceneData.nodes) return;

      sceneData.nodes.forEach((node) => {
        // Create mesh matching actual geometry type
        let geometry;
        switch (node.meshData?.geometry) {
          case 'sphere': geometry = new THREE.SphereGeometry(0.5, 16, 8); break;
          case 'cylinder': geometry = new THREE.CylinderGeometry(0.25, 0.25, 1, 16); break;
          case 'cone': geometry = new THREE.ConeGeometry(0.5, 1, 16); break;
          case 'torus': geometry = new THREE.TorusGeometry(0.4, 0.15, 8, 24); break;
          case 'plane': geometry = new THREE.PlaneGeometry(1, 1); break;
          case 'capsule': geometry = new THREE.CapsuleGeometry(0.25, 0.5, 4, 8); break;
          default: geometry = new THREE.BoxGeometry(0.5, 0.5, 0.5);
        }
        const matColor = node.meshData?.material?.color || '#888888';
        const material = new THREE.MeshStandardMaterial({
          color: matColor,
          wireframe: true,
        });
        const mesh = new THREE.Mesh(geometry, material);

        if (node.transform.position) {
          mesh.position.set(node.transform.position.x, node.transform.position.y, node.transform.position.z);
        }
        if (node.transform.rotation) {
          mesh.rotation.set(node.transform.rotation.x, node.transform.rotation.y, node.transform.rotation.z);
        }
        if (node.transform.scale) {
          mesh.scale.set(node.transform.scale.x, node.transform.scale.y, node.transform.scale.z);
        }

        mesh.name = node.name;
        scene.add(mesh);
        objectMeshes.set(node.id, mesh);
      });
    }

    function updateInfo() {
      if (!sceneData) return;

      const statsEl = document.getElementById('stats');
      statsEl.innerHTML = \`
        Scene: \${sceneData.name}<br>
        Nodes: \${sceneData.metadata.nodeCount}<br>
        Triangles: \${sceneData.metadata.triangleCount}<br>
        Active Animations: \${sceneData.metadata.animationCount}
      \`;

      const listEl = document.getElementById('object-list');
      listEl.innerHTML = sceneData.nodes
        .map((n) => \`<div class="object-item">
          \${n.name} (\${n.meshData?.geometry || 'unknown'})
          <br><small>pos: (\${n.transform.position.x.toFixed(2)}, \${n.transform.position.y.toFixed(2)}, \${n.transform.position.z.toFixed(2)})</small>
        </div>\`)
        .join('');
    }

    // Animation loop
    function animate() {
      requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    }

    // Handle resize
    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    // Periodic refresh
    setInterval(loadScene, 1000);

    animate();
    loadScene();
  </script>
</body>
</html>
    `);
  });

  // API: Get scene data
  app.get('/api/scene-data', (req: Request, res: Response) => {
    const snapshot = sceneManager.getSceneSnapshot();
    res.json(snapshot);
  });

  // API: Reload scene
  app.post('/api/reload', (req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  // API: Reset camera
  app.post('/api/reset-camera', (req: Request, res: Response) => {
    sceneManager.setCamera({
      type: 'perspective',
      position: { x: 5, y: 5, z: 5 },
      target: { x: 0, y: 0, z: 0 },
      fov: 75,
    });
    res.json({ status: 'ok' });
  });

  return app;
}

// Standalone server startup
if (import.meta.url === 'file://' + process.argv[1]) {
  const port = parseInt(process.env.PREVIEW_PORT || '8080', 10);
  // Note: This requires the SceneManager to be initialized separately
  console.error('Preview server should be started from the main application');
  console.error('Set PREVIEW_PORT environment variable to enable preview server');
}
