// Real-time preview server with WebSocket support
// Provides instant updates when the scene changes

import express from 'express';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import type { SceneManager } from './sceneManager.js';
import type { SceneSnapshot } from './types.js';

interface PreviewClient {
  ws: WebSocket;
  id: string;
}

export class RealtimePreviewServer {
  private app: express.Application;
  private httpServer: ReturnType<typeof createServer>;
  private wss: WebSocketServer;
  private clients: Map<string, PreviewClient> = new Map();
  private broadcastInterval?: NodeJS.Timeout;
  private lastSnapshot: SceneSnapshot | null = null;

  constructor(
    private sceneManager: SceneManager,
    private port: number = 3001
  ) {
    this.app = express();
    this.httpServer = createServer(this.app);
    this.wss = new WebSocketServer({ server: this.httpServer });

    this.setupExpress();
    this.setupWebSocket();
  }

  private setupExpress(): void {
    // Enable CORS
    this.app.use((req, res, next) => {
      res.header('Access-Control-Allow-Origin', '*');
      res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
      next();
    });

    // Main viewer page with WebSocket connection
    this.app.get('/', (req, res) => {
      res.send(this.getViewerHTML());
    });

    // API: Get current scene state
    this.app.get('/api/scene', (req, res) => {
      const snapshot = this.sceneManager.getSceneSnapshot();
      res.json(snapshot);
    });

    // API: Get specific object by ID
    this.app.get('/api/object/:id', (req, res) => {
      const snapshot = this.sceneManager.getSceneSnapshot();
      const node = snapshot.nodes.find((n) => n.id === req.params.id);
      if (node) {
        res.json(node);
      } else {
        res.status(404).json({ error: 'Object not found' });
      }
    });
  }

  private setupWebSocket(): void {
    this.wss.on('connection', (ws: WebSocket) => {
      const clientId = Math.random().toString(36).substring(7);
      this.clients.set(clientId, { ws, id: clientId });

      console.log(`Preview client connected: ${clientId}`);

      // Send initial scene state
      const snapshot = this.sceneManager.getSceneSnapshot();
      this.sendToClient(ws, {
        type: 'scene:init',
        data: snapshot,
      });

      // Handle client messages
      ws.on('message', (message) => {
        try {
          const msg = JSON.parse(message.toString());
          this.handleClientMessage(clientId, msg);
        } catch (e) {
          console.error('Invalid WebSocket message:', message);
        }
      });

      ws.on('close', () => {
        this.clients.delete(clientId);
        console.log(`Preview client disconnected: ${clientId}`);
      });

      ws.on('error', (err) => {
        console.error(`WebSocket error for ${clientId}:`, err);
        this.clients.delete(clientId);
      });
    });
  }

  private handleClientMessage(clientId: string, msg: any): void {
    const client = this.clients.get(clientId);
    if (!client) return;

    switch (msg.type) {
      case 'camera:update':
        // Update scene camera from viewer
        if (msg.data.position && msg.data.target) {
          this.sceneManager.setCamera({
            type: 'perspective',
            position: msg.data.position,
            target: msg.data.target,
            fov: msg.data.fov || 75,
          });
        }
        break;

      case 'object:select':
        // Client selected an object
        this.broadcast({
          type: 'object:selected',
          data: { objectId: msg.data.objectId, clientId },
        });
        break;

      case 'ping':
        this.sendToClient(client.ws, { type: 'pong' });
        break;
    }
  }

