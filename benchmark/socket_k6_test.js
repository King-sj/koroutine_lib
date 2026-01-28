import { check } from 'k6';
import tcp from 'k6/x/tcp';

// 测试配置
export const options = {
  stages: [
    { duration: '30s', target: 100 },   // 爬升到 100 VU
    { duration: '30s', target: 300 },   // 爬升到 300 VU
    { duration: '30s', target: 500 },   // 爬升到 500 VU
    { duration: '30s', target: 800 },   // 爬升到 800 VU
    { duration: '30s', target: 1000 },  // 爬升到 1000 VU
    { duration: '30s', target: 1500 },  // 爬升到 1500 VU
    { duration: '30s', target: 2000 },  // 爬升到 2000 VU
    { duration: '1m', target: 2000 },   // 保持 2000 VU
    { duration: '30s', target: 0 },     // 降至 0
  ],
  thresholds: {
    'iteration_duration': ['p(95)<50'],  // 95% 的请求应在 50ms 内完成
    'tcp_connecting_duration': ['p(95)<30'], // 连接建立应快速
  },
};

export default function () {
  const address = 'localhost:9090';
  const message = 'x'.repeat(1024); // 1KB 消息
  
  // 连接到服务器
  const conn = tcp.connect(address);
  
  if (conn) {
    // 发送数据
    const sent = conn.write(message);
    
    if (sent) {
      // 读取响应
      const response = conn.read(1024);
      
      check(response, {
        'received response': (r) => r !== null && r.length > 0,
        'correct echo': (r) => r === message,
      });
    }
    
    // 关闭连接
    conn.close();
  }
}
