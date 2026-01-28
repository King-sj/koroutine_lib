import tcp from 'k6/experimental/tcp';
import { check } from 'k6';
import { Counter, Trend } from 'k6/metrics';

// 自定义指标
const requestCounter = new Counter('requests_total');
const responseTime = new Trend('response_time');

// 测试配置 - 逐步增加负载
export const options = {
  scenarios: {
    // 阶段 1: 预热
    warmup: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '10s', target: 50 },
        { duration: '20s', target: 50 },
      ],
      gracefulRampDown: '5s',
      startTime: '0s',
    },
    // 阶段 2: 逐步增加到 500
    ramp_to_500: {
      executor: 'ramping-vus',
      startVUs: 50,
      stages: [
        { duration: '30s', target: 100 },
        { duration: '30s', target: 200 },
        { duration: '30s', target: 300 },
        { duration: '30s', target: 400 },
        { duration: '30s', target: 500 },
        { duration: '60s', target: 500 }, // 保持 500
      ],
      gracefulRampDown: '10s',
      startTime: '35s',
    },
    // 阶段 3: 继续增加到 1000
    ramp_to_1000: {
      executor: 'ramping-vus',
      startVUs: 500,
      stages: [
        { duration: '30s', target: 600 },
        { duration: '30s', target: 700 },
        { duration: '30s', target: 800 },
        { duration: '30s', target: 900 },
        { duration: '30s', target: 1000 },
        { duration: '60s', target: 1000 }, // 保持 1000
      ],
      gracefulRampDown: '10s',
      startTime: '275s',
    },
    // 阶段 4: 尝试更高负载
    max_load: {
      executor: 'ramping-vus',
      startVUs: 1000,
      stages: [
        { duration: '30s', target: 1500 },
        { duration: '30s', target: 2000 },
        { duration: '60s', target: 2000 }, // 保持 2000
        { duration: '30s', target: 2500 },
        { duration: '60s', target: 2500 }, // 保持 2500
      ],
      gracefulRampDown: '10s',
      startTime: '545s',
    },
  },
  thresholds: {
    'response_time': ['p(95)<100'], // 95% 请求响应时间小于 100ms
    'checks': ['rate>0.95'],        // 95% 的检查成功
  },
};

const HOST = '127.0.0.1';
const PORT = '9090';
const MESSAGE_SIZE = 1024;
const MESSAGE = 'x'.repeat(MESSAGE_SIZE);

export default function () {
  const conn = tcp.connect(`${HOST}:${PORT}`, {
    timeout: '5s',
  });

  const startTime = new Date();

  try {
    // 发送数据
    conn.write(MESSAGE);
    
    // 接收响应
    const response = conn.read(MESSAGE_SIZE);
    
    const endTime = new Date();
    const duration = endTime - startTime;
    
    // 记录指标
    requestCounter.add(1);
    responseTime.add(duration);
    
    // 验证响应
    const success = check(response, {
      'response received': (r) => r !== null && r.length > 0,
      'correct size': (r) => r.length === MESSAGE_SIZE,
    });
    
  } catch (error) {
    console.error(`Error: ${error}`);
  } finally {
    conn.close();
  }
}

export function handleSummary(data) {
  return {
    'stdout': textSummary(data, { indent: ' ', enableColors: true }),
    'k6_socket_max_load_results.json': JSON.stringify(data, null, 2),
  };
}

function textSummary(data, options) {
  const indent = options.indent || '';
  const colors = options.enableColors || false;
  
  let output = '\n';
  output += '================================================================================\n';
  output += 'K6 Socket 最大负载测试结果\n';
  output += '================================================================================\n\n';
  
  // 基本统计
  const metrics = data.metrics;
  
  if (metrics.iterations) {
    output += `${indent}总请求数: ${metrics.iterations.values.count}\n`;
  }
  
  if (metrics.requests_total) {
    output += `${indent}成功请求: ${metrics.requests_total.values.count}\n`;
  }
  
  if (metrics.response_time) {
    const rt = metrics.response_time.values;
    output += `\n${indent}响应时间统计:\n`;
    output += `${indent}  平均值:  ${rt.avg.toFixed(2)} ms\n`;
    output += `${indent}  最小值:  ${rt.min.toFixed(2)} ms\n`;
    output += `${indent}  中位数:  ${rt.med.toFixed(2)} ms\n`;
    output += `${indent}  P90:     ${rt['p(90)'].toFixed(2)} ms\n`;
    output += `${indent}  P95:     ${rt['p(95)'].toFixed(2)} ms\n`;
    output += `${indent}  P99:     ${rt['p(99)'].toFixed(2)} ms\n`;
    output += `${indent}  最大值:  ${rt.max.toFixed(2)} ms\n`;
  }
  
  if (metrics.checks) {
    const checkRate = (metrics.checks.values.passes / metrics.checks.values.count * 100).toFixed(2);
    output += `\n${indent}检查通过率: ${checkRate}%\n`;
  }
  
  output += '\n================================================================================\n';
  
  return output;
}
