import http from 'k6/http';
import { check } from 'k6';

export const options = {
  scenarios: {
    flash_sale: {
      executor: 'per-vu-iterations',
      vus: 25,
      iterations: 2,
      maxDuration: '30s',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
  },
};

const BASE_URL = (__ENV.BASE_URL || 'http://localhost:8081').replace(/\/+$/, '');
const TOKEN = __ENV.ACCESS_TOKEN || '';
const DELIVERY_ID = Number(__ENV.DELIVERY_METHOD_ID || 1);

export default function () {
  if (!TOKEN) {
    const health = http.get(`${BASE_URL}/health`);
    check(health, { 'health ok': (r) => r.status === 200 });
    return;
  }

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${TOKEN}`,
    'Idempotency-Key': `k6-vu${__VU}-iter${__ITER}-${Date.now()}`,
  };

  const res = http.post(
    `${BASE_URL}/api/v1/orders`,
    JSON.stringify({
      deliveryMethodId: DELIVERY_ID,
      shippingAddress: {
        firstName: 'Load',
        lastName: 'Tester',
        street: '1 Benchmark Way',
        city: 'Cairo',
        state: 'Cairo',
        zipCode: '11511',
      },
    }),
    { headers }
  );

  // Expect 201 Created, 400 (empty basket / insufficient stock), or 409 (rowversion conflict) — NEVER 5xx
  check(res, {
    'no 5xx server error': (r) => r.status < 500,
  });
}
