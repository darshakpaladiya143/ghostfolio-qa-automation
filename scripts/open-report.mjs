// Builds and serves a test report on a fixed localhost address.
//   npm run report              Allure report      -> http://localhost:5050
//   npm run report:playwright   Playwright report  -> http://localhost:9323
// The server keeps running until you press Ctrl+C in this terminal.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const kind = process.argv[2] ?? 'allure';

const fail = (message) => {
  console.error(`\n${message}\n`);
  process.exit(1);
};
const hasFiles = (dir) => fs.existsSync(path.join(root, dir)) && fs.readdirSync(path.join(root, dir)).length > 0;

let args;
let url;

if (kind === 'playwright') {
  if (!fs.existsSync(path.join(root, 'playwright-report', 'index.html'))) {
    fail('No Playwright report yet. Run "npm test" first.');
  }
  url = 'http://localhost:9323';
  args = ['playwright', 'show-report', 'playwright-report', '--host', 'localhost', '--port', '9323'];
} else {
  if (!hasFiles('allure-results')) {
    fail('No test results yet. Run "npm test" first.');
  }
  const generated = spawnSync('npx allure generate ./allure-results', {
    cwd: root,
    stdio: 'inherit',
    shell: true
  });
  if (generated.status !== 0) fail('Building the Allure report failed.');
  url = 'http://localhost:5050';
  args = ['allure', 'open', './allure-report', '--host', 'localhost', '--port', '5050'];
}

console.log(`\nReport is served at ${url}  (press Ctrl+C to stop)\n`);
const server = spawn(`npx ${args.join(' ')}`, { cwd: root, stdio: 'inherit', shell: true });
server.on('exit', (code) => process.exit(code ?? 0));
