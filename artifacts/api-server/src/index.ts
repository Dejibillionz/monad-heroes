import { createServer } from 'http';
import app from './app.js';
import { logger } from './lib/logger.js';
import { broadcastVoxel } from './statueStore.js';
import { setVoxelCallback, startListener } from './monad/listener.js';

const rawPort = process.env['PORT'];
if (!rawPort) throw new Error('PORT environment variable is required');

const port = Number(rawPort);
const httpServer = createServer(app);

// Wire Monad listener → SSE broadcast
setVoxelCallback(broadcastVoxel);
startListener();

httpServer.listen(port, (err?: Error) => {
  if (err) {
    logger.error({ err }, 'Error listening on port');
    process.exit(1);
  }
  logger.info({ port }, 'Server listening');
});
