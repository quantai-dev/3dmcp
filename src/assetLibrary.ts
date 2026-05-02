import type { AssetLibraryItem, AssetQuery } from './types.js';

// Default asset library with glTF sample models and other open source assets
const DEFAULT_ASSETS: AssetLibraryItem[] = [
  // glTF Sample Models - Characters
  {
    id: 'gltf-fox',
    name: 'Fox',
    category: 'characters',
    tags: ['animal', 'animated', 'low-poly'],
    url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/Fox/glTF-Binary/Fox.glb',
    format: 'glb',
    hasSkeleton: true,
    hasAnimations: true,
    thumbnail: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/Fox/screenshot/screenshot.jpg',
    license: 'CC0',
    polyCount: 800,
  },
  {
    id: 'gltf-robot',
    name: 'Robot',
    category: 'characters',
    tags: ['robot', 'mechanical', 'animated'],
    url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/RobotExpressive/glTF-Binary/RobotExpressive.glb',
    format: 'glb',
    hasSkeleton: true,
    hasAnimations: true,
    thumbnail: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/RobotExpressive/screenshot/screenshot.jpg',
    license: 'CC0',
    polyCount: 15000,
  },
  {
    id: 'gltf-cesium-man',
    name: 'Cesium Man',
    category: 'characters',
    tags: ['human', 'walk', 'animated'],
    url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/CesiumMan/glTF-Binary/CesiumMan.glb',
    format: 'glb',
    hasSkeleton: true,
    hasAnimations: true,
    thumbnail: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/CesiumMan/screenshot/screenshot.jpg',
    license: 'CC-BY-4.0',
    polyCount: 4000,
  },

  // Vehicles
  {
    id: 'gltf-avocado',
    name: 'Avocado',
    category: 'food',
    tags: ['food', 'pbr', 'static'],
    url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/Avocado/glTF-Binary/Avocado.glb',
    format: 'glb',
    hasSkeleton: false,
    hasAnimations: false,
    thumbnail: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/Avocado/screenshot/screenshot.jpg',
    license: 'CC0',
    polyCount: 500,
  },
  {
    id: 'gltf-buggy',
    name: 'Buggy',
    category: 'vehicles',
    tags: ['vehicle', 'car', 'off-road'],
    url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/Buggy/glTF-Binary/Buggy.glb',
    format: 'glb',
    hasSkeleton: false,
    hasAnimations: false,
    thumbnail: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/Buggy/screenshot/screenshot.jpg',
    license: 'CC-BY-4.0',
    polyCount: 12000,
  },
  {
    id: 'gltf-damaged-helmet',
    name: 'Damaged Helmet',
    category: 'props',
    tags: ['helmet', 'scifi', 'pbr'],
    url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/DamagedHelmet/glTF-Binary/DamagedHelmet.glb',
    format: 'glb',
    hasSkeleton: false,
    hasAnimations: false,
    thumbnail: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/DamagedHelmet/screenshot/screenshot.jpg',
    license: 'CC-BY-4.0',
    polyCount: 1500,
  },

  // Environment
  {
    id: 'gltf-water-bottle',
    name: 'Water Bottle',
    category: 'props',
    tags: ['container', 'glass', 'liquid'],
    url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/WaterBottle/glTF-Binary/WaterBottle.glb',
    format: 'glb',
    hasSkeleton: false,
    hasAnimations: false,
    thumbnail: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/WaterBottle/screenshot/screenshot.jpg',
    license: 'CC0',
    polyCount: 3000,
  },
  {
    id: 'gltf-lantern',
    name: 'Lantern',
    category: 'props',
    tags: ['light', 'decoration', 'pbr'],
    url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/Lantern/glTF-Binary/Lantern.glb',
    format: 'glb',
    hasSkeleton: false,
    hasAnimations: false,
    thumbnail: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/Lantern/screenshot/screenshot.jpg',
    license: 'CC-BY-4.0',
    polyCount: 2500,
  },

  // Animated
  {
    id: 'gltf-rigged-simple',
    name: 'Simple Rigged',
    category: 'test',
    tags: ['test', 'rigged', 'simple'],
    url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/RiggedSimple/glTF-Binary/RiggedSimple.glb',
    format: 'glb',
    hasSkeleton: true,
    hasAnimations: true,
    thumbnail: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/RiggedSimple/screenshot/screenshot.gif',
    license: 'CC0',
    polyCount: 100,
  },
  {
    id: 'gltf-rigged-figure',
    name: 'Rigged Figure',
    category: 'characters',
    tags: ['humanoid', 'rigged', 'animated'],
    url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/RiggedFigure/glTF-Binary/RiggedFigure.glb',
    format: 'glb',
    hasSkeleton: true,
    hasAnimations: true,
    thumbnail: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/RiggedFigure/screenshot/screenshot.gif',
    license: 'CC0',
    polyCount: 500,
  },

  // Advanced
  {
    id: 'gltf-sponza',
    name: 'Sponza',
    category: 'environment',
    tags: ['architecture', 'interior', 'large'],
    url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/Sponza/glTF/Sponza.gltf',
    format: 'gltf',
    hasSkeleton: false,
    hasAnimations: false,
    thumbnail: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/Sponza/screenshot/screenshot.jpg',
    license: 'CC0',
    polyCount: 100000,
  },
  {
    id: 'gltf-flight-helmet',
    name: 'Flight Helmet',
    category: 'props',
    tags: ['helmet', 'vintage', 'pbr'],
    url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/FlightHelmet/glTF-Binary/FlightHelmet.glb',
    format: 'glb',
    hasSkeleton: false,
    hasAnimations: false,
    thumbnail: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/FlightHelmet/screenshot/screenshot.jpg',
    license: 'CC0',
    polyCount: 2000,
  },
  {
    id: 'gltf-dracosphere',
    name: 'Draco Sphere',
    category: 'test',
    tags: ['compressed', 'sphere', 'draco'],
    url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/DracoSphere/glTF-Binary/DracoSphere.glb',
    format: 'glb',
    hasSkeleton: false,
    hasAnimations: false,
    thumbnail: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/DracoSphere/screenshot/screenshot.jpg',
    license: 'CC0',
    polyCount: 1000,
  },
];

