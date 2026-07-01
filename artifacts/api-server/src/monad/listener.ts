import { placeNextVoxel, type PlacedVoxel } from './statueBuilder.js';

export type VoxelCallback = (voxel: PlacedVoxel) => void;

let socket: WebSocket | null = null;
let reconnectAttempts = 0;
const MAX_RECONNECT_DELAY_MS = 30_000;
let onVoxelPlaced: VoxelCallback = () => {};

export function setVoxelCallback(cb: VoxelCallback) {
  onVoxelPlaced = cb;
}

export function startListener() {
  const key = process.env.ALCHEMY_API_KEY;
  if (!key) {
    console.error('[monad] ALCHEMY_API_KEY not set — listener will not start');
    return;
  }
  connect(key);
}

function connect(key: string) {
  const url = `wss://monad-mainnet.g.alchemy.com/v2/${key}`;
  console.log('[monad] Connecting to Monad mainnet...');
  socket = new WebSocket(url);

  socket.addEventListener('open', () => {
    console.log('[monad] Connected. Subscribing to newHeads...');
    reconnectAttempts = 0;
    socket!.send(JSON.stringify({
      jsonrpc: '2.0', id: 1, method: 'eth_subscribe', params: ['newHeads'],
    }));
  });

  socket.addEventListener('message', (event: MessageEvent) => {
    let data: any;
    try { data = JSON.parse(event.data as string); } catch { return; }

    if (data.id === 1 && data.result) {
      console.log(`[monad] Subscribed. ID: ${data.result}`);
      return;
    }
    if (data.method === 'eth_subscription' && data.params?.result) {
      void handleBlock(data.params.result, key);
    }
    if (data.error) console.error('[monad] RPC error:', data.error);
  });

  socket.addEventListener('error', () => {
    console.error('[monad] WebSocket error');
  });

  socket.addEventListener('close', () => {
    console.warn('[monad] Disconnected. Reconnecting...');
    scheduleReconnect(key);
  });
}

function scheduleReconnect(key: string) {
  reconnectAttempts += 1;
  const delay = Math.min(1000 * 2 ** reconnectAttempts, MAX_RECONNECT_DELAY_MS);
  setTimeout(() => connect(key), delay);
}

async function handleBlock(header: any, key: string) {
  const blockNumberDecimal = parseInt(header.number, 16);
  const timestamp = new Date(parseInt(header.timestamp, 16) * 1000).toISOString();

  let txCount: number | string = 'unknown';
  try { txCount = await fetchTxCount(header.number, key); } catch { /* ignore */ }

  console.log(`[monad] Block #${blockNumberDecimal} | ${timestamp} | ${txCount} txs`);

  const result = placeNextVoxel({ blockNumberDecimal });
  if (result) onVoxelPlaced(result);
}

async function fetchTxCount(blockNumberHex: string, key: string): Promise<number> {
  const res = await fetch(`https://monad-mainnet.g.alchemy.com/v2/${key}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0', id: 2,
      method: 'eth_getBlockByNumber',
      params: [blockNumberHex, false],
    }),
  });
  const json = await res.json() as any;
  if (json.error) throw new Error(json.error.message);
  return json.result?.transactions?.length ?? 0;
}
