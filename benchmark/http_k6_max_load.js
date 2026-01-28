import { check } from 'k6';
import http from 'k6/http';

// 极限负载测试配置 - 找出最大承载能力
export const options = {
  scenarios: {
    // 场景 1: 快速基准 - 50 VU
    baseline_50: {
      executor: 'constant-vus',
      vus: 50,
      duration: '20s',
      tags: { vus: '50' },
    },
    // 场景 2: 100 VU
    load_100: {
      executor: 'constant-vus',
      vus: 100,
      duration: '20s',
      startTime: '25s',
      tags: { vus: '100' },
    },
    // 场景 3: 300 VU
    load_300: {
      executor: 'constant-vus',
      vus: 300,
      duration: '20s',
      startTime: '50s',
      tags: { vus: '300' },
    },
    // 场景 4: 500 VU
    load_500: {
      executor: 'constant-vus',
      vus: 500,
      duration: '30s',
      startTime: '1m15s',
      tags: { vus: '500' },
    },
    // 场景 5: 800 VU
    load_800: {
      executor: 'constant-vus',
      vus: 800,
      duration: '30s',
      startTime: '1m50s',
      tags: { vus: '800' },
    },
    // 场景 6: 1000 VU
    load_1000: {
      executor: 'constant-vus',
      vus: 1000,
      duration: '30s',
      startTime: '2m25s',
      tags: { vus: '1000' },
    },
    // 场景 7: 1500 VU
    load_1500: {
      executor: 'constant-vus',
      vus: 1500,
      duration: '30s',
      startTime: '3m0s',
      tags: { vus: '1500' },
    },
    // 场景 8: 2000 VU - 极限测试
    load_2000: {
      executor: 'constant-vus',
      vus: 2000,
      duration: '45s',
      startTime: '3m35s',
      tags: { vus: '2000' },
    },
    // 场景 9: 3000 VU - 超极限
    load_3000: {
      executor: 'constant-vus',
      vus: 3000,
      duration: '30s',
      startTime: '4m25s',
      tags: { vus: '3000' },
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<200', 'p(99)<500'],
    http_req_failed: ['rate<0.05'], // 允许 5% 错误率
  },
};

export default function () {
  const url = 'http://localhost:8088/hi';
  
  const res = http.get(url, {
    timeout: '10s',
  });
  
  check(res, {
    'status is 200': (r) => r.status === 200,
  });
}

export function handleSummary(data) {
  console.log('\n' + '='.repeat(80));
  console.log('K6 最大负载测试结果');
  console.log('='.repeat(80) + '\n');
  
  const metrics = data.metrics;
  
  // 总体统计
  if (metrics.http_reqs) {
    console.log(`总请求数: ${metrics.http_reqs.values.count.toLocaleString()}`);
    console.log(`请求速率: ${metrics.http_reqs.values.rate.toFixed(2)} req/s\n`);
  }
  
  // 延迟统计
  if (metrics.http_req_duration) {
    const d = metrics.http_req_duration.values;
    console.log('请求延迟:');
    console.log(`  平均值: ${d.avg.toFixed(2)} ms`);
    console.log(`  中位数: ${d.med.toFixed(2)} ms`);
    console.log(`  P90:    ${d['p(90)'].toFixed(2)} ms`);
    console.log(`  P95:    ${d['p(95)'].toFixed(2)} ms`);
    console.log(`  P99:    ${d['p(99)'] ? d['p(99)'].toFixed(2) : 'N/A'} ms`);
    console.log(`  最大值: ${d.max.toFixed(2)} ms\n`);
  }
  
  // 失败率
  if (metrics.http_req_failed) {
    const failedCount = metrics.http_req_failed.values.count || 0;
    const failRate = (metrics.http_req_failed.values.rate * 100).toFixed(2);
    console.log(`失败请求: ${failedCount.toLocaleString()} (${failRate}%)\n`);
  }
  
  // VU 统计
  if (metrics.vus_max) {
    console.log(`最大并发 VU: ${metrics.vus_max.values.max}\n`);
  }
  
  // 按场景分析
  console.log('='.repeat(80));
  console.log('各并发级别性能分析');
  console.log('='.repeat(80));
  
  // 提取每个场景的性能数据
  const scenarios = ['50', '100', '300', '500', '800', '1000', '1500', '2000', '3000'];
  
  console.log('\n并发数     请求数         成功率      平均延迟    P95延迟');
  console.log('-'.repeat(80));
  
  for (const vus of scenarios) {
    const tagKey = `{vus:${vus}}`;
    
    // 从标签中获取该场景的指标
    if (metrics.http_reqs && metrics.http_reqs.values) {
      // k6 不直接提供按标签分组的数据，这里显示总体趋势
      console.log(`${vus.padEnd(10)} (查看详细日志)`);
    }
  }
  
  console.log('\n' + '='.repeat(80));
  console.log('测试完成！详细结果已保存。');
  console.log('='.repeat(80) + '\n');
  
  return {
    'benchmark/k6_max_load_results.json': JSON.stringify(data, null, 2),
  };
}
