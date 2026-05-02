// Simple test to verify the MCP server starts correctly
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));

console.log('Testing 3D Scene MCP Server...\n');

// Test with tsx (development)
const serverProcess = spawn('npx', ['tsx', join(__dirname, 'src/index.ts')], {
  stdio: ['pipe', 'pipe', 'pipe'],
  cwd: __dirname,
});

let output = '';
let errorOutput = '';

serverProcess.stdout.on('data', (data) => {
  output += data.toString();
  console.log('[STDOUT]:', data.toString().trim());
});

serverProcess.stderr.on('data', (data) => {
  errorOutput += data.toString();
  console.log('[STDERR]:', data.toString().trim());
});

// Send MCP initialize request
setTimeout(() => {
  const initRequest = {
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: '2024-11-05',
      capabilities: { tools: {} },
      clientInfo: { name: 'test-client', version: '1.0.0' },
    },
  };

  serverProcess.stdin.write(JSON.stringify(initRequest) + '\n');
  console.log('Sent initialize request');
}, 1000);

// Send tools/list request
setTimeout(() => {
  const listToolsRequest = {
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/list',
    params: {},
  };

  serverProcess.stdin.write(JSON.stringify(listToolsRequest) + '\n');
  console.log('Sent tools/list request');
}, 2000);

// Clean up
setTimeout(() => {
  console.log('\n--- Test Complete ---');
  serverProcess.kill('SIGTERM');
  process.exit(0);
}, 5000);

// Handle errors
serverProcess.on('error', (err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
