# Example Usage Scenarios

## 1. Create a Simple Scene with Primitives

```typescript
// Create the scene
await use_mcp_tool("3d-scene", "create_scene", { name: "Simple Scene" });

// Ground plane
await use_mcp_tool("3d-scene", "create_primitive", {
  type: "plane",
  name: "Ground",
  parameters: { width: 20, height: 20 },
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: -Math.PI / 2, y: 0, z: 0 },
  material: { type: "standard", color: "#3a3a3a", roughness: 0.8 }
});

// A red cube
await use_mcp_tool("3d-scene", "create_primitive", {
  type: "box",
  name: "Cube",
  parameters: { width: 1, height: 1, depth: 1 },
  position: { x: 0, y: 0.5, z: 0 },
  material: { type: "standard", color: "#ff4444", roughness: 0.3 }
});

// A blue sphere
await use_mcp_tool("3d-scene", "create_primitive", {
  type: "sphere",
  name: "Sphere",
  parameters: { radius: 0.5, widthSegments: 32, heightSegments: 16 },
  position: { x: 2, y: 0.5, z: 1 },
  material: { type: "physical", color: "#4488ff", roughness: 0.1, metalness: 0.5 }
});

// Add lighting
await use_mcp_tool("3d-scene", "add_light", {
  type: "directional",
  intensity: 1.2,
  color: "#ffffff",
  position: { x: 5, y: 10, z: 5 },
  castShadow: true
});

// Position camera
await use_mcp_tool("3d-scene", "set_camera", {
  position: { x: 5, y: 5, z: 5 },
  target: { x: 0, y: 0, z: 0 },
  fov: 60
});

// Get scene state
const state = await use_mcp_tool("3d-scene", "get_scene_state", {});
console.log(JSON.stringify(state.metadata, null, 2));
```

## 2. Load an Animated Character

```typescript
await use_mcp_tool("3d-scene", "create_scene", { name: "Animation Test" });

// Search for animated characters
const results = await use_mcp_tool("3d-scene", "search_assets", {
  category: "characters",
  hasSkeleton: true,
  hasAnimations: true,
  limit: 5
});

// Load the robot
const robotResult = await use_mcp_tool("3d-scene", "load_asset_from_library", {
  assetId: "gltf-robot",
  name: "My Robot",
  position: { x: 0, y: 0, z: 0 }
});

// Extract the object ID from the response
const objectId = robotResult.content[0].text.match(/scene ID: (\S+)/)?.[1];

// Get available animations
const anims = await use_mcp_tool("3d-scene", "get_animations", { objectId });
// Response: "Available animations: Dance, Death, Idle, Jump, No, Punch, Running, Sitting, Standing, ThumbUp, Walk, Wave, WalkJump, Yes"

// Play walking animation
await use_mcp_tool("3d-scene", "play_animation", {
  objectId,
  clipName: "Walk",
  loop: true,
  speed: 1.0
});

// Later: switch to idle
await use_mcp_tool("3d-scene", "stop_animation", { objectId, clipName: "Walk" });
await use_mcp_tool("3d-scene", "play_animation", {
  objectId,
  clipName: "Idle",
  loop: true
});
```

## 3. Build a Structure from Primitives

```typescript
await use_mcp_tool("3d-scene", "create_scene", { name: "Tower" });

// Base
const base = await use_mcp_tool("3d-scene", "create_primitive", {
  type: "box",
  name: "Base",
  parameters: { width: 4, height: 0.5, depth: 4 },
  position: { x: 0, y: 0.25, z: 0 },
  material: { type: "standard", color: "#555555" }
});

// Tower body
const body = await use_mcp_tool("3d-scene", "create_primitive", {
  type: "cylinder",
  name: "Body",
  parameters: { radiusTop: 1.2, radiusBottom: 1.5, height: 6, radialSegments: 8 },
  position: { x: 0, y: 3.5, z: 0 },
  material: { type: "standard", color: "#888888" }
});

// Windows (small boxes)
for (let i = 0; i < 4; i++) {
  const angle = (i / 4) * Math.PI * 2;
  const x = Math.cos(angle) * 1.3;
  const z = Math.sin(angle) * 1.3;

  await use_mcp_tool("3d-scene", "create_primitive", {
    type: "box",
    name: `Window${i}`,
    parameters: { width: 0.3, height: 0.8, depth: 0.1 },
    position: { x, y: 4, z },
    rotation: { x: 0, y: -angle, z: 0 },
    material: { type: "physical", color: "#2244aa", roughness: 0.1 }
  });
}

// Roof
await use_mcp_tool("3d-scene", "create_primitive", {
  type: "cone",
  name: "Roof",
  parameters: { radius: 1.8, height: 2, radialSegments: 8 },
  position: { x: 0, y: 7.5, z: 0 },
  material: { type: "standard", color: "#8b4513", roughness: 0.9 }
});

// Flagpole
await use_mcp_tool("3d-scene", "create_primitive", {
  type: "cylinder",
  name: "Flagpole",
  parameters: { radiusTop: 0.05, radiusBottom: 0.05, height: 2 },
  position: { x: 0, y: 9, z: 0 },
  material: { type: "standard", color: "#dddddd", metalness: 0.8 }
});

// Flag
await use_mcp_tool("3d-scene", "create_primitive", {
  type: "plane",
  name: "Flag",
  parameters: { width: 1, height: 0.6 },
  position: { x: 0.6, y: 9.5, z: 0 },
  material: { type: "standard", color: "#cc0000" }
});

// Group everything under the base
await use_mcp_tool("3d-scene", "group_objects", {
  parentId: base,
  childIds: [body, /* ... add other IDs ... */]
});
```

