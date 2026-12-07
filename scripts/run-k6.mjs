// Runs the k6 load test with the session created by the Playwright setup project.
// Uses a local k6 binary when available, otherwise the official Docker image.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sessionFile = path.join(root, '.auth', 'session.json');

if (!fs.existsSync(sessionFile)) {
  console.error('No session found. Run "npx playwright test --project=setup" first.');
  process.exit(1);
}

const { jwt } = JSON.parse(fs.readFileSync(sessionFile, 'utf8'));
const baseUrl = process.env.GF_BASE_URL ?? 'http://localhost:3333';
const resultsDir = path.join(root, 'perf', 'results');
fs.mkdirSync(resultsDir, { recursive: true });

const hasLocalK6 = spawnSync('k6', ['version'], { stdio: 'ignore', shell: true }).status === 0;

const result = hasLocalK6
  ? spawnSync(
      'k6',
      ['run', '--summary-export', path.join(resultsDir, 'summary.json'), path.join(root, 'perf', 'portfolio-load.js')],
      { stdio: 'inherit', shell: true, env: { ...process.env, BASE_URL: baseUrl, TOKEN: jwt } }
    )
  : spawnSync(
      'docker',
      [
        'run', '--rm',
        '--add-host', 'host.docker.internal:host-gateway',
        '-e', `BASE_URL=${baseUrl.replace('localhost', 'host.docker.internal')}`,
        '-e', 'TOKEN',
        '-v', `${path.join(root, 'perf')}:/perf`,
        'grafana/k6', 'run', '--summary-export', '/perf/results/summary.json', '/perf/portfolio-load.js'
      ],
      { stdio: 'inherit', env: { ...process.env, TOKEN: jwt } }
    );

process.exit(result.status ?? 1);
