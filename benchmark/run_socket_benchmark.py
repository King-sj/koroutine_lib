"""
Socket Benchmark Runner
自动启动 socket_server_bench 并运行性能测试
"""
import subprocess
import time
import argparse
import sys
import os

def run_benchmark(host='127.0.0.1', port=9090, connections=100, requests=100, message_size=256):
    """运行完整的 socket benchmark"""
    
    server_exe = "build/bin/socket_server_bench.exe"
    if not os.path.exists(server_exe):
        print(f"错误: 找不到服务器程序 {server_exe}")
        print("请先编译项目: cmake --build build --target socket_server_bench")
        return False
    
    print("="*60)
    print("Socket Benchmark Test")
    print("="*60)
    print(f"Server: {server_exe}")
    print(f"Port: {port}")
    print()
    
    # 启动服务器
    print("启动 socket benchmark 服务器...")
    server_process = subprocess.Popen(
        [server_exe, str(port)],
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1
    )
    
    # 等待服务器启动
    print("等待服务器初始化...")
    time.sleep(2)
    
    # 检查服务器是否还在运行
    if server_process.poll() is not None:
        print("服务器启动失败！")
        output, _ = server_process.communicate()
        print(output)
        return False
    
    print("服务器已启动，开始运行客户端测试...\n")
    
    try:
        # 运行客户端测试
        client_cmd = [
            sys.executable, "-u",  # -u for unbuffered output
            "benchmark/socket_bench_client.py",
            "--host", host,
            "--port", str(port),
            "-c", str(connections),
            "-n", str(requests),
            "-s", str(message_size)
        ]
        
        print(f"运行命令: {' '.join(client_cmd)}\n")
        
        result = subprocess.run(
            client_cmd,
            check=True,
            text=True
        )
        
        print("\n" + "="*60)
        print("测试完成！")
        print("="*60)
        
    except subprocess.CalledProcessError as e:
        print(f"\n客户端测试失败: {e}")
        return False
    except KeyboardInterrupt:
        print("\n测试被用户中断")
    finally:
        # 关闭服务器
        print("\n关闭服务器...")
        server_process.terminate()
        try:
            server_process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            print("强制关闭服务器...")
            server_process.kill()
            server_process.wait()
    
    return True

def main():
    parser = argparse.ArgumentParser(description='Socket Benchmark Runner')
    parser.add_argument('--host', default='127.0.0.1', help='Server host')
    parser.add_argument('--port', type=int, default=9090, help='Server port')
    parser.add_argument('-c', '--connections', type=int, default=100,
                       help='Number of concurrent connections')
    parser.add_argument('-n', '--requests', type=int, default=100,
                       help='Number of requests per connection')
    parser.add_argument('-s', '--size', type=int, default=256,
                       help='Message size in bytes')
    
    args = parser.parse_args()
    
    success = run_benchmark(
        args.host,
        args.port,
        args.connections,
        args.requests,
        args.size
    )
    
    sys.exit(0 if success else 1)

if __name__ == '__main__':
    main()
