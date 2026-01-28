"""
自动启动服务器并运行 Locust 测试的便捷脚本
"""
import subprocess
import time
import sys
import signal
from pathlib import Path

def find_server_exe():
    """查找 http_server_bench.exe"""
    possible_paths = [
        Path("build/bin/http_server_bench.exe"),
        Path("build_release/bin/http_server_bench.exe"),
    ]
    
    for path in possible_paths:
        if path.exists():
            return path.absolute()
    
    raise FileNotFoundError("找不到 http_server_bench.exe")

def start_server(exe_path, port=8081):
    """启动服务器"""
    print(f"启动服务器: {exe_path} (端口: {port})")
    process = subprocess.Popen(
        [str(exe_path), str(port)],
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT
    )
    time.sleep(2)
    
    if process.poll() is not None:
        print("服务器启动失败!")
        sys.exit(1)
    
    print(f"✓ 服务器已启动 (PID: {process.pid})")
    return process

def run_locust(mode="web", users=100, spawn_rate=10, run_time="60s", port=8081):
    """运行 Locust"""
    host = f"http://localhost:{port}"
    
    if mode == "web":
        print(f"\n启动 Locust Web UI...")
        print(f"访问: http://localhost:8089")
        print(f"目标主机: {host}")
        print("\n按 Ctrl+C 停止测试\n")
        
        cmd = [
            "locust",
            "-f", "benchmark/locustfile.py",
            "--host", host
        ]
    else:  # headless
        print(f"\n运行无头模式测试...")
        print(f"用户数: {users}")
        print(f"生成速率: {spawn_rate}/秒")
        print(f"运行时间: {run_time}")
        print(f"目标主机: {host}\n")
        
        cmd = [
            "locust",
            "-f", "benchmark/locustfile.py",
            "--host", host,
            "--headless",
            "-u", str(users),
            "-r", str(spawn_rate),
            "-t", run_time
        ]
    
    try:
        subprocess.run(cmd, check=True)
    except subprocess.CalledProcessError as e:
        print(f"Locust 运行失败: {e}")
    except KeyboardInterrupt:
        print("\n\n测试被中断")

def main():
    import argparse
    
    parser = argparse.ArgumentParser(description='Locust 性能测试启动器')
    parser.add_argument('--mode', choices=['web', 'headless'], default='web',
                       help='运行模式: web=Web界面, headless=命令行')
    parser.add_argument('--users', type=int, default=100,
                       help='模拟用户数 (headless模式)')
    parser.add_argument('--spawn-rate', type=int, default=10,
                       help='用户生成速率/秒 (headless模式)')
    parser.add_argument('--run-time', default='60s',
                       help='运行时间，如: 60s, 5m (headless模式)')
    parser.add_argument('--port', type=int, default=8081,
                       help='服务器端口')
    parser.add_argument('--no-server', action='store_true',
                       help='不启动服务器（假设已手动启动）')
    
    args = parser.parse_args()
    
    print("="*60)
    print("Koroutine HTTP Server - Locust 性能测试")
    print("="*60)
    
    server_process = None
    
    try:
        if not args.no_server:
            server_exe = find_server_exe()
            server_process = start_server(server_exe, args.port)
        else:
            print("跳过服务器启动（使用 --no-server）")
        
        run_locust(
            mode=args.mode,
            users=args.users,
            spawn_rate=args.spawn_rate,
            run_time=args.run_time,
            port=args.port
        )
        
    except FileNotFoundError as e:
        print(f"错误: {e}")
        sys.exit(1)
    except KeyboardInterrupt:
        print("\n\n收到中断信号...")
    finally:
        if server_process:
            print("\n正在停止服务器...")
            server_process.terminate()
            try:
                server_process.wait(timeout=5)
                print("服务器已停止")
            except subprocess.TimeoutExpired:
                server_process.kill()
                print("服务器已强制停止")

if __name__ == "__main__":
    main()
