# 3D Scene MCP Server - Quick Start

## Prerequisites

- Node.js 18+ installed
- Claude Code or another MCP-compatible AI client

## Installation

```bash
cd /path/to/3dmcp

# Install dependencies (using pnpm, npm, or yarn)
pnpm install

# Build the TypeScript
pnpm run build
```

## Configuration

Add to your Claude Code MCP configuration (usually `~/.claude/mcp.json` or `.claude/mcp.json` in your project):

```json
{
  "mcpServers": {
    "3d-scene": {
      "name": "3D Scene Creator",
      "command": "node",
      "args": ["/path/to/3dmcp/dist/index.js"],
      "autoApprove": [
        "create_scene",
        "create_primitive",
        "set_transform",
        "load_model",
        "search_assets",
        "get_animations",
        "play_animation",
        "get_scene_state"
      ]
    }
  }
}
```

## Quick Test

After configuring, restart Claude Code or reload MCP tools. Then try:

```
Create a scene called "Demo" with a red cube and a blue sphere.
```

The AI should use the MCP tools to:
1. Call `create_scene` with name "Demo"
2. Call `create_primitive` twice to add the shapes
3. Call `get_scene_state` to verify

## Available Capabilities

### Primitives
- `box`, `sphere`, `cylinder`, `cone`, `torus`, `plane`, `capsule`
- Parameters: size, segments
- Materials: PBR with color, roughness, metalness, textures

### Model Loading
- Load glTF/GLB from URLs
- Load from built-in asset library
- Auto-scale large models
- Skeleton detection

### Animation
- Play/stop animations
- Loop control
- Speed adjustment
- Time seeking
- Works on any rigged glTF model

### Transforms
- Position (x, y, z)
- Rotation (Euler angles in radians)
- Scale
- Parent-child relationships

### Lighting
- Ambient, directional, point, spot
- Color, intensity, shadows

## Built-in Asset Library

Rigged characters with animations:
- `gltf-fox` - Fox with Survey/Walk/Run animations
- `gltf-robot` - Robot with 14+ expressions
- `gltf-cesium-man` - Walking character
- `gltf-rigged-figure` - Simple humanoid

Props:
- `gltf-damaged-helmet` - PBR showcase
- `gltf-flight-helmet` - Vintage helmet
- `gltf-lantern` - Decorative light
- `gltf-water-bottle` - Glass materials

Environment:
- `gltf-sponza` - Large architectural scene

## Example Workflows

### Create a Character Scene
```
Create a scene called "Forest" and load the fox model from the library at position (0,0,0).
Then play its walk animation.
```

### Build Architecture
```
Create a tower scene with:
1. A cylinder for the main tower (radius 2, height 10)
2. A cone roof (radius 2.5, height 3) on top
3. Four small spheres as decorative elements around the base
4. A point light above the tower
```

### Custom Geometry
```
Create a pyramid mesh from these vertices:
Base: (-1,0,-1), (1,0,-1), (1,0,1), (-1,0,1)
Apex: (0,2,0)
Make it gold colored with high metalness.
```

## Troubleshooting

### Server won't start
- Check Node.js version: `node --version` (needs 18+)
- Check build succeeded: `ls dist/index.js` should exist
- Try running directly: `node dist/index.js`

### Models won't load
- Check URL is accessible from your machine
- Ensure format is glTF/GLB or OBJ
- Try the built-in assets first to verify the system works

### Animations not playing
- Verify model has skeleton: search with `hasSkeleton: true`
- Check animation names with `get_animations`
- Some models use different clip names (check response)

## Development

```bash
# Watch mode for development
pnpm run dev

# Test the server
node test-server.js
```

## Architecture Notes

- **Headless Three.js** - No actual rendering window, just scene management
- **Animation Loop** - Runs at 60 FPS internally to update skeletal animations
- **Asset Library** - Fetched from Khronos glTF Sample Models (CC0/CC-BY)
- **Scene Graph** - Full parent-child hierarchy support

## Next Steps

1. Try the examples in `examples.md`
2. Add custom assets to `assetLibrary.ts`
3. Build a preview server using `previewServer.ts` for visualization
4. Extend with CSG operations (`csgHelper.ts`) for boolean geometry
5. Export scenes with `sceneExporter.ts` to glTF/GLB files
