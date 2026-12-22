/**
 * Seed SLA rules (hours) by priority.
 * Acknowledge = max time to first respond/assign.
 * Resolve = max time to fully resolve after submission.
 */
export const seedSlaRules = [
  { priority: "CRITICAL", acknowledgeHours: 1, resolveHours: 8 },
  { priority: "HIGH", acknowledgeHours: 2, resolveHours: 24 },
  { priority: "MEDIUM", acknowledgeHours: 8, resolveHours: 72 },
  { priority: "LOW", acknowledgeHours: 24, resolveHours: 120 },
];
