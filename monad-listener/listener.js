// monad-listener/listener.js
//
// Connects to Monad mainnet via Alchemy's WebSocket RPC and subscribes
// to new block headers. Logs block number, timestamp, and tx count
// as each new block arrives.
//
// SETUP:
//   1. Set your Alchemy API key as an environment variable, e.g.:
//        export ALCHEMY_API_KEY=your_key_here
//   2. Run: node listener.js
//
// Requires Node.js 22+ (uses the built-in WebSocket global).
// If your Node version doesn't have a built-in WebSocket, run:
//   npm install ws
// and uncomment the "const WebSocket = require('ws')" line below.

// const WebSocket = require('ws'); // uncomment if your Node version needs it

const { placeNextVoxel } = require('./statueBuilder');

const ALCHEMY_API_KEY = process.env.ALCHEMY_API_KEY;

if (!ALCHEMY_API_KEY) {
  console.error('Missing ALCHEMY_API_KEY environment variable.');
  console.error('Set it with: export ALCHEMY_API_KEY=your_key_here');
  process.exit(1);
}

const WS_URL = `wss://monad-mainnet.g.alchemy.com/v2/${ALCHEMY_API_KEY}`;

let socket;
let reconnectAttempts = 0;
const MAX_RECONNECT_DELAY_MS = 30_000;

function connect() {
  console.log(`Connecting to Monad mainnet...`);
  socket = new WebSocket(WS_URL);

  socket.addEventListener('open', () => {
    console.log('Connected. Subscribing to new block headers...');
    reconnectAttempts = 0;

    const subscribeRequest = {
      jsonrpc: '2.0',
      id: 1,
      method: 'eth_subscribe',
      params: ['newHeads'],
    };

    socket.send(JSON.stringify(subscribeRequest));
  });

  socket.addEventListener('message', (event) => {
    let data;
    try {
      data = JSON.parse(event.data);
    } catch (err) {
      console.error('Failed to parse message:', event.data);
      return;
    }

    // Response to our initial subscription request
    if (data.id === 1 && data.result) {
      console.log(`Subscribed. Subscription ID: ${data.result}`);
      return;
    }

    // Subsequent push notifications for each new block header
    if (data.method === 'eth_subscription' && data.params?.result) {
      const header = data.params.result;
      logBlock(header);
      return;
    }

    if (data.error) {
      console.error('RPC error:', data.error);
    }
  });

  socket.addEventListener('error', (err) => {
    console.error('WebSocket error:', err.message || err);
  });

  socket.addEventListener('close', () => {
    console.warn('Connection closed. Reconnecting...');
    scheduleReconnect();
  });
}

function scheduleReconnect() {
  reconnectAttempts += 1;
  const delay = Math.min(1000 * 2 ** reconnectAttempts, MAX_RECONNECT_DELAY_MS);
  console.log(`Reconnecting in ${delay / 1000}s...`);
  setTimeout(connect, delay);
}

// newHeads gives us the block header, which does NOT include the full
// transaction list — only a transactionsRoot hash. To log tx count,
// we need one extra call: eth_getBlockByNumber (without full tx objects)
// is cheap and gives us transactions.length.
async function logBlock(header) {
  const blockNumberHex = header.number;
  const blockNumberDecimal = parseInt(blockNumberHex, 16);
  const timestamp = new Date(parseInt(header.timestamp, 16) * 1000).toISOString();

  let txCount = 'unknown';
  try {
    txCount = await fetchTxCount(blockNumberHex);
  } catch (err) {
    console.error(`Could not fetch tx count for block ${blockNumberDecimal}:`, err.message);
  }

  console.log(
    `Block #${blockNumberDecimal} | ${timestamp} | ${txCount} tx${txCount === 1 ? '' : 's'}`
  );

  placeNextVoxel({ blockNumberDecimal, timestamp, txCount });
}

// Uses HTTPS JSON-RPC (not the websocket) for the one-off tx count lookup.
async function fetchTxCount(blockNumberHex) {
  const httpUrl = `https://monad-mainnet.g.alchemy.com/v2/${ALCHEMY_API_KEY}`;

  const response = await fetch(httpUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 2,
      method: 'eth_getBlockByNumber',
      params: [blockNumberHex, false], // false = don't return full tx objects, just hashes
    }),
  });

  const json = await response.json();
  if (json.error) throw new Error(json.error.message);

  return json.result?.transactions?.length ?? 'unknown';
}

connect();

process.on('SIGINT', () => {
  console.log('\nShutting down listener.');
  if (socket) socket.close();
  process.exit(0);
});
