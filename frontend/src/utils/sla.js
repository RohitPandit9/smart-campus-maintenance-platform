import { OPEN_STATUSES, PRIORITIES } from "../constants";

const HOUR_MS = 60 * 60 * 1000;
const COMPLETED_STATUSES = ["RESOLVED", "VERIFIED"];
const ACKNOWLEDGED_STATUSES = ["ASSIGNED", "ACKNOWLEDGED"];
const ACKNOWLEDGED_OR_LATER_STATUSES = [
  "ASSIGNED",
  "ACKNOWLEDGED",
  "IN_PROGRESS",
  "RESOLVED",
  "VERIFIED",
];

function timestamp(value) {
  const parsed = value ? new Date(value).getTime() : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

function validHours(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function listErrors(errors) {
  return Object.values(errors)
    .flatMap((value) =>
      value && typeof value === "object" ? Object.values(value) : [value],
    )
    .filter(Boolean);
}

export function getSlaRuleValidationErrors(rules) {
  const errors = {};
  if (!Array.isArray(rules)) return { form: "Provide a valid SLA rules list." };

  const priorities = new Set();
  rules.forEach((rule) => {
    if (!PRIORITIES.includes(rule?.priority)) {
      errors.form = "Each SLA rule must use a supported priority.";
      return;
    }
    if (priorities.has(rule.priority)) {
      errors.form = `Only one SLA rule is allowed for ${rule.priority}.`;
      return;
    }
    priorities.add(rule.priority);

    const ruleErrors = {};
    const acknowledgeHours = validHours(rule.acknowledgeHours);
    const resolveHours = validHours(rule.resolveHours);
    if (acknowledgeHours == null) {
      ruleErrors.acknowledgeHours =
        "Acknowledgement time must be a positive number.";
    } else if (
      !Number.isInteger(Number(rule.acknowledgeHours)) ||
      acknowledgeHours < 1 ||
      acknowledgeHours > 720
    ) {
      // Backend SlaRule: acknowledgeHours is an Integer in [1, 720].
      ruleErrors.acknowledgeHours =
        "Acknowledgement time must be a whole number between 1 and 720 hours.";
    }
    if (resolveHours == null) {
      ruleErrors.resolveHours = "Resolution time must be a positive number.";
    } else if (
      !Number.isInteger(Number(rule.resolveHours)) ||
      resolveHours < 1 ||
      resolveHours > 2000
    ) {
      // Backend SlaRule: resolveHours is an Integer in [1, 2000].
      ruleErrors.resolveHours =
        "Resolution time must be a whole number between 1 and 2000 hours.";
    }
    if (
      acknowledgeHours != null &&
      resolveHours != null &&
      acknowledgeHours > resolveHours
    ) {
      ruleErrors.resolveHours =
        "Resolution time cannot be shorter than acknowledgement time.";
    }
    if (Object.keys(ruleErrors).length) errors[rule.priority] = ruleErrors;
  });

  const missingPriority = PRIORITIES.find(
    (priority) => !priorities.has(priority),
  );
  if (missingPriority) {
    errors.form = `An SLA rule is required for ${missingPriority}.`;
  }
  if (rules.length !== PRIORITIES.length) {
    errors.form = "Provide exactly one SLA rule for each priority.";
  }
  return errors;
}

export function validateSlaRules(rules) {
  const errors = getSlaRuleValidationErrors(rules);
  const message = listErrors(errors)[0];
  if (message) throw new Error(message);
  return rules.map((rule) => ({
    priority: rule.priority,
    acknowledgeHours: Number(rule.acknowledgeHours),
    resolveHours: Number(rule.resolveHours),
  }));
}

function latestReopenTimestamp(complaint) {
  const historyTimestamps = [
    ...(Array.isArray(complaint.statusHistory) ? complaint.statusHistory : [])
      .filter((entry) => entry.status === "REOPENED")
      .map((entry) => timestamp(entry.at)),
    ...(Array.isArray(complaint.reopenHistory)
      ? complaint.reopenHistory
      : []
    ).map((entry) => timestamp(entry.at)),
    timestamp(complaint.lastReopenedAt),
  ].filter((value) => value != null);
  return historyTimestamps.length ? Math.max(...historyTimestamps) : null;
}

function cycleStartTimestamp(complaint) {
  return latestReopenTimestamp(complaint) ?? timestamp(complaint.createdAt);
}

function acknowledgementTimestamp(complaint, cycleStart) {
  const assignmentTimes = (
    Array.isArray(complaint.assignmentHistory)
      ? complaint.assignmentHistory
      : []
  )
    .map((entry) => timestamp(entry.assignedAt))
    .filter((value) => value != null && value >= cycleStart);
  const statusTimes = (
    Array.isArray(complaint.statusHistory) ? complaint.statusHistory : []
  )
    .filter((entry) => ACKNOWLEDGED_STATUSES.includes(entry.status))
    .map((entry) => timestamp(entry.at))
    .filter((value) => value != null && value >= cycleStart);
  const candidates = [...assignmentTimes, ...statusTimes];
  return candidates.length ? Math.min(...candidates) : null;
}

function resolutionTimestamp(complaint, cycleStart) {
  const statusTimes = (
    Array.isArray(complaint.statusHistory) ? complaint.statusHistory : []
  )
    .filter((entry) => entry.status === "RESOLVED")
    .map((entry) => timestamp(entry.at))
    .filter((value) => value != null && value >= cycleStart);
  const resolutionHistoryTimes = (
    Array.isArray(complaint.resolutionHistory)
      ? complaint.resolutionHistory
      : []
  )
    .map((entry) => timestamp(entry.at))
    .filter((value) => value != null && value >= cycleStart);
  const currentResolution = timestamp(complaint.resolution?.at);
  if (currentResolution != null && currentResolution >= cycleStart) {
    statusTimes.push(currentResolution);
  }
  const candidates = [...statusTimes, ...resolutionHistoryTimes];
  return candidates.length ? Math.max(...candidates) : null;
}

function isoDate(value) {
  return value == null ? null : new Date(value).toISOString();
}

export function evaluateComplaintSla(complaint, rules, now = Date.now()) {
  const isCompleted = COMPLETED_STATUSES.includes(complaint.status);
  const excluded = ["REJECTED", "WITHDRAWN"].includes(complaint.status);
  const isOpen = OPEN_STATUSES.includes(complaint.status);
  const cycleStart = cycleStartTimestamp(complaint);
  const rule = (rules || []).find(
    (candidate) => candidate.priority === complaint.priority,
  );
  const acknowledgeHours = validHours(rule?.acknowledgeHours);
  const resolveHours = validHours(rule?.resolveHours);
  const acknowledgementDeadline =
    cycleStart != null && acknowledgeHours != null
      ? cycleStart + acknowledgeHours * HOUR_MS
      : null;
  const resolutionDeadline =
    cycleStart != null && resolveHours != null
      ? cycleStart + resolveHours * HOUR_MS
      : null;

  if (excluded) {
    return {
      status: "NOT_APPLICABLE",
      isOpen: false,
      isCompleted: false,
      overdue: false,
      compliant: null,
      incompleteStages: [],
      cycleStartAt: isoDate(cycleStart),
      acknowledgementDeadlineAt: isoDate(acknowledgementDeadline),
      acknowledgedAt: null,
      acknowledgementTimeMs: null,
      acknowledgementBreached: false,
      remainingAcknowledgementMs: null,
      resolutionDeadlineAt: isoDate(resolutionDeadline),
      resolvedAt: null,
      resolutionTimeMs: null,
      resolutionBreached: false,
      remainingResolutionMs: null,
      remainingTimeMs: null,
    };
  }

  const incompleteStages = [];
  if (cycleStart == null) incompleteStages.push("submission-time");
  if (acknowledgeHours == null || resolveHours == null)
    incompleteStages.push("sla-rule");

  if (cycleStart == null || acknowledgeHours == null || resolveHours == null) {
    return {
      status: "INCOMPLETE_DATA",
      isOpen,
      isCompleted,
      overdue: false,
      compliant: null,
      incompleteStages,
      cycleStartAt: isoDate(cycleStart),
      acknowledgementDeadlineAt: isoDate(acknowledgementDeadline),
      acknowledgedAt: null,
      acknowledgementTimeMs: null,
      acknowledgementBreached: false,
      remainingAcknowledgementMs: null,
      resolutionDeadlineAt: isoDate(resolutionDeadline),
      resolvedAt: null,
      resolutionTimeMs: null,
      resolutionBreached: false,
      remainingResolutionMs: null,
      remainingTimeMs: null,
    };
  }

  const acknowledgedAtMs = acknowledgementTimestamp(complaint, cycleStart);
  const resolvedAtMs = resolutionTimestamp(complaint, cycleStart);
  const acknowledgementStageComplete =
    acknowledgedAtMs != null ||
    ACKNOWLEDGED_OR_LATER_STATUSES.includes(complaint.status);

  if (isCompleted && acknowledgedAtMs == null) {
    incompleteStages.push("acknowledgement-time");
  }
  if (acknowledgementStageComplete && acknowledgedAtMs == null) {
    incompleteStages.push("acknowledgement-time");
  }
  if (isCompleted && resolvedAtMs == null) {
    incompleteStages.push("resolution-time");
  }

  const acknowledgementBreached =
    acknowledgedAtMs != null
      ? acknowledgedAtMs > acknowledgementDeadline
      : isOpen &&
        !acknowledgementStageComplete &&
        now > acknowledgementDeadline;
  const resolutionBreached =
    resolvedAtMs != null
      ? resolvedAtMs > resolutionDeadline
      : isOpen && now > resolutionDeadline;
  const acknowledgementTimeMs =
    acknowledgedAtMs == null ? null : acknowledgedAtMs - cycleStart;
  const resolutionTimeMs =
    resolvedAtMs == null ? null : resolvedAtMs - cycleStart;

  let status = "ON_TRACK";
  if (isCompleted) {
    if (acknowledgedAtMs == null || resolvedAtMs == null) {
      status = "INCOMPLETE_DATA";
    } else if (acknowledgementBreached || resolutionBreached) {
      status = "COMPLETED_AFTER_SLA";
    } else {
      status = "COMPLETED_WITHIN_SLA";
    }
  } else if (resolutionBreached) {
    status = "RESOLUTION_BREACHED";
  } else if (acknowledgementBreached) {
    status = "ACKNOWLEDGEMENT_BREACHED";
  } else if (incompleteStages.length) {
    status = "INCOMPLETE_DATA";
  }

  const remainingAcknowledgementMs =
    acknowledgedAtMs == null && !acknowledgementStageComplete
      ? acknowledgementDeadline - now
      : null;
  const remainingResolutionMs = isOpen ? resolutionDeadline - now : null;
  const remainingTimeMs = !isOpen
    ? null
    : remainingAcknowledgementMs != null
      ? remainingAcknowledgementMs
      : remainingResolutionMs;
  const compliant =
    isCompleted && acknowledgedAtMs != null && resolvedAtMs != null
      ? !acknowledgementBreached && !resolutionBreached
      : null;

  return {
    status,
    isOpen,
    isCompleted,
    overdue: isOpen && (acknowledgementBreached || resolutionBreached),
    compliant,
    incompleteStages: [...new Set(incompleteStages)],
    cycleStartAt: isoDate(cycleStart),
    acknowledgementDeadlineAt: isoDate(acknowledgementDeadline),
    acknowledgedAt: isoDate(acknowledgedAtMs),
    acknowledgementTimeMs,
    acknowledgementBreached,
    remainingAcknowledgementMs,
    resolutionDeadlineAt: isoDate(resolutionDeadline),
    resolvedAt: isoDate(resolvedAtMs),
    resolutionTimeMs,
    resolutionBreached,
    remainingResolutionMs,
    remainingTimeMs,
  };
}

function approachingWindowMs(hours) {
  return Math.min(hours * 0.25, 4) * HOUR_MS;
}

export function getSlaNotificationEvents(complaint, rules, now = Date.now()) {
  const assessment = evaluateComplaintSla(complaint, rules, now);
  const rule = (rules || []).find(
    (candidate) => candidate.priority === complaint.priority,
  );
  const acknowledgeHours = validHours(rule?.acknowledgeHours);
  const resolveHours = validHours(rule?.resolveHours);
  if (
    assessment.status === "NOT_APPLICABLE" ||
    !assessment.cycleStartAt ||
    acknowledgeHours == null ||
    resolveHours == null
  ) {
    return [];
  }

  const events = [];
  const cycleKey = `${complaint.id}:${assessment.cycleStartAt}`;
  const acknowledgementDeadline = timestamp(
    assessment.acknowledgementDeadlineAt,
  );
  const resolutionDeadline = timestamp(assessment.resolutionDeadlineAt);
  const acknowledgementPending =
    assessment.isOpen &&
    !assessment.acknowledgedAt &&
    assessment.remainingAcknowledgementMs != null;
  const resolutionPending = assessment.isOpen && !assessment.resolvedAt;

  if (assessment.acknowledgementBreached) {
    events.push({
      title: "Acknowledgement SLA breached",
      message: `${complaint.id} exceeded its ${acknowledgeHours}-hour acknowledgement target.`,
      eventKey: `sla:acknowledgement-breached:${cycleKey}`,
      createdAt: assessment.acknowledgedAt || isoDate(acknowledgementDeadline),
      type: "SLA",
      relatedComplaintId: complaint.id,
    });
  } else if (
    acknowledgementPending &&
    assessment.remainingAcknowledgementMs > 0 &&
    assessment.remainingAcknowledgementMs <=
      approachingWindowMs(acknowledgeHours)
  ) {
    events.push({
      title: "Acknowledgement deadline approaching",
      message: `${complaint.id} is approaching its acknowledgement deadline.`,
      eventKey: `sla:acknowledgement-approaching:${cycleKey}`,
      createdAt: isoDate(now),
      type: "SLA",
      relatedComplaintId: complaint.id,
    });
  }

  if (assessment.resolutionBreached) {
    events.push({
      title: "Resolution SLA breached",
      message: `${complaint.id} exceeded its ${resolveHours}-hour resolution target.`,
      eventKey: `sla:resolution-breached:${cycleKey}`,
      createdAt: assessment.resolvedAt || isoDate(resolutionDeadline),
      type: "SLA",
      relatedComplaintId: complaint.id,
    });
  } else if (
    resolutionPending &&
    assessment.remainingResolutionMs > 0 &&
    assessment.remainingResolutionMs <= approachingWindowMs(resolveHours)
  ) {
    events.push({
      title: "Resolution deadline approaching",
      message: `${complaint.id} is approaching its resolution deadline.`,
      eventKey: `sla:resolution-approaching:${cycleKey}`,
      createdAt: isoDate(now),
      type: "SLA",
      relatedComplaintId: complaint.id,
    });
  }

  return events;
}