  private sendToClient(ws: WebSocket, data: any): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(data));
    }
  }

  private broadcast(data: any, excludeClientId?: string): void {
    const message = JSON.stringify(data);
    this.clients.forEach((client, id) => {
      if (id !== excludeClientId && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(message);
      }
    });
  }

  // Start broadcasting scene updates
  startBroadcasting(fps: number = 30): void {
    if (this.broadcastInterval) {
      clearInterval(this.broadcastInterval);
    }

    const intervalMs = 1000 / fps;

    this.broadcastInterval = setInterval(() => {
      const snapshot = this.sceneManager.getSceneSnapshot();

      // Only broadcast if something changed
      if (!this.isSnapshotEqual(snapshot, this.lastSnapshot)) {
        this.broadcast({
          type: 'scene:update',
          data: snapshot,
        });
        this.lastSnapshot = snapshot;
      }
    }, intervalMs);

    console.log(`Started broadcasting at ${fps} FPS`);
  }

  stopBroadcasting(): void {
    if (this.broadcastInterval) {
      clearInterval(this.broadcastInterval);
      this.broadcastInterval = undefined;
    }
  }

  private isSnapshotEqual(a: SceneSnapshot | null, b: SceneSnapshot | null): boolean {
    if (!a || !b) return false;
    if (a.nodes.length !== b.nodes.length) return false;
    if (a.metadata.animationCount !== b.metadata.animationCount) return false;

    for (const nodeA of a.nodes) {
      const nodeB = b.nodes.find((n) => n.id === nodeA.id);
      if (!nodeB) return false;

      const pA = nodeA.transform.position, pB = nodeB.transform.position;
      const rA = nodeA.transform.rotation, rB = nodeB.transform.rotation;
      const sA = nodeA.transform.scale,    sB = nodeB.transform.scale;

      if (
        pA?.x !== pB?.x || pA?.y !== pB?.y || pA?.z !== pB?.z ||
        rA?.x !== rB?.x || rA?.y !== rB?.y || rA?.z !== rB?.z ||
        sA?.x !== sB?.x || sA?.y !== sB?.y || sA?.z !== sB?.z ||
        nodeA.meshData?.material?.color !== nodeB.meshData?.material?.color ||
        nodeA.meshData?.material?.roughness !== nodeB.meshData?.material?.roughness ||
        nodeA.meshData?.material?.metalness !== nodeB.meshData?.material?.metalness ||
        nodeA.visible !== nodeB.visible
      ) {
        return false;
      }
    }

    return true;
  }

  // Force a scene update broadcast
  notifyUpdate(): void {
    const snapshot = this.sceneManager.getSceneSnapshot();
    this.broadcast({
      type: 'scene:update',
      data: snapshot,
    });
    this.lastSnapshot = snapshot;
  }

  start(): void {
    const handleError = (err: NodeJS.ErrnoException) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`⚠️  Preview server port ${this.port} already in use — preview disabled`);
      } else {
        console.error(`Preview server error: ${err.message}`);
      }
    };
    this.httpServer.on('error', handleError);
    this.wss.on('error', handleError);
    this.httpServer.listen(this.port, () => {
      console.error(`🎮 Real-time preview server running at http://localhost:${this.port}`);
      console.error(`📡 WebSocket endpoint: ws://localhost:${this.port}`);
    });
  }

  stop(): void {
    this.stopBroadcasting();
    this.wss.close();
    this.httpServer.close();
  }

  private getViewerHTML(): string {
    return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>3D Scene Real-time Preview</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: #1a1a2e;
      color: #eee;
      overflow: hidden;
    }
    #container {
      display: flex;
      height: 100vh;
    }
    #canvas-container {
      flex: 1;
      position: relative;
    }
    #canvas {
      width: 100%;
      height: 100%;
      display: block;
    }
    #sidebar {
      width: 300px;
      background: #16213e;
      border-left: 1px solid #0f3460;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    #header {
      padding: 15px;
      background: #0f3460;
      border-bottom: 1px solid #1a1a2e;
    }
    #header h1 {
      font-size: 16px;
      margin: 0;
    }
    #header .status {
      font-size: 12px;
      color: #4ecca3;
      margin-top: 5px;
    }
    #header .status.disconnected {
      color: #ff6b6b;
    }
    #stats {
      padding: 15px;
      border-bottom: 1px solid #0f3460;
    }
    #stats h3 {
      font-size: 13px;
      margin-bottom: 10px;
      color: #4ecca3;
    }
    #stats-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      font-size: 12px;
    }
    #stats-grid .stat {
      background: rgba(0,0,0,0.3);
      padding: 8px;
      border-radius: 4px;
    }
    #stats-grid .stat-label {
      color: #888;
      font-size: 10px;
      text-transform: uppercase;
    }
    #stats-grid .stat-value {
      color: #fff;
      font-weight: bold;
      margin-top: 2px;
    }
    #objects {
      flex: 1;
      overflow-y: auto;
      padding: 15px;
    }
    #objects h3 {
      font-size: 13px;
      margin-bottom: 10px;
      color: #4ecca3;
    }
    .object-item {
      background: rgba(0,0,0,0.2);
      border: 1px solid #0f3460;
      border-radius: 4px;
      padding: 10px;
      margin-bottom: 8px;
      cursor: pointer;
      transition: all 0.2s;
    }
    .object-item:hover {
      background: rgba(78, 204, 163, 0.1);
      border-color: #4ecca3;
    }
    .object-item.selected {
      background: rgba(78, 204, 163, 0.2);
      border-color: #4ecca3;
    }
    .object-item .name {
      font-weight: 500;
      font-size: 12px;
    }
    .object-item .type {
      color: #888;
      font-size: 10px;
      margin-top: 2px;
    }
    .object-item .transform {
      color: #666;
      font-size: 10px;
      margin-top: 4px;
      font-family: monospace;
    }
    #controls {
      padding: 15px;
      border-top: 1px solid #0f3460;
      display: flex;
      gap: 8px;
    }
    button {
      flex: 1;
      padding: 8px 12px;
      background: #0f3460;
      border: 1px solid #1a1a2e;
      color: #eee;
      border-radius: 4px;
      cursor: pointer;
      font-size: 12px;
      transition: all 0.2s;
    }
    button:hover {
      background: #1a5490;
    }
    button.active {
      background: #4ecca3;
      color: #1a1a2e;
    }
    #overlay {
      position: absolute;
      top: 10px;
      right: 10px;
      background: rgba(0,0,0,0.7);
      padding: 10px;
      border-radius: 4px;
      font-size: 11px;
      pointer-events: none;
    }
  </style>
