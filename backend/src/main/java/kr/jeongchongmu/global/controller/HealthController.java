package kr.jeongchongmu.global.controller;

import java.util.Map;
import org.springframework.data.redis.core.*;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/health")
public class HealthController {
 private final JdbcTemplate jdbc;private final StringRedisTemplate redis;
 public HealthController(JdbcTemplate jdbc,StringRedisTemplate redis){this.jdbc=jdbc;this.redis=redis;}
 @GetMapping("/live") public Map<String,String> live(){return Map.of("status","UP");}
 @GetMapping("/ready") public ResponseEntity<Map<String,String>> ready(){try{jdbc.queryForObject("SELECT 1",Integer.class);String pong=redis.execute((RedisCallback<String>)connection->connection.ping());if(!"PONG".equals(pong))throw new IllegalStateException();return ResponseEntity.ok(Map.of("status","UP"));}catch(RuntimeException error){return ResponseEntity.status(503).body(Map.of("status","OUT_OF_SERVICE"));}}
}
