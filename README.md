# 3dmcp - 3D Scene MCP Server

A Model Context Protocol (MCP) server for AI-powered 3D scene creation using Three.js.

## Overview

3dmcp enables AI agents like Claude to create, manipulate, and animate 3D scenes programmatically. It uses a headless Three.js backend to manage scenes without requiring a display, making it suitable for server environments.

## Features

- **3D Primitives**: Create boxes, spheres, cylinders, cones, toruses, planes, and capsules
- **Custom Geometry**: Build meshes from raw vertex data
- **Model Loading**: Load glTF/GLB and OBJ files from URLs or the built-in asset library
- **Skeletal Animation**: Play and control animations on rigged models
- **Scene Graph**: Parent-child hierarchies for complex compositions
- **Materials**: PBR materials with color, roughness, metalness, and texture support
- **Lighting**: Ambient, directional, point, and spot lights
- **Transform Control**: Position, rotation, and scale manipulation
- **Real-time Preview**: Web-based preview server (optional)

## Installation

```bash
# Clone the repository
git clone https://github.com/quantai-dev/3dmcp.git
cd 3dmcp

# Install dependencies
npm install

# Build the TypeScript
npm run build
```

## Configuration

Add to your Claude Code MCP configuration:

```json
{
  "mcpServers": {
    "3d-scene": {
      "name": "3D Scene Creator",
      "description": "Create and animate 3D scenes",
      "command": "node",
      "args": ["/path/to/3dmcp/dist/index.js"]
    }
  }
}
```

## Quick Start

Once configured, ask Claude:

```
Create a scene called "Demo" with a red cube and a blue sphere.
```

## Asset Library

Built-in models from glTF Sample Models:

| ID | Name | Type |
|---|---|---|
| `gltf-fox` | Fox | Character with animations |
| `gltf-robot` | Robot | Character with 14+ expressions |
| `gltf-cesium-man` | Cesium Man | Walking character |
| `gltf-damaged-helmet` | Damaged Helmet | PBR showcase |
| `gltf-sponza` | Sponza | Architectural interior |

## API

### Scene Management
- `create_scene` - Create a new scene
- `get_scene_state` - Get current scene state
- `clear_scene` - Remove all objects

### Object Creation
- `create_primitive` - Create basic shapes
- `create_from_vertices` - Custom mesh from vertex data
- `load_model` - Load external models
- `delete_object` - Remove object

### Asset Library
- `search_assets` - Query by category, tags
- `get_asset_categories` - List categories
- `load_asset_from_library` - Load by ID

### Transforms & Animation
- `set_transform` / `get_transform` - Position, rotation, scale
- `play_animation` / `stop_animation` - Skeletal animation
- `group_objects` / `reparent` - Scene hierarchy

### Rendering
- `set_material` - Apply PBR materials
- `add_light` - Add lighting
- `set_camera` - Configure camera

## Architecture

```
Claude Code  --MCP-->  3dmcp Server  --Three.js-->  Scene Manager
                           |
                           ------>  Asset Library
```

The server runs headless (no display required) with an optional preview server for visualization.

## Dependencies

- `@modelcontextprotocol/sdk` - MCP protocol
- `three` - 3D engine
- `ws` - WebSocket for preview
- `express` - Preview server

## License

MIT License - See LICENSE file.

Sample models from [glTF Sample Models](https://github.com/KhronosGroup/glTF-Sample-Models) (CC0/CC-BY-4.0).

## Author

Created by [Ethan Kuhrts](https://github.com/quantai-dev)

## Links

- [GitHub Repository](https://github.com/quantai-dev/3dmcp)
- [Report Issues](https://github.com/quantai-dev/3dmcp/issues)

---

**Note**: This is an unofficial community project. Not affiliated with Khronos Group or Three.js team.
