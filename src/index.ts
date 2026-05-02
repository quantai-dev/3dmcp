import { execSync } from 'child_process';

// Polyfill browser globals required by Three.js loaders in Node.js
if (typeof self === 'undefined') (global as any).self = global;
if (typeof window === 'undefined') (global as any).window = {};
if (typeof document === 'undefined') (global as any).document = { createElement: () => ({}) };

import { SceneMCPServer } from './mcpServer.js';
import { RealtimePreviewServer } from './realtimePreview.js';
import { SceneManager } from './sceneManager.js';

async function main() {
  // Shared scene manager
  const sceneManager = new SceneManager();

  // Create MCP server with shared scene manager
  const mcpServer = new SceneMCPServer(sceneManager);

  // Create realtime preview server
  const previewPort = parseInt(process.env.PREVIEW_PORT || '3001', 10);

  // Free the preview port if a stale instance is holding it
  try {
    execSync(`fuser -k ${previewPort}/tcp`, { stdio: 'ignore' });
    await new Promise<void>((resolve) => setTimeout(resolve, 400));
  } catch {}

  const previewServer = new RealtimePreviewServer(sceneManager, previewPort);

  // Start preview server
  previewServer.start();
  previewServer.startBroadcasting(30); // 30 FPS updates

  console.error(`🎮 Real-time preview available at http://localhost:${previewPort}`);

  // Handle graceful shutdown
  process.on('SIGINT', () => {
    console.error('\nShutting down...');
    previewServer.stop();
    mcpServer.dispose();
    process.exit(0);
  });

  process.on('SIGTERM', () => {
    console.error('\nShutting down...');
    previewServer.stop();
    mcpServer.dispose();
    process.exit(0);
  });

  // Start MCP server (this blocks)
  await mcpServer.run();
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
