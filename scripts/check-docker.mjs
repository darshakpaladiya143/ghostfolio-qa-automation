// Runs automatically before "npm run app:up" and explains the most common
// failure in plain words instead of Docker's "failed to connect" message.
import { spawnSync } from 'node:child_process';

const result = spawnSync('docker', ['version', '--format', '{{.Server.Version}}'], {
  encoding: 'utf8',
  shell: true
});

if (result.status !== 0 || !/^\d/.test((result.stdout ?? '').trim())) {
  console.error(
    [
      '',
      'Docker is not running.',
      'Open Docker Desktop, wait until the bottom-left corner says "Engine running",',
      'then run "npm run app:up" again.',
      ''
    ].join('\n')
  );
  process.exit(1);
}
