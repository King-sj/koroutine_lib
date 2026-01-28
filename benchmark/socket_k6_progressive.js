import { check, sleep } from 'k6';
import { Socket } from 'k6/net/socket';
import { Counter, Trend } from 'k6/metrics';

// 自定义指标
const requestDuration = new Trend('request_duration');
const requestCounter = new Counter('requests');
const errorCounter = new Counter('errors');

// 渐进式负载测试配置
export const options = {
  scenarios: {
    // 场景 1: 找出基准性能
    baseline: {
      executor: 'constant-vus',
      vus: 50,
      duration: '30s',
      startTime: '0s',
      tags: { scenario: 'baseline' },
    },
    // 场景 2: 中等负载
    medium: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '20s', target: 200 },
        { duration: '40s', target: 200 },
        { duration: '20s', target: 400 },
        { duration: '40s', target: 400 },
      ],
      startTime: '35s',
      tags: { scenario: 'medium' },
    },
    // 场景 3: 高负载压力测试
    stress: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: 600 },
        { duration: '1m', target: 600 },
        { duration: '30s', target: 1000 },
        { duration: '1m', target: 1000 },
        { duration: '30s', target: 1500 },
        { duration: '1m', target: 1500 },
        { duration: '30s', target: 2000 },
        { duration: '1m', target: 2000 },
      ],
      startTime: '3m',
      tags: { scenario: 'stress' },
    },
  },
  thresholds: {
    'request_duration': ['p(95)<100', 'p(99)<200'],
    'errors': ['rate<0.1'], // 错误率应低于 10%
  },
};

const ADDRESS = 'localhost:9090';
const MESSAGE = 'x'.repeat(1024); // 1KB 消息

export default function () {
  const socket = new Socket();
  
  const start = Date.now();
  
  try {
    socket.connect(ADDRESS, {
      timeout: '5s',
    });
    
    socket.write(MESSAGE);
    
    const response = socket.read(MESSAGE.length);
    
    const duration = Date.now() - start;
    requestDuration.add(duration);
    requestCounter.add(1);
    
    const success = check(response, {
      'received response': (r) => r !== null && r.length > 0,
      'correct size': (r) => r.length === MESSAGE.length,
    });
    
    if (!success) {
      errorCounter.add(1);
    }
    
  } catch (e) {
    errorCounter.add(1);
    console.error(`Error: ${e.message}`);
  } finally {
    socket.close();
  }
  
  sleep(0.01); // 10ms 间隔
}

export function handleSummary(data) {
  return {
    'benchmark/k6_socket_results.json': JSON.stringify(data, null, 2),
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
  };
}

function textSummary(data, options) {
  const indent = options.indent || '';
  const enableColors = options.enableColors || false;
  
  let summary = '\n';
  summary += `${indent}================================================================================\n`;
  summary += `${indent}K6 Socket Benchmark Results\n`;
  summary += `${indent}================================================================================\n\n`;
  
  // 总体统计
  const metrics = data.metrics;
  
  if (metrics.iterations) {
    summary += `${indent}Total Iterations: ${metrics.iterations.values.count}\n`;
  }
  
  if (metrics.request_duration) {
    const rd = metrics.request_duration.values;
    summary += `\n${indent}Request Duration:\n`;
    summary += `${indent}  Mean:   ${rd.avg.toFixed(2)} ms\n`;
    summary += `${indent}  Median: ${rd.med.toFixed(2)} ms\n`;
    summary += `${indent}  P95:    ${rd['p(95)'].toFixed(2)} ms\n`;
    summary += `${indent}  P99:    ${rd['p(99)'].toFixed(2)} ms\n`;
    summary += `${indent}  Max:    ${rd.max.toFixed(2)} ms\n`;
  }
  
  if (metrics.requests) {
    summary += `\n${indent}Total Requests: ${metrics.requests.values.count}\n`;
    summary += `${indent}Request Rate:   ${metrics.requests.values.rate.toFixed(2)} req/s\n`;
  }
  
  if (metrics.errors) {
    const errorRate = metrics.errors.values.rate || 0;
    summary += `\n${indent}Errors: ${metrics.errors.values.count}\n`;
    summary += `${indent}Error Rate: ${(errorRate * 100).toFixed(2)}%\n`;
  }
  
  summary += `\n${indent}================================================================================\n`;
  
  return summary;
}
