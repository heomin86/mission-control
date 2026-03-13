const { createServer } = require('http');
const { parse } = require('url');
const next = require('next');
const { Server } = require('socket.io');
const chokidar = require('chokidar');

const dev = process.env.NODE_ENV !== 'production';
const app = next({ dev });
const handle = app.getRequestHandler();

// File watch paths
const MEMORY_DIR = '/Users/heomin/.openclaw/workspace/memory/';
const OBSIDIAN_VAULT = '/Users/heomin/Obsidian Vault/';
const WORKSPACE_DIR = '/Users/heomin/.openclaw/workspace/';

app.prepare().then(() => {
  const httpServer = createServer((req, res) => {
    const parsedUrl = parse(req.url, true);
    handle(req, res, parsedUrl);
  });

  // Socket.io server
  const io = new Server(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
    path: '/socket.io',
  });

  // Make io globally accessible for API routes
  global._socketIo = io;

  io.on('connection', (socket) => {
    console.log('[Socket.io] Client connected:', socket.id);
    socket.on('disconnect', () => {
      console.log('[Socket.io] Client disconnected:', socket.id);
    });
  });

  // Watch memories directory
  const memoriesWatcher = chokidar.watch(`${MEMORY_DIR}*.md`, {
    ignoreInitial: true,
    persistent: true,
  });
  memoriesWatcher
    .on('add', (path) => io.emit('memories:change', { type: 'add', path }))
    .on('change', (path) => io.emit('memories:change', { type: 'change', path }))
    .on('unlink', (path) => io.emit('memories:change', { type: 'unlink', path }));

  // Watch workspace docs
  const docsWatcher = chokidar.watch(`${WORKSPACE_DIR}*.md`, {
    ignoreInitial: true,
    persistent: true,
    depth: 1,
  });
  docsWatcher.on('all', (event, path) => {
    io.emit('docs:change', { event, path });
  });

  // Watch Obsidian Vault (limited depth)
  const vaultWatcher = chokidar.watch(OBSIDIAN_VAULT, {
    ignoreInitial: true,
    persistent: true,
    depth: 3,
    ignored: /(^|[\/\\])\../,
  });
  vaultWatcher.on('all', (event, path) => {
    if (path.endsWith('.md')) {
      io.emit('docs:change', { event, path });
    }
  });

  httpServer.listen(4000, () => {
    console.log('> Mission Control running on http://localhost:4000');
  });
});