</head>
<body>
  <div id="container">
    <div id="canvas-container">
      <canvas id="canvas"></canvas>
      <div id="overlay">
        Left Click: Rotate | Right Click: Pan | Scroll: Zoom
      </div>
    </div>

    <div id="sidebar">
      <div id="header">
        <h1>🎮 Scene Preview</h1>
        <div id="connection-status" class="status">Connecting...</div>
      </div>

      <div id="stats">
        <h3>Statistics</h3>
        <div id="stats-grid">
          <div class="stat">
            <div class="stat-label">Objects</div>
            <div class="stat-value" id="stat-objects">-</div>
          </div>
          <div class="stat">
            <div class="stat-label">Triangles</div>
            <div class="stat-value" id="stat-triangles">-</div>
          </div>
          <div class="stat">
            <div class="stat-label">Lights</div>
            <div class="stat-value" id="stat-lights">-</div>
          </div>
          <div class="stat">
            <div class="stat-label">Animations</div>
            <div class="stat-value" id="stat-animations">-</div>
          </div>
        </div>
      </div>

      <div id="objects">
        <h3>Scene Objects</h3>
        <div id="object-list">Loading...</div>
      </div>

      <div id="controls">
        <button id="btn-grid" class="active">Grid</button>
        <button id="btn-wireframe">Wireframe</button>
      </div>
    </div>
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
    import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

    // Scene setup
    const canvas = document.getElementById('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setSize(canvas.parentElement.clientWidth, canvas.parentElement.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1a2e);
    scene.fog = new THREE.Fog(0x1a1a2e, 20, 100);

    const camera = new THREE.PerspectiveCamera(75, canvas.parentElement.clientWidth / canvas.parentElement.clientHeight, 0.1, 1000);
    camera.position.set(10, 10, 10);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(10, 20, 10);
    directionalLight.castShadow = true;
    scene.add(directionalLight);

    // Grid
    const gridHelper = new THREE.GridHelper(50, 50, 0x4ecca3, 0x16213e);
    scene.add(gridHelper);

    // Axes helper
    const axesHelper = new THREE.AxesHelper(2);
    scene.add(axesHelper);

    // Object tracking
    const objectMeshes = new Map();
    const mixers = new Map();
    const gltfAnimations = new Map();
    const clock = new THREE.Clock();
    const gltfLoader = new GLTFLoader();
    const pendingLoads = new Set();
    let currentSceneData = null;
    let selectedObjectId = null;
    let wireframeMode = false;

    // WebSocket connection
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(wsProtocol + '//' + window.location.host);

    ws.onopen = () => {
      document.getElementById('connection-status').textContent = 'Connected';
      document.getElementById('connection-status').classList.remove('disconnected');
    };

    ws.onclose = () => {
      document.getElementById('connection-status').textContent = 'Disconnected';
      document.getElementById('connection-status').classList.add('disconnected');
      // Try to reconnect
      setTimeout(() => location.reload(), 2000);
    };

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      handleServerMessage(msg);
    };

    function handleServerMessage(msg) {
      switch (msg.type) {
        case 'scene:init':
        case 'scene:update':
          updateScene(msg.data);
          break;
        case 'object:selected':
          // Another client selected an object
          break;
      }
    }

    function updateScene(sceneData) {
      currentSceneData = sceneData;

      // Update stats
      document.getElementById('stat-objects').textContent = sceneData.metadata.nodeCount;
      document.getElementById('stat-triangles').textContent = sceneData.metadata.triangleCount.toLocaleString();
      document.getElementById('stat-lights').textContent = sceneData.lights.length;
      document.getElementById('stat-animations').textContent = sceneData.metadata.animationCount;

      // Update lights
      updateLights(sceneData.lights);

      // Update objects
      updateObjects(sceneData.nodes);

      // Update object list UI
      updateObjectList(sceneData.nodes);

      // Sync animations
      syncAnimations(sceneData.animations || {});
    }

    function syncAnimations(animations) {
      Object.entries(animations).forEach(([key, state]) => {
        if (!state.playing) return;
        const dotIdx = key.indexOf('.');
        if (dotIdx === -1) return;
        const objectId = key.substring(0, dotIdx);
        const clipName = key.substring(dotIdx + 1);
        const mixer = mixers.get(objectId);
        const clips = gltfAnimations.get(objectId);
        if (!mixer || !clips) return;
        const clip = clips.get(clipName);
        if (!clip) return;
        const action = mixer.clipAction(clip);
        if (!action.isRunning()) {
          action.loop = state.loop ? THREE.LoopRepeat : THREE.LoopOnce;
          action.timeScale = state.speed || 1;
          action.play();
        }
      });
    }

    function updateLights(lights) {
      // Remove old lights (keep ambient + directional)
      const toRemove = [];
      scene.traverse((child) => {
        if (child.isPointLight || child.isSpotLight) {
          toRemove.push(child);
        }
      });
      toRemove.forEach((l) => scene.remove(l));

      // Add lights from scene
      lights.forEach((light) => {
        if (light.type === 'point') {
          const pl = new THREE.PointLight(light.color, light.intensity);
          if (light.position) {
            pl.position.set(light.position.x, light.position.y, light.position.z);
          }
          scene.add(pl);
        } else if (light.type === 'spot') {
          const sl = new THREE.SpotLight(light.color, light.intensity);
          if (light.position) {
            sl.position.set(light.position.x, light.position.y, light.position.z);
          }
          scene.add(sl);
        }
      });
    }

    function createGeometry(type, params) {
      params = params || {};
      switch (type) {
        case 'box':
        case 'cube':
          return new THREE.BoxGeometry(params.width||1, params.height||1, params.depth||1);
        case 'sphere':
          return new THREE.SphereGeometry(params.radius||0.5, params.widthSegments||32, params.heightSegments||16);
        case 'cylinder':
          return new THREE.CylinderGeometry(params.radiusTop||0.5, params.radiusBottom||0.5, params.height||1, params.radialSegments||32);
        case 'cone':
          return new THREE.ConeGeometry(params.radius||0.5, params.height||1, params.radialSegments||32);
        case 'torus':
          return new THREE.TorusGeometry(params.radius||0.5, params.tube||0.2, params.radialSegments||16, params.tubularSegments||100);
        case 'plane':
          return new THREE.PlaneGeometry(params.width||1, params.height||1);
        case 'capsule':
          return new THREE.CapsuleGeometry(params.radius||0.5, params.length||1, params.capSegments||4, params.radialSegments||8);
        default:
          return new THREE.BoxGeometry(1, 1, 1);
      }
    }

    function applyNodeTransform(obj, node) {
      const p = node.transform?.position;
      const r = node.transform?.rotation;
      const s = node.transform?.scale;
      if (p) obj.position.set(p.x ?? 0, p.y ?? 0, p.z ?? 0);
      if (r) obj.rotation.set(r.x ?? 0, r.y ?? 0, r.z ?? 0);
      if (s) obj.scale.set(s.x ?? 1, s.y ?? 1, s.z ?? 1);
      obj.visible = node.visible;
    }

    function updateObjects(nodes) {
      const currentIds = new Set(nodes.map((n) => n.id));

      // Remove objects that no longer exist
      objectMeshes.forEach((obj, id) => {
        if (!currentIds.has(id)) {
          if (obj.parent) obj.parent.remove(obj);
          objectMeshes.delete(id);
        }
      });

      // Sort: parents before children so hierarchy can be built top-down
      const sorted = [...nodes].sort((a, b) => {
        if (!a.parentId && b.parentId) return -1;
        if (a.parentId && !b.parentId) return 1;
        return 0;
      });

      sorted.forEach((node) => {
        // Loaded glTF models: fetch and render actual geometry
        if (node.meshData?.sourceUrl) {
          if (objectMeshes.has(node.id)) {
            applyNodeTransform(objectMeshes.get(node.id), node);
          } else if (!pendingLoads.has(node.id)) {
            pendingLoads.add(node.id);
            gltfLoader.load(node.meshData.sourceUrl, (gltf) => {
              pendingLoads.delete(node.id);
              const obj = gltf.scene;
              const desiredParent = node.parentId ? (objectMeshes.get(node.parentId) || scene) : scene;
              desiredParent.add(obj);
              objectMeshes.set(node.id, obj);
              applyNodeTransform(obj, node);
              if (gltf.animations && gltf.animations.length > 0) {
                const mixer = new THREE.AnimationMixer(obj);
                mixers.set(node.id, mixer);
                const clips = new Map();
                gltf.animations.forEach(clip => clips.set(clip.name, clip));
                gltfAnimations.set(node.id, clips);
                // Immediately sync any pending animation state
                if (currentSceneData) syncAnimations(currentSceneData.animations || {});
              }
            }, undefined, (err) => {
              pendingLoads.delete(node.id);
              console.warn('Failed to load model:', node.meshData.sourceUrl, err);
            });
          }
          return;
        }

        // Primitive objects
        let mesh = objectMeshes.get(node.id);
        if (!mesh) {
          const geometry = createGeometry(node.meshData?.geometry || 'box', node.meshData?.geometryParams);
          const matColor = node.meshData?.material?.color || '#888888';
          const material = new THREE.MeshStandardMaterial({
            color: matColor,
            roughness: node.meshData?.material?.roughness ?? 0.5,
            metalness: node.meshData?.material?.metalness ?? 0.0,
            wireframe: wireframeMode,
          });
          mesh = new THREE.Mesh(geometry, material);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          objectMeshes.set(node.id, mesh);
        }

        // Ensure correct parent in hierarchy
        const desiredParent = node.parentId ? (objectMeshes.get(node.parentId) || scene) : scene;
        if (mesh.parent !== desiredParent) {
          if (mesh.parent) mesh.parent.remove(mesh);
          desiredParent.add(mesh);
        }

        applyNodeTransform(mesh, node);

        // Update material
        const matColor = node.meshData?.material?.color || '#888888';
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          if (m.color) m.color.set(matColor);
          if (node.meshData?.material?.roughness !== undefined && 'roughness' in m) m.roughness = node.meshData.material.roughness;
          if (node.meshData?.material?.metalness !== undefined && 'metalness' in m) m.metalness = node.meshData.material.metalness;
          m.wireframe = wireframeMode;
        });
      });
    }

    function updateObjectList(nodes) {
      const listEl = document.getElementById('object-list');

      if (nodes.length === 0) {
        listEl.innerHTML = '<p style="color: #666; font-size: 12px;">No objects in scene</p>';
        return;
      }

      listEl.innerHTML = nodes.map((node) => {
        const pos = node.transform?.position || { x: 0, y: 0, z: 0 };
        const isSelected = node.id === selectedObjectId;
        return \`
          <div class="object-item \${isSelected ? 'selected' : ''}" data-id="\${node.id}">
            <div class="name">\${node.name}</div>
            <div class="type">\${node.meshData?.geometry || 'unknown'}</div>
            <div class="transform">
              [\${(pos.x??0).toFixed(2)}, \${(pos.y??0).toFixed(2)}, \${(pos.z??0).toFixed(2)}]
            </div>
          </div>
        \`;
      }).join('');

      // Add click handlers
      listEl.querySelectorAll('.object-item').forEach((el) => {
        el.addEventListener('click', () => {
          const id = el.dataset.id;
          selectObject(id);
        });
      });
    }

    function selectObject(id) {
      selectedObjectId = id;

      // Update UI
      document.querySelectorAll('.object-item').forEach((el) => {
        el.classList.toggle('selected', el.dataset.id === id);
      });

      // Notify server
      ws.send(JSON.stringify({
        type: 'object:select',
        data: { objectId: id },
      }));
    }

    // Controls
    document.getElementById('btn-grid').addEventListener('click', () => {
      gridHelper.visible = !gridHelper.visible;
      document.getElementById('btn-grid').classList.toggle('active');
    });

    document.getElementById('btn-wireframe').addEventListener('click', () => {
      wireframeMode = !wireframeMode;
      document.getElementById('btn-wireframe').classList.toggle('active');
      objectMeshes.forEach((mesh) => {
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.wireframe = wireframeMode);
        } else {
          mesh.material.wireframe = wireframeMode;
        }
      });
    });

    // Animation loop
    function animate() {
      requestAnimationFrame(animate);
      const delta = clock.getDelta();
      mixers.forEach(m => m.update(delta));
      controls.update();
      renderer.render(scene, camera);
    }

    // Handle resize
    window.addEventListener('resize', () => {
      camera.aspect = canvas.parentElement.clientWidth / canvas.parentElement.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(canvas.parentElement.clientWidth, canvas.parentElement.clientHeight);
    });

    animate();
  </script>
</body>
</html>
    `;
  }
}
