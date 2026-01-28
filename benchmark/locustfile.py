"""
Locust 性能测试配置文件
用于测试 Koroutine HTTP Server 的性能

使用方法:
1. 启动服务器: ./build/bin/http_server_bench.exe 8081
2. 运行 Locust: uv run locust -f benchmark/locustfile.py --host=http://localhost:8081
3. 打开浏览器: http://localhost:8089

或者无头模式:
uv run locust -f benchmark/locustfile.py --host=http://localhost:8081 --headless -u 100 -r 10 -t 30s
"""

from locust import HttpUser, task, between, events
import time

class KoroutineUser(HttpUser):
    """模拟用户行为"""
    
    # 用户等待时间（秒）
    wait_time = between(0.1, 0.5)
    
    @task(10)
    def test_hello(self):
        """测试 /hi 接口 (权重10)"""
        self.client.get("/hi", name="/hi")
    
    @task(5)
    def test_hello_with_keep_alive(self):
        """测试保持连接的请求 (权重5)"""
        with self.client.get("/hi", catch_response=True, name="/hi (keep-alive)") as response:
            if response.status_code == 200:
                response.success()
            else:
                response.failure(f"Got status code {response.status_code}")
    
    def on_start(self):
        """用户开始时执行"""
        # 可以在这里做一些初始化，比如登录等
        pass

class FastUser(HttpUser):
    """快速请求用户（无等待）"""
    wait_time = between(0, 0.1)
    
    @task
    def fast_request(self):
        self.client.get("/hi")

# 自定义事件处理
@events.test_start.add_listener
def on_test_start(environment, **kwargs):
    """测试开始时的回调"""
    print("\n" + "="*60)
    print("Koroutine HTTP Server 性能测试开始")
    print("="*60)
    print(f"目标主机: {environment.host}")
    print(f"测试时间: {time.strftime('%Y-%m-%d %H:%M:%S')}")
    print("="*60 + "\n")

@events.test_stop.add_listener
def on_test_stop(environment, **kwargs):
    """测试结束时的回调"""
    print("\n" + "="*60)
    print("测试完成!")
    print("="*60)
    
    # 打印统计信息
    stats = environment.stats
    print(f"\n总请求数: {stats.total.num_requests}")
    print(f"失败数: {stats.total.num_failures}")
    print(f"平均响应时间: {stats.total.avg_response_time:.2f} ms")
    print(f"最小响应时间: {stats.total.min_response_time:.2f} ms")
    print(f"最大响应时间: {stats.total.max_response_time:.2f} ms")
    print(f"请求速率: {stats.total.total_rps:.2f} RPS")
    print("="*60 + "\n")
