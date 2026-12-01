const { fork, spawn } = require('node:child_process');
const path = require('node:path');
const electronBinary = require('electron');

const root = path.resolve(__dirname, '..');
const useBuild = process.argv.includes('--built');
const server = fork(path.join(root, useBuild ? 'dist/server.cjs' : 'server.ts'), {
  cwd: root,
  execArgv: useBuild ? [] : ['--import', 'tsx'],
  env: { ...process.env, NODE_ENV: useBuild ? 'production' : 'development', MYRA_ELECTRON: '1' },
});

let electron;
let stopping = false;
const startupTimeout = setTimeout(() => fail('The local server did not start within 60 seconds.'), 60_000);

function stop(code) {
  if (stopping) return;
  stopping = true;
  clearTimeout(startupTimeout);
  electron?.kill();
  if (server.connected) {
    server.disconnect();
    const shutdownTimeout = setTimeout(() => server.kill(), 5000);
    shutdownTimeout.unref();
    server.once('exit', () => clearTimeout(shutdownTimeout));
  }
  process.exitCode = code;
}

function fail(message) {
  console.error(`[Ultron Desktop] ${message}`);
  stop(1);
}

server.once('error', (error) => fail(error.message));
server.once('exit', (code) => {
  if (!stopping) fail(`The local server exited (${code ?? 'terminated'}).`);
});

server.on('message', (message) => {
  if (message?.type !== 'myra-server-ready' || electron || stopping) return;
  clearTimeout(startupTimeout);
  const { ELECTRON_RUN_AS_NODE, ...env } = process.env;
  electron = spawn(electronBinary, [path.join(__dirname, 'main.cjs')], {
    cwd: root,
    stdio: 'inherit',
    env: { ...env, ELECTRON_START_URL: `http://127.0.0.1:${message.port}` },
  });
  electron.once('error', (error) => fail(error.message));
  electron.once('exit', (code) => stop(code ?? 1));
});

process.once('SIGINT', () => stop(130));
process.once('SIGTERM', () => stop(143));
