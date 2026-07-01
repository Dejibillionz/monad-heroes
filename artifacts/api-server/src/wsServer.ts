import { WebSocketServer, WebSocket } from 'ws';
import type { Server } from 'http';
import { setVoxelCallback, startListener } from './monad/listener.js';
import type { PlacedVoxel } from './monad/statueBuilder.js';

let wss: WebSocketServer;

// Ring buffer of recent voxels sent to new clients so they can rebuild state.
// Capped at 6 statues × 115 voxels = 690 entries — enough to show all active
// statue slots without growing without bound over a long-running process.
const HISTORY_CAP = 6 * 115;
const history: PlacedVoxel[] = [];

export function initWebSocketServer(httpServer: Server) {
  wss = new WebSocketServer({ noServer: true });

  // Forward WebSocket upgrade requests on /ws (proxy may or may not strip base path)
  httpServer.on('upgrade', (req, socket, head) => {
    const url = req.url ?? '';
    if (url === '/ws' || url.endsWith('/ws')) {
      wss.handleUpgrade(req, socket as any, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on('connection', (ws: WebSocket) => {
    console.log('[ws] Client connected');

    // Send full history so the client can rebuild state
    ws.send(JSON.stringify({ type: 'history', voxels: history }));

    ws.on('close', () => console.log('[ws] Client disconnected'));
  });

  // Wire the Monad listener into the WebSocket broadcaster
  setVoxelCallback((voxel: PlacedVoxel) => {
    history.push(voxel);
    if (history.length > HISTORY_CAP) history.shift(); // trim oldest
    const msg = JSON.stringify({ type: 'voxel', voxel });
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) client.send(msg);
    });
  });

  startListener();
  console.log('[ws] WebSocket server ready on /ws');
}