## 4. Custom Geometry - Low Poly Terrain

```typescript
// Generate a simple terrain mesh
function generateTerrain(width, depth, segments) {
  const positions = [];
  const indices = [];
  const normals = [];
  const uvs = [];

  const verticesPerRow = segments + 1;

  // Generate vertices with height noise
  for (let z = 0; z <= depth; z += depth / segments) {
    for (let x = 0; x <= width; x += width / segments) {
      // Simple noise function
      const height = Math.sin(x * 0.5) * Math.cos(z * 0.5) * 0.5;

      positions.push(x - width / 2, height, z - depth / 2);
      normals.push(0, 1, 0);
      uvs.push(x / width, z / depth);
    }
  }

  // Generate indices
  for (let z = 0; z < segments; z++) {
    for (let x = 0; x < segments; x++) {
      const a = z * verticesPerRow + x;
      const b = a + 1;
      const c = (z + 1) * verticesPerRow + x;
      const d = c + 1;

      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  return { positions, indices, normals, uvs };
}

const terrainData = generateTerrain(10, 10, 20);

await use_mcp_tool("3d-scene", "create_from_vertices", {
  name: "Terrain",
  vertexData: terrainData,
  material: {
    type: "standard",
    color: "#228822",
    roughness: 1.0
  }
});
```

## 5. PBR Material Showcase

```typescript
await use_mcp_tool("3d-scene", "create_scene", { name: "PBR Materials" });

// Arrange spheres with different PBR properties
const materials = [
  { name: "Gold", color: "#ffd700", metalness: 1.0, roughness: 0.1 },
  { name: "Copper", color: "#b87333", metalness: 1.0, roughness: 0.3 },
  { name: "Iron", color: "#a0a0a0", metalness: 0.9, roughness: 0.4 },
  { name: "Plastic", color: "#ff0000", metalness: 0.0, roughness: 0.1 },
  { name: "Rubber", color: "#333333", metalness: 0.0, roughness: 0.9 },
  { name: "Concrete", color: "#888888", metalness: 0.0, roughness: 1.0 },
];

for (let i = 0; i < materials.length; i++) {
  const mat = materials[i];
  const x = (i - materials.length / 2) * 1.5;

  await use_mcp_tool("3d-scene", "create_primitive", {
    type: "sphere",
    name: mat.name,
    parameters: { radius: 0.5 },
    position: { x, y: 0.5, z: 0 },
    material: {
      type: "physical",
      color: mat.color,
      metalness: mat.metalness,
      roughness: mat.roughness
    }
  });
}

// Add multiple lights for PBR
await use_mcp_tool("3d-scene", "add_light", {
  type: "ambient",
  intensity: 0.3,
  color: "#ffffff"
});

await use_mcp_tool("3d-scene", "add_light", {
  type: "point",
  intensity: 1,
  color: "#ffeecc",
  position: { x: 5, y: 5, z: 5 }
});

await use_mcp_tool("3d-scene", "add_light", {
  type: "point",
  intensity: 0.5,
  color: "#ccddff",
  position: { x: -5, y: 3, z: -5 }
});
```

## 6. Loading External Models

```typescript
await use_mcp_tool("3d-scene", "create_scene", { name: "External Models" });

// Load a GLB from any URL
await use_mcp_tool("3d-scene", "load_model", {
  url: "https://example.com/model.glb",
  name: "Custom Model",
  position: { x: 0, y: 0, z: 0 },
  scale: { x: 1, y: 1, z: 1 },
  autoScale: true
});

// Load an OBJ file
await use_mcp_tool("3d-scene", "load_model", {
  url: "https://example.com/model.obj",
  name: "OBJ Model",
  position: { x: 5, y: 0, z: 0 }
});
```

## 7. Animation Control with Transitions

