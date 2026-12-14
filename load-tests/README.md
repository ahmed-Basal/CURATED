# CURATED k6 Load Testing Suite

Benchmark catalog throughput, Redis OutputCache hit efficiency, SQL Server index latency, and optimistic concurrency under flash-sale contention.

## Run Locally with Docker (`grafana/k6`)

1. Start the full local stack:
   ```powershell
   docker compose up -d --build
   ```

2. Run the catalog browse ramp test (20 -> 100 -> 200 VUs):
   ```powershell
   docker run --rm -i --network host -v "${PWD}/load-tests:/scripts" grafana/k6 run -e BASE_URL=http://localhost:8081 /scripts/catalog-browse.js
   ```
   *(On Docker Desktop Windows, use `http://host.docker.internal:8081` instead of `localhost:8081`.)*

3. Run the flash-sale checkout contention check:
   ```powershell
   docker run --rm -i -v "${PWD}/load-tests:/scripts" grafana/k6 run -e BASE_URL=http://host.docker.internal:8081 -e ACCESS_TOKEN=<JWT> /scripts/checkout-contention.js
   ```

## Suggested Metrics to Record (Before vs. After Phase 3 Indexes + Redis OutputCache)
- `http_req_duration` (`avg`, `p(95)`, `p(99)`)
- `http_reqs` (requests/sec)
- `http_req_failed` (must stay `< 1%`)
