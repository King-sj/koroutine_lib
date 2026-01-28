"""
Socket Benchmark Client
使用 asyncio 创建大量并发连接来测试 socket 服务器性能
"""
import asyncio
import time
import argparse
import statistics
from typing import List

async def send_receive(host: str, port: int, message: bytes, num_requests: int) -> tuple:
    """单个连接发送多次请求"""
    latencies = []
    
    try:
        reader, writer = await asyncio.open_connection(host, port)
        
        for _ in range(num_requests):
            start = time.perf_counter()
            
            # 发送消息
            writer.write(message)
            await writer.drain()
            
            # 接收响应
            response = await reader.read(len(message))
            if not response:
                break
            
            latency = (time.perf_counter() - start) * 1000  # ms
            latencies.append(latency)
        
        writer.close()
        await writer.wait_closed()
        
        return (len(latencies), latencies)
    except Exception as e:
        print(f"Connection error: {e}")
        return (0, [])

async def benchmark(host: str, port: int, num_connections: int, 
                   requests_per_conn: int, message_size: int):
    """运行 benchmark"""
    message = b'x' * message_size
    
    print(f"Starting socket benchmark:")
    print(f"  Target: {host}:{port}")
    print(f"  Connections: {num_connections}")
    print(f"  Requests per connection: {requests_per_conn}")
    print(f"  Message size: {message_size} bytes")
    print(f"  Total requests: {num_connections * requests_per_conn}")
    print()
    
    start_time = time.perf_counter()
    
    # 创建所有连接并发执行
    tasks = [
        send_receive(host, port, message, requests_per_conn)
        for _ in range(num_connections)
    ]
    
    results = await asyncio.gather(*tasks)
    
    duration = time.perf_counter() - start_time
    
    # 统计结果
    total_requests = sum(count for count, _ in results)
    all_latencies = []
    for _, latencies in results:
        all_latencies.extend(latencies)
    
    successful_connections = sum(1 for count, _ in results if count > 0)
    
    print("\n" + "="*60)
    print("Benchmark Results:")
    print("="*60)
    print(f"Duration: {duration:.2f}s")
    print(f"Successful connections: {successful_connections}/{num_connections}")
    print(f"Total requests: {total_requests}")
    print(f"Requests/sec: {total_requests/duration:.2f}")
    print(f"Throughput: {(total_requests * message_size * 2) / (1024*1024*duration):.2f} MB/s")
    
    if all_latencies:
        print(f"\nLatency statistics (ms):")
        print(f"  Mean: {statistics.mean(all_latencies):.2f}")
        print(f"  Median: {statistics.median(all_latencies):.2f}")
        print(f"  Min: {min(all_latencies):.2f}")
        print(f"  Max: {max(all_latencies):.2f}")
        print(f"  Stdev: {statistics.stdev(all_latencies):.2f}" if len(all_latencies) > 1 else "")
        
        # Percentiles
        sorted_latencies = sorted(all_latencies)
        p50 = sorted_latencies[int(len(sorted_latencies) * 0.50)]
        p90 = sorted_latencies[int(len(sorted_latencies) * 0.90)]
        p95 = sorted_latencies[int(len(sorted_latencies) * 0.95)]
        p99 = sorted_latencies[int(len(sorted_latencies) * 0.99)]
        
        print(f"\nPercentiles:")
        print(f"  50th: {p50:.2f} ms")
        print(f"  90th: {p90:.2f} ms")
        print(f"  95th: {p95:.2f} ms")
        print(f"  99th: {p99:.2f} ms")
    
    print("="*60)

def main():
    parser = argparse.ArgumentParser(description='Socket Benchmark Client')
    parser.add_argument('--host', default='127.0.0.1', help='Server host')
    parser.add_argument('--port', type=int, default=9090, help='Server port')
    parser.add_argument('-c', '--connections', type=int, default=100, 
                       help='Number of concurrent connections')
    parser.add_argument('-n', '--requests', type=int, default=100,
                       help='Number of requests per connection')
    parser.add_argument('-s', '--size', type=int, default=256,
                       help='Message size in bytes')
    
    args = parser.parse_args()
    
    asyncio.run(benchmark(
        args.host, 
        args.port, 
        args.connections, 
        args.requests,
        args.size
    ))

if __name__ == '__main__':
    main()
