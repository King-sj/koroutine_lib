# K6 Socket Max Load Test
# Auto start server and run k6 test

param(
    [string]$TestScript = "benchmark\http_k6_stress.js",
    [int]$Port = 9090,
    [string]$ServerExe = "build\bin\socket_server_bench.exe"
)

$ErrorActionPreference = "Stop"

Write-Host "================================================================================" -ForegroundColor Cyan
Write-Host " K6 Socket Max Load Test" -ForegroundColor Yellow
Write-Host "================================================================================" -ForegroundColor Cyan
Write-Host ""

# Check k6
try {
    $k6Version = k6 version
    Write-Host "K6 installed: $k6Version" -ForegroundColor Green
} catch {
    Write-Host "K6 not found! Install with: winget install k6" -ForegroundColor Red
    exit 1
}

# Check server
if (-not (Test-Path $ServerExe)) {
    Write-Host "Server not found: $ServerExe" -ForegroundColor Red
    exit 1
}

Write-Host "Server: $ServerExe" -ForegroundColor Green

# Cleanup old processes
Write-Host ""
Write-Host "Cleaning up old processes..." -ForegroundColor Cyan
Get-Process | Where-Object {$_.ProcessName -like '*socket_server_bench*'} | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 500

# Start server
Write-Host "Starting Socket Benchmark Server on port $Port..." -ForegroundColor Cyan
$serverProcess = Start-Process -FilePath $ServerExe -ArgumentList $Port -PassThru -WindowStyle Hidden

# Wait for server
Write-Host "Waiting for server..." -ForegroundColor Cyan
Start-Sleep -Seconds 3

if ($serverProcess.HasExited) {
    Write-Host "Server failed to start!" -ForegroundColor Red
    exit 1
}

Write-Host "Server started (PID: $($serverProcess.Id))" -ForegroundColor Green
Write-Host ""

# Run k6
Write-Host "================================================================================" -ForegroundColor Cyan
Write-Host " Running K6 Load Test" -ForegroundColor Yellow
Write-Host "================================================================================" -ForegroundColor Cyan
Write-Host ""

try {
    & k6 run $TestScript
    
    Write-Host ""
    Write-Host "================================================================================" -ForegroundColor Cyan
    Write-Host " Test Complete" -ForegroundColor Green
    Write-Host "================================================================================" -ForegroundColor Cyan
    
} catch {
    Write-Host ""
    Write-Host "Test error: $_" -ForegroundColor Red
} finally {
    Write-Host ""
    Write-Host "Stopping server..." -ForegroundColor Cyan
    Stop-Process -Id $serverProcess.Id -Force -ErrorAction SilentlyContinue
    Write-Host "Server stopped" -ForegroundColor Green
}

Write-Host ""
