# Koroutine HTTP Server 性能测试

本目录包含多种性能测试工具，用于评估 Koroutine HTTP Server 的性能。

## 测试工具

### 1. Locust 性能测试 ⭐ 推荐

[Locust](https://locust.io/) 是一个专业的 Python 负载测试工具，提供 Web UI 和强大的并发能力。

#### 快速开始

```bash
# 使用 uv 运行（推荐）
cd f:\code\self\koroutine_lib

# Web 界面模式（可视化测试）
uv run --with locust benchmark/run_locust.py --mode web

# 然后访问 http://localhost:8089 进行测试
```

#### 无头模式（命令行）

```bash
# 100 用户，每秒生成 20 个，运行 60 秒
uv run --with locust benchmark/run_locust.py --mode headless --users 100 --spawn-rate 20 --run-time 60s

# 更高负载测试
uv run --with locust benchmark/run_locust.py --mode headless --users 500 --spawn-rate 50 --run-time 120s
```

#### 参数说明

- `--mode`: `web` (Web界面) 或 `headless` (命令行)
- `--users`: 模拟用户数
- `--spawn-rate`: 每秒生成的用户数
- `--run-time`: 测试持续时间 (如: 30s, 5m, 1h)
- `--port`: 服务器端口 (默认: 8081)
- `--no-server`: 不自动启动服务器

#### 直接使用 Locust

如果服务器已经运行：

```bash
# 启动服务器
.\build\bin\http_server_bench.exe 8081

# 另一个终端运行 Locust
uv run --with locust locust -f benchmark/locustfile.py --host=http://localhost:8081
```

### 2. 并发性能测试 (Python)

使用 Python 的 ThreadPoolExecutor 进行并发测试。

```bash
# 完整测试（多级并发）
uv run benchmark/run_benchmark_concurrent.py --mode 3

# 快速测试
uv run benchmark/run_benchmark_concurrent.py --mode 1

# 自定义测试
uv run benchmark/run_benchmark_concurrent.py --mode 4 --requests 5000 --concurrency 100
```

### 3. 简单测试 (Windows PowerShell)

适合快速验证服务器功能。

```bash
uv run benchmark/run_benchmark_windows.py
```

## 典型测试结果

### Locust 测试 (100 并发用户)

```
总请求数:     16,262
成功率:       100%
QPS:          834.48 请求/秒
平均响应时间: 15.23 ms
中位数:       2 ms
```

### 性能对比

| 测试工具 | QPS | 平均延迟 | 并发数 |
|---------|-----|----------|--------|
| Locust  | 834 | 15 ms    | 100    |
| Python ThreadPool | 49 | 20 ms | 100 |
| PowerShell | 61 | 16 ms | 串行 |

**注**: Locust 是最专业和准确的测试工具。

## 编译要求

确保项目已编译：

```bash
cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release
```

## 使用 uv 的优势

使用 `uv` 运行测试脚本的好处：

1. **自动依赖管理**: 无需手动安装 locust、matplotlib 等
2. **隔离环境**: 不污染系统 Python 环境
3. **快速启动**: uv 比传统 pip 快得多
4. **一致性**: 确保所有人使用相同的依赖版本

## 高级用法

### 压力测试

```bash
# 1000 并发用户，持续 5 分钟
uv run --with locust benchmark/run_locust.py --mode headless \
  --users 1000 --spawn-rate 100 --run-time 5m
```

### 分布式测试

Locust 支持分布式测试，可以在多台机器上运行：

```bash
# Master 节点
uv run --with locust locust -f benchmark/locustfile.py --master

# Worker 节点（在其他机器上）
uv run --with locust locust -f benchmark/locustfile.py --worker --master-host=<master-ip>
```

## 故障排查

### 端口被占用

```bash
# Windows 查找占用端口的进程
netstat -ano | findstr :8081

# 杀死进程
taskkill /PID <PID> /F
```

### 连接被拒绝

确保服务器已启动且防火墙允许连接。

## 参考资料

- [Locust 官方文档](https://docs.locust.io/)
- [Koroutine 项目文档](https://docs.koroutine.bupt.online/)
