# K6 Socket 最大负载测试脚本
# 自动启动服务器并运行 k6 测试

param(
    [string]$TestScript = "benchmark\k6_socket_stress.js",
    [int]$Port = 9090
)

$ErrorActionPreference = "Stop"

Write-Host "=" -NoNewline -ForegroundColor Cyan
Write-Host ("=" * 79) -ForegroundColor Cyan
Write-Host " K6 Socket 最大负载测试" -ForegroundColor Yellow
Write-Host "=" -NoNewline -ForegroundColor Cyan
Write-Host ("=" * 79) -ForegroundColor Cyan
Write-Host ""

# 检查 k6 是否安装
try {
    $k6Version = k6 version
    Write-Host "✓ K6 已安装: $k6Version" -ForegroundColor Green
} catch {
    Write-Host "✗ K6 未安装！请先安装 k6:" -ForegroundColor Red
    Write-Host "  winget install k6" -ForegroundColor Yellow
    exit 1
}

# 检查服务器程序
$serverExe = "build\bin\socket_server_bench.exe"
if (-not (Test-Path $serverExe)) {
    Write-Host "✗ 找不到服务器程序: $serverExe" -ForegroundColor Red
    Write-Host "  请先编译: cmake --build build --target socket_server_bench" -ForegroundColor Yellow
    exit 1
}

Write-Host "✓ 服务器程序: $serverExe" -ForegroundColor Green

# 停止可能存在的旧进程
Write-Host ""
Write-Host "清理旧进程..." -ForegroundColor Cyan
Get-Process | Where-Object {$_.ProcessName -like '*socket_server_bench*'} | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 500

# 启动服务器
Write-Host "启动 Socket Benchmark 服务器 (端口 $Port)..." -ForegroundColor Cyan
$serverProcess = Start-Process -FilePath $serverExe -ArgumentList $Port -PassThru -WindowStyle Hidden

# 等待服务器启动
Write-Host "等待服务器初始化..." -ForegroundColor Cyan
Start-Sleep -Seconds 3

# 检查服务器是否运行
if ($serverProcess.HasExited) {
    Write-Host "✗ 服务器启动失败！" -ForegroundColor Red
    exit 1
}

Write-Host "✓ 服务器已启动 (PID: $($serverProcess.Id))" -ForegroundColor Green
Write-Host ""

# 运行 k6 测试
Write-Host "=" -NoNewline -ForegroundColor Cyan
Write-Host ("=" * 79) -ForegroundColor Cyan
Write-Host " 开始 K6 负载测试" -ForegroundColor Yellow
Write-Host "=" -NoNewline -ForegroundColor Cyan
Write-Host ("=" * 79) -ForegroundColor Cyan
Write-Host ""

try {
    # 运行 k6
    & k6 run $TestScript
    
    Write-Host ""
    Write-Host "=" -NoNewline -ForegroundColor Cyan
    Write-Host ("=" * 79) -ForegroundColor Cyan
    Write-Host " 测试完成" -ForegroundColor Green
    Write-Host "=" -NoNewline -ForegroundColor Cyan
    Write-Host ("=" * 79) -ForegroundColor Cyan
    
} catch {
    Write-Host ""
    Write-Host "测试过程中出现错误: $_" -ForegroundColor Red
} finally {
    # 停止服务器
    Write-Host ""
    Write-Host "停止服务器..." -ForegroundColor Cyan
    Stop-Process -Id $serverProcess.Id -Force -ErrorAction SilentlyContinue
    Write-Host "✓ 服务器已停止" -ForegroundColor Green
}

Write-Host ""
Write-Host "Test results saved" -ForegroundColor Yellow
