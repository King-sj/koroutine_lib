import { check } from 'k6';
import http from 'k6/http';

// 简单的 HTTP 方式测试（如果 socket 扩展不可用）
export const options = {
  scenarios: {
    // 快速基准测试
    quick_baseline: {
      executor: 'constant-vus',
      vus: 100,
      duration: '30s',
      tags: { test_type: 'baseline' },
    },
    // 渐进式压力测试
    ramp_up: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: 200 },
        { duration: '1m', target: 200 },
        { duration: '30s', target: 500 },
        { duration: '1m', target: 500 },
        { duration: '30s', target: 1000 },
        { duration: '1m', target: 1000 },
        { duration: '30s', target: 1500 },
        { duration: '1m', target: 1500 },
        { duration: '30s', target: 2000 },
        { duration: '1m', target: 2000 },
        { duration: '30s', target: 0 },
      ],
      startTime: '35s',
      tags: { test_type: 'stress' },
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<100', 'p(99)<200'],
    http_req_failed: ['rate<0.01'],
  },
};

export default function () {
  const url = 'http://localhost:8088/hi';
  
  const params = {
    timeout: '10s',
  };
  
  const res = http.get(url, params);
  
  check(res, {
    'status is 200': (r) => r.status === 200,
    'response time < 100ms': (r) => r.timings.duration < 100,
  });
}

export function handleSummary(data) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  
  console.log('\n================================================================================');
  console.log('K6 HTTP Benchmark Results');
  console.log('================================================================================\n');
  
  const metrics = data.metrics;
  
  if (metrics.http_reqs) {
    console.log(`Total Requests: ${metrics.http_reqs.values.count}`);
    console.log(`Request Rate:   ${metrics.http_reqs.values.rate.toFixed(2)} req/s\n`);
  }
  
  if (metrics.http_req_duration) {
    const d = metrics.http_req_duration.values;
    console.log('Request Duration:');
    console.log(`  Mean:   ${d.avg.toFixed(2)} ms`);
    console.log(`  Median: ${d.med.toFixed(2)} ms`);
    console.log(`  P95:    ${d['p(95)'].toFixed(2)} ms`);
    console.log(`  P99:    ${d['p(99)'] ? d['p(99)'].toFixed(2) : 'N/A'} ms`);
    console.log(`  Max:    ${d.max.toFixed(2)} ms\n`);
  }
  
  if (metrics.http_req_failed) {
    const failRate = (metrics.http_req_failed.values.rate * 100).toFixed(2);
    console.log(`Failed Requests: ${metrics.http_req_failed.values.count} (${failRate}%)\n`);
  }
  
  if (metrics.vus_max) {
    console.log(`Max VUs: ${metrics.vus_max.values.max}\n`);
  }
  
  console.log('================================================================================\n');
  
  return {
    [`benchmark/k6_results_${timestamp}.json`]: JSON.stringify(data, null, 2),
  };
}
