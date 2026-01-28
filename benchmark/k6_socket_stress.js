import tcp from 'k6/experimental/tcp';
import { check, sleep } from 'k6';
import { Counter, Trend, Rate } from 'k6/metrics';

// 自定义指标
const requestCounter = new Counter('requests_total');
const responseTime = new Trend('response_time');
const errorRate = new Rate('errors');

// 快速压测配置 - 找出最大 RPS
export const options = {
  scenarios: {
    constant_load: {
      executor: 'constant-vus',
      vus: 500,           // 固定 500 并发
      duration: '60s',    // 运行 60 秒
    },
  },
  thresholds: {
    'response_time': ['p(95)<50'],  // 95% 响应时间 < 50ms
    'errors': ['rate<0.05'],         // 错误率 < 5%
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
    
    if (!success) {
      errorRate.add(1);
    } else {
      errorRate.add(0);
    }
    
  } catch (error) {
    errorRate.add(1);
    // console.error(`Error: ${error}`);
  } finally {
    conn.close();
  }
}
