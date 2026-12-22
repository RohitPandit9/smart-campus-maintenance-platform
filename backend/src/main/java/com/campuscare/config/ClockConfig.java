package com.campuscare.config;

import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Central clock so SLA deadline arithmetic is deterministic in tests (tests override this bean with
 * a fixed clock). Scheduling is enabled here; the actual SLA job can be turned off with
 * campuscare.sla.scheduler-enabled=false.
 */
@Configuration
@EnableScheduling
public class ClockConfig {
  @Bean
  public Clock clock() {
    return Clock.systemUTC();
  }
}
