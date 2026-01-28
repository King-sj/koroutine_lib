#include <algorithm>
#include <atomic>
#include <iostream>
#include <memory>
#include <vector>

#include "koroutine/async_io/async_io.hpp"
#include "koroutine/koroutine.h"
#include "koroutine/debug.h"

using namespace koroutine;
using namespace koroutine::async_io;

// Performance counters
std::atomic<uint64_t> total_connections{0};
std::atomic<uint64_t> total_bytes_received{0};
std::atomic<uint64_t> total_bytes_sent{0};
std::atomic<uint64_t> total_messages{0};

// Store active tasks
std::vector<std::shared_ptr<Task<void>>> client_tasks;

Task<void> handle_client(std::shared_ptr<AsyncSocket> socket) {
  total_connections.fetch_add(1, std::memory_order_relaxed);
  
  try {
    char buffer[4096];  // Larger buffer for better performance
    
    while (true) {
      size_t n = co_await socket->read(buffer, sizeof(buffer));
      if (n == 0) break;  // Connection closed
      
      total_bytes_received.fetch_add(n, std::memory_order_relaxed);
      total_messages.fetch_add(1, std::memory_order_relaxed);
      
      // Echo back
      co_await socket->write(buffer, n);
      total_bytes_sent.fetch_add(n, std::memory_order_relaxed);
    }
    
    co_await socket->close();
  } catch (const std::exception& e) {
    // Silently ignore errors during benchmark
  }
}

Task<void> run_server(int port) {
  auto server = co_await AsyncServerSocket::bind(port);
  std::cout << "Socket Benchmark Server listening on port " << port << std::endl;
  std::cout << "Performance counters enabled" << std::endl;

  while (true) {
    auto client = co_await server->accept();

    // Create and start task
    auto task = std::make_shared<Task<void>>(handle_client(client));
    task->start();
    client_tasks.push_back(task);

    // Cleanup finished tasks periodically
    if (client_tasks.size() % 100 == 0) {
      auto it = std::remove_if(client_tasks.begin(), client_tasks.end(),
                               [](const auto& t) { return t->is_done(); });
      client_tasks.erase(it, client_tasks.end());
    }
  }
}

Task<void> print_stats() {
  uint64_t last_messages = 0;
  uint64_t last_bytes = 0;
  
  while (true) {
    co_await SleepAwaiter(5000);  // Every 5 seconds
    
    uint64_t current_messages = total_messages.load(std::memory_order_relaxed);
    uint64_t current_bytes = total_bytes_received.load(std::memory_order_relaxed);
    uint64_t connections = total_connections.load(std::memory_order_relaxed);
    
    uint64_t msg_delta = current_messages - last_messages;
    uint64_t bytes_delta = current_bytes - last_bytes;
    
    double msg_rate = msg_delta / 5.0;  // messages per second
    double throughput_mb = (bytes_delta / 5.0) / (1024.0 * 1024.0);  // MB/s
    
    std::cout << "\n[Stats] Connections: " << connections 
              << " | Active: " << client_tasks.size()
              << " | Msg/s: " << static_cast<uint64_t>(msg_rate)
              << " | Throughput: " << throughput_mb << " MB/s"
              << " | Total Msgs: " << current_messages << std::endl;
    
    last_messages = current_messages;
    last_bytes = current_bytes;
  }
}

int main(int argc, char** argv) {
  int port = 9090;
  if (argc > 1) {
    port = std::atoi(argv[1]);
  }

  // Disable debug logging for performance
  debug::set_level(debug::Level::None);
  
  std::cout << "Starting Socket Benchmark Server..." << std::endl;
  std::cout << "Hardware threads: " << std::thread::hardware_concurrency() << std::endl;

  // Start stats reporting task
  auto stats_task = std::make_shared<Task<void>>(print_stats());
  stats_task->start();

  Runtime::block_on(run_server(port));
  return 0;
}
