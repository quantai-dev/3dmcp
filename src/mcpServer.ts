import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ErrorCode,
  McpError,
} from '@modelcontextprotocol/sdk/types.js';
import { SceneManager } from './sceneManager.js';
import { AssetLibrary } from './assetLibrary.js';
import type {
  Vector3,
  Transform,
  Material,
  Light,
  PrimitiveConfig,
  VertexData,
} from './types.js';

export class SceneMCPServer {
  private server: Server;
  private sceneManager: SceneManager;
  private assetLibrary: AssetLibrary;
  private animationInterval?: NodeJS.Timeout;
  private externalSceneManager: boolean;

  constructor(sceneManager?: SceneManager) {
    this.externalSceneManager = !!sceneManager;
    this.sceneManager = sceneManager || new SceneManager();
    this.assetLibrary = new AssetLibrary();

    this.server = new Server(
      {
        name: '3d-scene-server',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.setupToolHandlers();
    this.setupAnimationLoop();
  }

  private setupAnimationLoop(): void {
    // Run at 60 FPS
    this.animationInterval = setInterval(() => {
      this.sceneManager.updateAnimations();
    }, 1000 / 60);
  }

  private setupToolHandlers(): void {
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [
        // Scene Management
        {
          name: 'create_scene',
          description: 'Create a new empty 3D scene',
          inputSchema: {
            type: 'object',
            properties: {
              name: { type: 'string', description: 'Name of the scene' },
            },
            required: ['name'],
          },
        },
        {
          name: 'get_scene_state',
          description: 'Get the current state of the scene including all objects, lights, and animations',
          inputSchema: {
            type: 'object',
            properties: {},
          },
        },
        {
          name: 'clear_scene',
          description: 'Remove all objects from the current scene',
          inputSchema: {
            type: 'object',
            properties: {},
          },
        },

        // Primitive Creation
        {
          name: 'create_primitive',
          description: 'Create a basic geometric shape (box, sphere, cylinder, cone, torus, plane, capsule)',
          inputSchema: {
            type: 'object',
            properties: {
              type: {
                type: 'string',
                enum: ['box', 'cube', 'sphere', 'cylinder', 'cone', 'torus', 'plane', 'capsule'],
                description: 'Type of primitive to create',
              },
              name: { type: 'string', description: 'Name for the object' },
              parameters: {
                type: 'object',
                description: 'Type-specific parameters (e.g., radius, width, height)',
              },
              position: {
                type: 'object',
                properties: { x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' } },
                description: 'Position in 3D space',
              },
              rotation: {
                type: 'object',
                properties: { x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' } },
                description: 'Rotation in radians (Euler angles)',
              },
              scale: {
                type: 'object',
                properties: { x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' } },
                description: 'Scale factors',
              },
              material: {
                type: 'object',
                properties: {
                  type: { type: 'string', enum: ['standard', 'physical', 'basic'] },
                  color: { type: 'string', description: 'Hex color string' },
                  roughness: { type: 'number', description: '0-1, for standard/physical' },
                  metalness: { type: 'number', description: '0-1, for standard/physical' },
                },
              },
            },
            required: ['type', 'name'],
          },
        },

        // Custom Geometry
        {
          name: 'create_from_vertices',
          description: 'Create a mesh from raw vertex data',
          inputSchema: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              vertexData: {
                type: 'object',
                properties: {
                  positions: { type: 'array', items: { type: 'number' }, description: 'Flat array of x,y,z coordinates' },
                  normals: { type: 'array', items: { type: 'number' }, description: 'Flat array of x,y,z normals (optional)' },
                  uvs: { type: 'array', items: { type: 'number' }, description: 'Flat array of u,v coordinates (optional)' },
                  indices: { type: 'array', items: { type: 'number' }, description: 'Triangle indices (optional, auto-generated if omitted)' },
                },
                required: ['positions'],
              },
              position: { type: 'object', properties: { x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' } } },
              material: { type: 'object' },
            },
            required: ['name', 'vertexData'],
          },
        },

        // Model Loading
        {
          name: 'load_model',
          description: 'Load a 3D model from a URL (glTF/GLB, OBJ supported)',
          inputSchema: {
            type: 'object',
            properties: {
              url: { type: 'string', description: 'URL to the model file' },
              name: { type: 'string', description: 'Name for the loaded object' },
              position: { type: 'object', properties: { x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' } } },
              rotation: { type: 'object', properties: { x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' } } },
              scale: { type: 'object', properties: { x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' } } },
              autoScale: { type: 'boolean', description: 'Automatically scale large models to fit view', default: true },
            },
            required: ['url', 'name'],
          },
        },

        // Asset Library
        {
          name: 'search_assets',
          description: 'Search the asset library for models',
          inputSchema: {
            type: 'object',
            properties: {
              category: { type: 'string', description: 'Filter by category (e.g., characters, vehicles, furniture)' },
              hasSkeleton: { type: 'boolean', description: 'Filter for rigged models' },
              hasAnimations: { type: 'boolean', description: 'Filter for animated models' },
              search: { type: 'string', description: 'Text search query' },
              limit: { type: 'number', default: 20 },
            },
          },
        },
        {
          name: 'get_asset_categories',
          description: 'Get available asset categories',
          inputSchema: { type: 'object', properties: {} },
        },
        {
          name: 'load_asset_from_library',
          description: 'Load a model from the asset library by ID. Use search_assets first to find asset IDs.',
          inputSchema: {
            type: 'object',
            properties: {
              assetId: { type: 'string', description: 'The asset id from search_assets results (also accepted as "id")' },
              id: { type: 'string', description: 'Alias for assetId — either field is accepted' },
              name: { type: 'string', description: 'Name for the loaded object in the scene' },
              position: { type: 'object', properties: { x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' } } },
            },
            required: ['name'],
          },
        },

        // Transform Operations
        {
          name: 'set_transform',
          description: 'Set the position, rotation, or scale of an object',
          inputSchema: {
            type: 'object',
            properties: {
              objectId: { type: 'string' },
              position: { type: 'object', properties: { x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' } } },
              rotation: { type: 'object', properties: { x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' } } },
              scale: { type: 'object', properties: { x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' } } },
            },
            required: ['objectId'],
          },
        },
        {
          name: 'get_transform',
          description: 'Get the current transform of an object',
          inputSchema: {
            type: 'object',
            properties: {
              objectId: { type: 'string' },
            },
            required: ['objectId'],
          },
        },
        {
          name: 'delete_object',
          description: 'Remove an object from the scene',
          inputSchema: {
            type: 'object',
            properties: {
              objectId: { type: 'string' },
            },
            required: ['objectId'],
          },
        },
        {
          name: 'reparent',
          description: 'Change the parent of an object (for hierarchy)',
          inputSchema: {
            type: 'object',
            properties: {
              childId: { type: 'string', description: 'Object to reparent' },
              parentId: { type: 'string', description: 'New parent object (null for root)' },
            },
            required: ['childId'],
          },
        },

        // Animation
        {
          name: 'get_animations',
          description: 'Get available animations for an object',
          inputSchema: {
            type: 'object',
            properties: {
              objectId: { type: 'string' },
            },
            required: ['objectId'],
          },
        },
        {
          name: 'play_animation',
          description: 'Play a skeletal animation on a loaded model (glTF/GLB). For animating primitives, use animate_object instead.',
          inputSchema: {
            type: 'object',
            properties: {
              objectId: { type: 'string' },
              clipName: { type: 'string' },
              loop: { type: 'boolean', default: true },
              speed: { type: 'number', default: 1.0 },
              time: { type: 'number', description: 'Start time in seconds' },
            },
            required: ['objectId', 'clipName'],
          },
        },
        {
          name: 'stop_animation',
          description: 'Stop a skeletal animation (provide objectId + clipName) or a property animation (provide animId returned by animate_object)',
          inputSchema: {
            type: 'object',
            properties: {
              objectId: { type: 'string', description: 'Object ID (for skeletal animations)' },
              clipName: { type: 'string', description: 'Clip name (for skeletal animations)' },
              animId: { type: 'string', description: 'Animation ID returned by animate_object (for property animations)' },
            },
          },
        },
        {
          name: 'animate_object',
          description: 'Animate an object\'s position, rotation, or scale with keyframes. Works on any object including primitives. Returns an animId to stop it later.',
          inputSchema: {
            type: 'object',
            properties: {
              objectId: { type: 'string' },
              duration: { type: 'number', description: 'Animation duration in seconds' },
              loop: { type: 'boolean', default: true },
              speed: { type: 'number', default: 1.0 },
              position: {
                type: 'object',
                description: 'Keyframe track for position',
                properties: {
                  times: { type: 'array', items: { type: 'number' }, description: 'Keyframe times in seconds' },
                  values: { type: 'array', items: { type: 'object', properties: { x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' } } }, description: 'Position at each keyframe' },
                },
                required: ['times', 'values'],
              },
              rotation: {
                type: 'object',
                description: 'Keyframe track for rotation (Euler radians)',
                properties: {
                  times: { type: 'array', items: { type: 'number' } },
                  values: { type: 'array', items: { type: 'object', properties: { x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' } } } },
                },
                required: ['times', 'values'],
              },
              scale: {
                type: 'object',
                description: 'Keyframe track for scale',
                properties: {
                  times: { type: 'array', items: { type: 'number' } },
                  values: { type: 'array', items: { type: 'object', properties: { x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' } } } },
                },
                required: ['times', 'values'],
              },
            },
            required: ['objectId', 'duration'],
          },
        },
        {
          name: 'set_animation_time',
          description: 'Seek to a specific time in an animation',
          inputSchema: {
            type: 'object',
            properties: {
              objectId: { type: 'string' },
              clipName: { type: 'string' },
              time: { type: 'number' },
            },
            required: ['objectId', 'clipName', 'time'],
          },
        },

        // Materials
        {
          name: 'set_material',
          description: 'Apply a material to an object',
          inputSchema: {
            type: 'object',
            properties: {
              objectId: { type: 'string' },
              material: {
                type: 'object',
                properties: {
                  type: { type: 'string', enum: ['standard', 'physical', 'basic'] },
                  color: { type: 'string', description: 'Hex color (e.g., #ff0000)' },
                  roughness: { type: 'number', description: '0-1' },
                  metalness: { type: 'number', description: '0-1' },
                  textureUrl: { type: 'string' },
                  normalMapUrl: { type: 'string' },
                },
                required: ['type'],
              },
            },
            required: ['objectId', 'material'],
          },
        },

        // Lighting
        {
          name: 'add_light',
          description: 'Add a light to the scene',
          inputSchema: {
            type: 'object',
            properties: {
              type: { type: 'string', enum: ['ambient', 'directional', 'point', 'spot'] },
              intensity: { type: 'number', default: 1 },
              color: { type: 'string', default: '#ffffff' },
              position: { type: 'object', properties: { x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' } } },
              target: { type: 'object', properties: { x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' } }, description: 'For directional/spot lights' },
              castShadow: { type: 'boolean' },
            },
            required: ['type'],
          },
        },
        {
          name: 'set_camera',
          description: 'Configure the scene camera',
          inputSchema: {
            type: 'object',
            properties: {
              position: { type: 'object', properties: { x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' } } },
              target: { type: 'object', properties: { x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' } } },
              fov: { type: 'number', description: 'Field of view in degrees' },
            },
            required: ['position', 'target'],
          },
        },

        {
          name: 'group_objects',
          description: 'Create a parent-child relationship between objects so moving the parent moves all children',
          inputSchema: {
            type: 'object',
            properties: {
              parentId: { type: 'string', description: 'ID of the parent object (also accepted as "parent")' },
              childIds: { type: 'array', items: { type: 'string' }, description: 'Array of child object IDs (also accepted as "children")' },
            },
            required: ['parentId', 'childIds'],
          },
        },
      ],
    }));

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;
      // Normalize snake_case to camelCase so either convention works (e.g. object_id → objectId)
      const rawParams = (args || {}) as Record<string, any>;
      const params: Record<string, any> = {};
      for (const [key, value] of Object.entries(rawParams)) {
        const camelKey = key.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
        params[camelKey] = value;
        if (camelKey !== key) params[key] = value; // keep original too
      }

      try {
        switch (name) {
          // Scene Management
          case 'create_scene': {
            const sceneId = this.sceneManager.createScene(params.name as string);
            return {
              content: [
                { type: 'text', text: `Created scene "${params.name}" with ID: ${sceneId}` },
              ],
            };
          }

          case 'get_scene_state': {
            const state = this.sceneManager.getSceneSnapshot();
            return {
              content: [
                { type: 'text', text: JSON.stringify(state, null, 2) },
              ],
            };
          }

          case 'clear_scene': {
            this.sceneManager.clearScene();
            return {
              content: [{ type: 'text', text: 'Scene cleared' }],
            };
          }

          // Primitive Creation
          case 'create_primitive': {
            const rawType = params.type as string;
            const config: PrimitiveConfig = {
              type: (rawType === 'cube' ? 'box' : rawType) as PrimitiveConfig['type'],
              parameters: (params.parameters as Record<string, number>) || {},
            };

            // Set default parameters based on type
            switch (config.type) {
              case 'box':
                config.parameters = { width: 1, height: 1, depth: 1, ...config.parameters };
                break;
              case 'sphere':
                config.parameters = { radius: 1, widthSegments: 32, heightSegments: 16, ...config.parameters };
                break;
              case 'cylinder':
                config.parameters = { radiusTop: 1, radiusBottom: 1, height: 1, radialSegments: 32, ...config.parameters };
                break;
              case 'cone':
                config.parameters = { radius: 1, height: 1, radialSegments: 32, ...config.parameters };
                break;
              case 'torus':
                config.parameters = { radius: 1, tube: 0.4, radialSegments: 16, tubularSegments: 100, ...config.parameters };
                break;
              case 'plane':
                config.parameters = { width: 1, height: 1, ...config.parameters };
                break;
              case 'capsule':
                config.parameters = { radius: 1, length: 1, capSegments: 4, radialSegments: 8, ...config.parameters };
                break;
            }

            const transform: Transform = {};
            if (params.position) transform.position = params.position as Vector3;
            if (params.rotation) transform.rotation = params.rotation as Vector3;
            if (params.scale) transform.scale = params.scale as Vector3;

            const material = params.material as Material | undefined;

            const id = this.sceneManager.createPrimitive(
              config,
              params.name as string,
              transform,
              material
            );

            return {
              content: [
                { type: 'text', text: `Created ${config.type} "${params.name}" with ID: ${id}` },
              ],
            };
          }

          case 'create_from_vertices': {
            const vertexDataInput = (params.vertexData || {}) as Record<string, any>;
            const vertexData: VertexData = {
              positions: (vertexDataInput.positions || []) as number[],
              normals: (vertexDataInput.normals || []) as number[],
              uvs: (vertexDataInput.uvs || []) as number[],
              indices: (vertexDataInput.indices || []) as number[],
            };

            const transform: Transform = {};
            if (params.position) transform.position = params.position as Vector3;

            const id = this.sceneManager.createFromVertexData(
              vertexData,
              params.name as string,
              transform,
              params.material as Material
            );

            return {
              content: [
                { type: 'text', text: `Created custom mesh "${params.name}" with ID: ${id}` },
              ],
            };
          }

          // Model Loading
          case 'load_model': {
            const transform: Transform = {};
            if (params.position) transform.position = params.position as Vector3;
            if (params.rotation) transform.rotation = params.rotation as Vector3;
            if (params.scale) transform.scale = params.scale as Vector3;

            const id = await this.sceneManager.loadModel(
              params.url as string,
              params.name as string,
              transform,
              (params.autoScale as boolean) ?? true
            );

            const animations = this.sceneManager.getAnimations(id);

            return {
              content: [
                {
                  type: 'text',
                  text: `Loaded model "${params.name}" with ID: ${id}\nAvailable animations: ${animations.join(', ') || 'none'}`,
                },
              ],
            };
          }

          // Asset Library
          case 'search_assets': {
            const results = await this.assetLibrary.search({
              category: params.category as string | undefined,
              hasSkeleton: params.hasSkeleton as boolean | undefined,
              hasAnimations: params.hasAnimations as boolean | undefined,
              search: params.search as string | undefined,
            });

            const limited = results.slice(0, (params.limit as number) ?? 20);

            return {
              content: [
                { type: 'text', text: JSON.stringify(limited, null, 2) },
              ],
            };
          }

          case 'get_asset_categories': {
            const categories = this.assetLibrary.getCategories();
            return {
              content: [
                { type: 'text', text: JSON.stringify(categories, null, 2) },
              ],
            };
          }

          case 'load_asset_from_library': {
            // Accept both 'assetId' and 'id' since search_assets returns items with 'id'
            const assetId = (params.assetId || params.id) as string | undefined;
            if (!assetId) {
              return {
                content: [{ type: 'text', text: 'Error: assetId is required. Use search_assets to find valid IDs, then pass the asset\'s id field as assetId.' }],
                isError: true,
              };
            }
            const asset = this.assetLibrary.getById(assetId);
            if (!asset) {
              const allIds = this.assetLibrary.getAll().map((a) => a.id).join(', ');
              return {
                content: [{ type: 'text', text: `Asset "${assetId}" not found. Available IDs: ${allIds}` }],
                isError: true,
              };
            }

            const transform: Transform = {};
            if (params.position) transform.position = params.position as Vector3;

            const id = await this.sceneManager.loadModel(
              asset.url,
              (params.name as string) || asset.name,
              transform
            );

            return {
              content: [
                {
                  type: 'text',
                  text: `Loaded asset "${asset.name}" (${asset.id}) with scene ID: ${id}`,
                },
              ],
            };
          }

          // Transform
          case 'set_transform': {
            const transform: Transform = {};
            if (params.position) transform.position = params.position as Vector3;
            if (params.rotation) transform.rotation = params.rotation as Vector3;
            if (params.scale) transform.scale = params.scale as Vector3;

            this.sceneManager.setTransform(params.objectId as string, transform);

            return {
              content: [
                { type: 'text', text: `Updated transform for ${params.objectId}` },
              ],
            };
          }

          case 'get_transform': {
            const transform = this.sceneManager.getTransform(params.objectId as string);
            return {
              content: [
                { type: 'text', text: JSON.stringify(transform, null, 2) },
              ],
            };
          }

          case 'delete_object': {
            this.sceneManager.deleteObject(params.objectId as string);
            return {
              content: [{ type: 'text', text: `Deleted object ${params.objectId}` }],
            };
          }

          case 'reparent': {
            const childId = (params.childId || params.child) as string;
            const parentId = (params.parentId || params.parent || params.newParentId || null) as string | null;
            if (!childId) {
              return {
                content: [{ type: 'text', text: 'Error: childId is required' }],
                isError: true,
              };
            }
            this.sceneManager.reparent(childId, parentId);
            return {
              content: [
                { type: 'text', text: `Reparented ${childId} to ${parentId || 'root'}` },
              ],
            };
          }

          // Animation
          case 'get_animations': {
            const skeletalAnims = this.sceneManager.getAnimations(params.objectId as string);
            const propertyAnims = this.sceneManager.getPropertyAnimations(params.objectId as string);

            if (skeletalAnims.length === 0 && propertyAnims.length === 0) {
              return {
                content: [{
                  type: 'text',
                  text: 'No animations on this object.\n' +
                    '- For primitives/custom meshes: use animate_object to create keyframe animations\n' +
                    '- For glTF models with built-in clips: use play_animation with a clipName',
                }],
              };
            }

            const lines: string[] = [];
            if (skeletalAnims.length > 0) {
              lines.push(`Skeletal clips (use play_animation): ${skeletalAnims.join(', ')}`);
            }
            if (propertyAnims.length > 0) {
              const desc = propertyAnims.map((a) =>
                `${a.id} (${a.playing ? 'playing' : 'stopped'}, t=${a.currentTime.toFixed(2)}/${a.duration}s${a.loop ? ', loop' : ''})`
              ).join(', ');
              lines.push(`Active property animations (use stop_animation with animId): ${desc}`);
            }
            return {
              content: [{ type: 'text', text: lines.join('\n') }],
            };
          }

          case 'play_animation': {
            if (!params.objectId) {
              return {
                content: [{
                  type: 'text',
                  text: 'Error: objectId is required. Note: play_animation is for skeletal animations on loaded glTF models. ' +
                    'For keyframe animations on primitives, use animate_object (which auto-plays and returns an animId).',
                }],
                isError: true,
              };
            }
            this.sceneManager.playAnimation(params.objectId as string, params.clipName as string, {
              loop: (params.loop as boolean) ?? true,
              speed: (params.speed as number) ?? 1.0,
              time: params.time as number | undefined,
            });
            return {
              content: [
                { type: 'text', text: `Playing "${params.clipName}" on ${params.objectId}` },
              ],
            };
          }

          case 'stop_animation': {
            if (params.animId) {
              this.sceneManager.stopPropertyAnimation(params.animId as string);
              return {
                content: [{ type: 'text', text: `Stopped property animation ${params.animId}` }],
              };
            }
            this.sceneManager.stopAnimation(params.objectId as string, params.clipName as string);
            return {
              content: [
                { type: 'text', text: `Stopped "${params.clipName}" on ${params.objectId}` },
              ],
            };
          }

          case 'animate_object': {
            const tracks: {
              position?: { times: number[]; values: { x: number; y: number; z: number }[] };
              rotation?: { times: number[]; values: { x: number; y: number; z: number }[] };
              scale?: { times: number[]; values: { x: number; y: number; z: number }[] };
            } = {};
            if (params.position) tracks.position = params.position as typeof tracks.position;
            if (params.rotation) tracks.rotation = params.rotation as typeof tracks.rotation;
            if (params.scale) tracks.scale = params.scale as typeof tracks.scale;

            const animId = this.sceneManager.animateObject(
              params.objectId as string,
              tracks,
              {
                duration: params.duration as number,
                loop: (params.loop as boolean) ?? true,
                speed: (params.speed as number) ?? 1.0,
              }
            );
            return {
              content: [
                { type: 'text', text: `Started property animation on ${params.objectId}. Animation ID: ${animId} (use this with stop_animation to stop it)` },
              ],
            };
          }

          case 'set_animation_time': {
            this.sceneManager.setAnimationTime(
              params.objectId as string,
              params.clipName as string,
              params.time as number
            );
            return {
              content: [
                { type: 'text', text: `Set animation time to ${params.time}s` },
              ],
            };
          }

          // Materials
          case 'set_material': {
            this.sceneManager.setMaterial(params.objectId as string, params.material as Material);
            return {
              content: [
                { type: 'text', text: `Applied material to ${params.objectId}` },
              ],
            };
          }

          // Lighting
          case 'add_light': {
            const light: Light = {
              type: params.type as Light['type'],
              intensity: (params.intensity as number) ?? 1,
              color: (params.color as string) ?? '#ffffff',
            };
            if (params.position) light.position = params.position as Vector3;
            if (params.target) light.target = params.target as Vector3;
            if (params.castShadow !== undefined) light.castShadow = params.castShadow as boolean;

            const id = this.sceneManager.addLight(light);
            return {
              content: [{ type: 'text', text: `Added ${params.type} light with ID: ${id}` }],
            };
          }

          case 'set_camera': {
            this.sceneManager.setCamera({
              type: 'perspective',
              position: params.position as Vector3,
              target: params.target as Vector3,
              fov: (params.fov as number) ?? 75,
            });
            return {
              content: [{ type: 'text', text: 'Camera updated' }],
            };
          }

          // Grouping
          case 'group_objects': {
            const parentId = (params.parentId || params.parent) as string;
            const childIds = (params.childIds || params.children || []) as string[];
            if (!parentId) {
              return {
                content: [{ type: 'text', text: 'Error: parentId is required' }],
                isError: true,
              };
            }
            for (const childId of childIds) {
              this.sceneManager.reparent(childId, parentId);
            }
            return {
              content: [
                { type: 'text', text: `Grouped ${childIds.length} objects under ${parentId}` },
              ],
            };
          }

          default:
            throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [{ type: 'text', text: `Error: ${message}` }],
          isError: true,
        };
      }
    });
  }

  async run(): Promise<void> {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('3D Scene MCP Server running on stdio');
  }

  dispose(): void {
    if (this.animationInterval) {
      clearInterval(this.animationInterval);
    }
  }
}