export class AssetLibrary {
  private assets: Map<string, AssetLibraryItem> = new Map();
  private customSources: Set<string> = new Set();

  constructor() {
    // Load default assets
    DEFAULT_ASSETS.forEach((asset) => {
      this.assets.set(asset.id, asset);
    });
  }

  getById(id: string): AssetLibraryItem | undefined {
    return this.assets.get(id);
  }

  search(query: AssetQuery): AssetLibraryItem[] {
    let results = Array.from(this.assets.values());

    if (query.category) {
      results = results.filter((a) => a.category === query.category);
    }

    if (query.hasSkeleton !== undefined) {
      results = results.filter((a) => a.hasSkeleton === query.hasSkeleton);
    }

    if (query.hasAnimations !== undefined) {
      results = results.filter((a) => a.hasAnimations === query.hasAnimations);
    }

    if (query.maxPolyCount !== undefined) {
      results = results.filter((a) => (a.polyCount ?? Infinity) <= query.maxPolyCount!);
    }

    if (query.tags && query.tags.length > 0) {
      results = results.filter((a) =>
        query.tags!.some((tag) => a.tags.includes(tag.toLowerCase()))
      );
    }

    if (query.search) {
      const searchLower = query.search.toLowerCase();
      results = results.filter(
        (a) =>
          a.name.toLowerCase().includes(searchLower) ||
          a.tags.some((t) => t.includes(searchLower))
      );
    }

    return results;
  }

  getCategories(): string[] {
    const categories = new Set<string>();
    this.assets.forEach((a) => categories.add(a.category));
    return Array.from(categories).sort();
  }

  addAsset(asset: AssetLibraryItem): void {
    this.assets.set(asset.id, asset);
  }

  addCustomSource(url: string): void {
    this.customSources.add(url);
    // In a real implementation, this would fetch and parse the source
    console.error(`Added custom asset source: ${url}`);
  }

  getAll(): AssetLibraryItem[] {
    return Array.from(this.assets.values());
  }

  // Get assets with skeletons (for animation)
  getRiggedAssets(): AssetLibraryItem[] {
    return this.search({ hasSkeleton: true });
  }

  // Get animated assets
  getAnimatedAssets(): AssetLibraryItem[] {
    return this.search({ hasAnimations: true });
  }

  // Get assets by tag
  getByTag(tag: string): AssetLibraryItem[] {
    return this.search({ tags: [tag] });
  }
}
