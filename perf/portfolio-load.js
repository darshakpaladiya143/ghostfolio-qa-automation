// k6 load test for the read-heavy portfolio APIs.
//
// Run through `npm run test:perf` (uses the k6 Docker image and the session
// created by the Playwright setup project), or directly:
//   k6 run -e BASE_URL=http://localhost:3333 -e TOKEN=<jwt> perf/portfolio-load.js
import { check, group, sleep } from 'k6';
import http from 'k6/http';
import { Rate } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3333';
const TOKEN = __ENV.TOKEN;

const failedChecks = new Rate('failed_checks');

export const options = {
  scenarios: {
    portfolio_readers: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: 10 }, // ramp up
        { duration: '1m', target: 10 }, // steady load
        { duration: '15s', target: 0 } // ramp down
      ]
    }
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    failed_checks: ['rate<0.01'],
    'http_req_duration{endpoint:health}': ['p(95)<200'],
    'http_req_duration{endpoint:activities}': ['p(95)<500'],
    'http_req_duration{endpoint:holdings}': ['p(95)<1000'],
    'http_req_duration{endpoint:performance}': ['p(95)<1500']
  }
};

export function setup() {
  if (!TOKEN) {
    throw new Error('TOKEN is required: pass the JWT with -e TOKEN=... or use "npm run test:perf".');
  }
}

function get(path, endpoint) {
  const response = http.get(`${BASE_URL}${path}`, {
    headers: { Authorization: `Bearer ${TOKEN}` },
    tags: { endpoint }
  });
  const passed = check(response, {
    [`${endpoint}: status 200`]: (r) => r.status === 200,
    [`${endpoint}: JSON body`]: (r) => (r.headers['Content-Type'] || '').includes('application/json')
  });
  failedChecks.add(!passed);
  return response;
}

export default function () {
  group('dashboard load', () => {
    get('/api/v1/health', 'health');
    get('/api/v1/portfolio/holdings', 'holdings');
    get('/api/v2/portfolio/performance?range=max', 'performance');
  });

  group('activity history', () => {
    get('/api/v1/activities?take=50', 'activities');
  });

  sleep(1);
}
