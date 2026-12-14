import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '20s', target: 20 },
    { duration: '40s', target: 100 },
    { duration: '30s', target: 200 },
    { duration: '15s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<150', 'p(99)<350'],
  },
};

const BASE_URL = (__ENV.BASE_URL || 'http://localhost:8081').replace(/\/+$/, '');

export default function () {
  const catalogRes = http.get(`${BASE_URL}/api/v1/products?pageNumber=1&pageSize=12`);
  check(catalogRes, {
    'catalog status 200': (r) => r.status === 200,
    'catalog has items': (r) => {
      try {
        const body = r.json();
        return Array.isArray(body.data);
      } catch {
        return false;
      }
    },
  });

  const sortedRes = http.get(`${BASE_URL}/api/v1/products?inStockOnly=true&sort=priceasc&pageNumber=1&pageSize=10`);
  check(sortedRes, {
    'filtered catalog 200': (r) => r.status === 200,
  });

  const categoriesRes = http.get(`${BASE_URL}/api/v1/categories`);
  check(categoriesRes, {
    'categories status 200': (r) => r.status === 200,
  });

  sleep(0.5);
}
