import tcp from 'k6/experimental/tcp';
import { check } from 'k6';
import { Counter, Trend, Rate } from 'k6/metrics';

// 自定义指标
const requestCounter = new Counter('requests_total');
const responseTime = new Trend('response_time');
const errorRate = new Rate('errors');

// 渐进式负载测试 - 找出临界点
export const options = {
  scenarios: {
    progressive_load: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        // 快速爬升到 100
        { duration: '20s', target: 100 },
        { duration: '30s', target: 100 },
        
        // 爬升到 300
        { duration: '20s', target: 300 },
        { duration: '30s', target: 300 },
        
        // 爬升到 500
        { duration: '20s', target: 500 },
        { duration: '40s', target: 500 },
        
        // 爬升到 800
        { duration: '30s', target: 800 },
        { duration: '40s', target: 800 },
        
        // 爬升到 1000
        { duration: '30s', target: 1000 },
        { duration: '40s', target: 1000 },
        
        // 尝试 1500
        { duration: '30s', target: 1500 },
        { duration: '40s', target: 1500 },
        
        // 尝试 2000
        { duration: '30s', target: 2000 },
        { duration: '40s', target: 2000 },
        
        // 缓慢降低
        { duration: '20s', target: 0 },
      ],
      gracefulRampDown: '10s',
    },
  },
  thresholds: {
    'response_time': [
      'p(50)<20',   // 中位数 < 20ms
      'p(95)<100',  // P95 < 100ms
      'p(99)<200',  // P99 < 200ms
    ],
    'errors': ['rate<0.1'],  // 错误率 < 10%
    'checks': ['rate>0.9'],  // 检查通过率 > 90%
  },
};

const HOST = '127.0.0.1';
const PORT = '9090';
const MESSAGE_SIZE = 1024;
const MESSAGE = 'x'.repeat(MESSAGE_SIZE);

export default function () {
  let conn;
  
  try {
    const startTime = new Date();
    
    // 连接到服务器
    conn = tcp.connect(`${HOST}:${PORT}`, {
      timeout: '10s',
    });
    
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
      'response_received': (r) => r !== null && r.length > 0,
      'correct_size': (r) => r.length === MESSAGE_SIZE,
    });
    
    errorRate.add(!success ? 1 : 0);
    
  } catch (error) {
    errorRate.add(1);
  } finally {
    if (conn) {
      try {
        conn.close();
      } catch (e) {
        // 忽略关闭错误
      }
    }
  }
}

export function handleSummary(data) {
  const summary = generateSummary(data);
  
  return {
    'stdout': summary,
    'benchmark/k6_progressive_results.json': JSON.stringify(data, null, 2),
    'benchmark/k6_progressive_summary.txt': summary,
  };
}

function generateSummary(data) {
  let output = '\n';
  output += '================================================================================================\n';
  output += '                            K6 Socket 渐进式负载测试 - 结果报告\n';
  output += '================================================================================================\n\n';
  
  const metrics = data.metrics;
  
  // 总体统计
  output += '【总体统计】\n';
  output += '────────────────────────────────────────────────────────────────────────────────────────────────\n';
  
  if (metrics.iterations) {
    const totalReqs = metrics.iterations.values.count;
    const duration = data.state.testRunDurationMs / 1000;
    const rps = totalReqs / duration;
    
    output += `  总请求数:        ${totalReqs.toLocaleString()}\n`;
    output += `  测试时长:        ${duration.toFixed(1)} 秒\n`;
    output += `  平均 RPS:        ${rps.toFixed(2)}\n`;
  }
  
  if (metrics.vus) {
    output += `  峰值并发 VUs:    ${metrics.vus.values.max}\n`;
  }
  
  // 成功率
  if (metrics.checks) {
    const checkRate = (metrics.checks.values.passes / metrics.checks.values.count * 100);
    const passed = checkRate >= 90;
    output += `  检查通过率:      ${checkRate.toFixed(2)}% ${passed ? '✓' : '✗'}\n`;
  }
  
  if (metrics.errors) {
    const errRate = (metrics.errors.values.rate * 100);
    const passed = errRate < 10;
    output += `  错误率:          ${errRate.toFixed(2)}% ${passed ? '✓' : '✗'}\n`;
  }
  
  // 响应时间
  if (metrics.response_time) {
    output += '\n【响应时间】\n';
    output += '────────────────────────────────────────────────────────────────────────────────────────────────\n';
    const rt = metrics.response_time.values;
    
    output += `  平均值:          ${rt.avg.toFixed(2)} ms\n`;
    output += `  最小值:          ${rt.min.toFixed(2)} ms\n`;
    output += `  中位数 (P50):    ${rt.med.toFixed(2)} ms ${rt.med < 20 ? '✓' : '✗'}\n`;
    output += `  P90:             ${rt['p(90)'].toFixed(2)} ms\n`;
    output += `  P95:             ${rt['p(95)'].toFixed(2)} ms ${rt['p(95)'] < 100 ? '✓' : '✗'}\n`;
    output += `  P99:             ${rt['p(99)'].toFixed(2)} ms ${rt['p(99)'] < 200 ? '✓' : '✗'}\n`;
    output += `  最大值:          ${rt.max.toFixed(2)} ms\n`;
  }
  
  // 阈值检查
  output += '\n【阈值检查】\n';
  output += '────────────────────────────────────────────────────────────────────────────────────────────────\n';
  
  const thresholds = data.thresholds || {};
  for (const [name, result] of Object.entries(thresholds)) {
    const passed = result.ok ? '✓ 通过' : '✗ 失败';
    output += `  ${name.padEnd(30)} ${passed}\n`;
  }
  
  // 性能评估
  output += '\n【性能评估】\n';
  output += '────────────────────────────────────────────────────────────────────────────────────────────────\n';
  
  let rating = '优秀';
  let stars = '★★★★★';
  
  if (metrics.errors && metrics.errors.values.rate > 0.1) {
    rating = '需要优化';
    stars = '★★☆☆☆';
  } else if (metrics.response_time && metrics.response_time.values['p(95)'] > 100) {
    rating = '良好';
    stars = '★★★★☆';
  } else if (metrics.response_time && metrics.response_time.values['p(50)'] > 20) {
    rating = '良好';
    stars = '★★★★☆';
  }
  
  output += `  综合评级:        ${rating} ${stars}\n`;
  
  if (metrics.vus) {
    output += `  最大承载并发:    ${metrics.vus.values.max} VUs\n`;
  }
  
  if (metrics.iterations && data.state.testRunDurationMs) {
    const totalReqs = metrics.iterations.values.count;
    const duration = data.state.testRunDurationMs / 1000;
    const rps = totalReqs / duration;
    output += `  峰值吞吐量:      ${rps.toFixed(0)} RPS\n`;
  }
  
  output += '\n================================================================================================\n';
  output += '                                    测试完成                                                    \n';
  output += '================================================================================================\n\n';
  
  return output;
}