```typescript
// Setup scene with animated character
await use_mcp_tool("3d-scene", "create_scene", { name: "Animation Control" });

const fox = await use_mcp_tool("3d-scene", "load_asset_from_library", {
  assetId: "gltf-fox",
  name: "Fox",
  position: { x: 0, y: 0, z: 0 }
});

const objectId = /* extract ID */;

// Get animations
const anims = await use_mcp_tool("3d-scene", "get_animations", { objectId });
// Result: ["Survey", "Walk", "Run"]

// Survey (idle)
await use_mcp_tool("3d-scene", "play_animation", {
  objectId,
  clipName: "Survey",
  loop: true
});

// After 3 seconds, transition to walk
setTimeout(() => {
  use_mcp_tool("3d-scene", "stop_animation", { objectId, clipName: "Survey" });
  use_mcp_tool("3d-scene", "play_animation", {
    objectId,
    clipName: "Walk",
    loop: true,
    speed: 0.5
  });
}, 3000);

// Then run
setTimeout(() => {
  use_mcp_tool("3d-scene", "set_animation_time", {
    objectId,
    clipName: "Walk",
    time: 0 // Reset time
  });
  use_mcp_tool("3d-scene", "play_animation", {
    objectId,
    clipName: "Run",
    loop: true,
    speed: 1.2
  });
}, 6000);
```

## 8. Scene Graph - Parent-Child Relationships

```typescript
await use_mcp_tool("3d-scene", "create_scene", { name: "Hierarchy" });

// Create a parent (rotating platform)
const platform = await use_mcp_tool("3d-scene", "create_primitive", {
  type: "cylinder",
  name: "Platform",
  parameters: { radiusTop: 3, radiusBottom: 3, height: 0.2 },
  position: { x: 0, y: 0, z: 0 },
  material: { type: "standard", color: "#333333" }
});

// Add children that will move with the parent
const child1 = await use_mcp_tool("3d-scene", "create_primitive", {
  type: "box",
  name: "Child1",
  parameters: { width: 0.5, height: 1, depth: 0.5 },
  position: { x: 2, y: 0.5, z: 0 },
  material: { type: "standard", color: "#ff0000" }
});

const child2 = await use_mcp_tool("3d-scene", "create_primitive", {
  type: "sphere",
  name: "Child2",
  parameters: { radius: 0.3 },
  position: { x: -2, y: 0.3, z: 0 },
  material: { type: "standard", color: "#00ff00" }
});

// Reparent them to the platform
await use_mcp_tool("3d-scene", "reparent", {
  childId,
  parentId: platform
});

await use_mcp_tool("3d-scene", "reparent", {
  childId: child2,
  parentId: platform
});

// Now when we rotate the platform, children move with it
// (In a real implementation, you'd animate the platform rotation)
```

## 9. Complete Example - Simple Game Level

```typescript
await use_mcp_tool("3d-scene", "create_scene", { name: "Game Level" });

// Ground
await use_mcp_tool("3d-scene", "create_primitive", {
  type: "plane",
  name: "Ground",
  parameters: { width: 50, height: 50 },
  rotation: { x: -Math.PI / 2, y: 0, z: 0 },
  material: { type: "standard", color: "#3d5c3d", roughness: 1 }
});

// Walls
const wallPositions = [
  { x: 0, z: 20, w: 40, h: 1 },
  { x: 0, z: -20, w: 40, h: 1 },
  { x: 20, z: 0, w: 1, h: 40 },
  { x: -20, z: 0, w: 1, h: 40 },
];

for (const wall of wallPositions) {
  await use_mcp_tool("3d-scene", "create_primitive", {
    type: "box",
    name: "Wall",
    parameters: { width: wall.w, height: 3, depth: wall.h },
    position: { x: wall.x, y: 1.5, z: wall.z },
    material: { type: "standard", color: "#5c3d3d" }
  });
}

// Obstacles
for (let i = 0; i < 10; i++) {
  const x = (Math.random() - 0.5) * 30;
  const z = (Math.random() - 0.5) * 30;

  await use_mcp_tool("3d-scene", "create_primitive", {
    type: "cylinder",
    name: `Obstacle${i}`,
    parameters: { radiusTop: 1, radiusBottom: 1, height: 2 },
    position: { x, y: 1, z },
    material: { type: "standard", color: "#888888" }
  });
}

// Collectibles (coins)
for (let i = 0; i < 5; i++) {
  const x = (Math.random() - 0.5) * 25;
  const z = (Math.random() - 0.5) * 25;

  await use_mcp_tool("3d-scene", "create_primitive", {
    type: "cylinder",
    name: `Coin${i}`,
    parameters: { radiusTop: 0.3, radiusBottom: 0.3, height: 0.05 },
    position: { x, y: 0.5, z },
    rotation: { x: Math.PI / 2, y: 0, z: 0 },
    material: { type: "physical", color: "#ffd700", metalness: 1, roughness: 0.1 }
  });
}

// Lighting
await use_mcp_tool("3d-scene", "add_light", {
  type: "directional",
  intensity: 1,
  color: "#ffffff",
  position: { x: 10, y: 20, z: 10 },
  castShadow: true
});

await use_mcp_tool("3d-scene", "add_light", {
  type: "ambient",
  intensity: 0.4,
  color: "#404040"
});

// Camera overview
await use_mcp_tool("3d-scene", "set_camera", {
  position: { x: 0, y: 25, z: 25 },
  target: { x: 0, y: 0, z: 0 },
  fov: 60
});
```
