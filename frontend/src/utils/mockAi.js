import { CATEGORY_DEPARTMENT } from "../constants";

/**
 * Deterministic mock of the future "AI Smart Analysis" backend feature.
 * No real AI API is called — keyword heuristics produce stable suggestions
 * so the demo behaves predictably.
 */

const CATEGORY_KEYWORDS = {
  Electrical: [
    "fan",
    "light",
    "electric",
    "power",
    "socket",
    "switch",
    "wiring",
    "tube",
    "bulb",
    "spark",
    "outlet",
  ],
  Plumbing: [
    "leak",
    "water",
    "tap",
    "pipe",
    "plumb",
    "drain",
    "sewage",
    "overflow",
    "blockage",
  ],
  Furniture: [
    "chair",
    "desk",
    "bench",
    "table",
    "furniture",
    "door",
    "lock",
    "shelf",
    "cupboard",
    "bed",
  ],
  Housekeeping: [
    "clean",
    "dust",
    "smell",
    "hygiene",
    "washroom",
    "toilet",
    "garbage",
    "trash",
    "odor",
  ],
  "Network & IT": [
    "wifi",
    "wi-fi",
    "network",
    "internet",
    "router",
    "lan",
    "connectivity",
    "bandwidth",
  ],
  "Lab Equipment": [
    "projector",
    "lab",
    "microscope",
    "equipment",
    "computer",
    "printer",
    "system",
    "machine",
  ],
  Infrastructure: [
    "window",
    "wall",
    "roof",
    "crack",
    "floor",
    "paint",
    "glass",
    "ceiling",
    "stair",
    "railing",
    "pane",
  ],
  HVAC: [
    "ac",
    "a/c",
    "air condition",
    "cooling",
    "ventilation",
    "heater",
    "hvac",
  ],
};

const CRITICAL_KEYWORDS = [
  "spark",
  "fire",
  "flood",
  "urgent",
  "hazard",
  "danger",
  "shock",
  "no water",
  "no power",
  "stuck",
  "sparking",
];
const HIGH_KEYWORDS = [
  "not working",
  "broken",
  "leak",
  "down",
  "failure",
  "failed",
  "completely",
  "entire",
  "overflow",
];
const LOW_KEYWORDS = ["minor", "small", "slightly", "cosmetic", "scratch"];

function countMatches(text, keywords) {
  return keywords.reduce(
    (count, kw) => (text.includes(kw) ? count + 1 : count),
    0,
  );
}

export function analyzeComplaint({ title = "", description = "" }) {
  const text = `${title} ${description}`.toLowerCase();

  // Suggested category — best keyword match, sensible default otherwise.
  let suggestedCategory = "Infrastructure";
  let bestScore = 0;
  Object.entries(CATEGORY_KEYWORDS).forEach(([category, keywords]) => {
    const score = countMatches(text, keywords);
    if (score > bestScore) {
      bestScore = score;
      suggestedCategory = category;
    }
  });

  // Suggested priority — urgency cues first, then severity, then default.
  let suggestedPriority = "MEDIUM";
  if (CRITICAL_KEYWORDS.some((kw) => text.includes(kw))) {
    suggestedPriority = "CRITICAL";
  } else if (HIGH_KEYWORDS.some((kw) => text.includes(kw))) {
    suggestedPriority = "HIGH";
  } else if (LOW_KEYWORDS.some((kw) => text.includes(kw))) {
    suggestedPriority = "LOW";
  }

  const department =
    CATEGORY_DEPARTMENT[suggestedCategory] || "Civil & Housekeeping";

  // Short summary — first meaningful sentence of the description.
  const firstSentence = description
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .find((s) => s.length > 0);
  const base = firstSentence || title || "Maintenance issue";
  const summary =
    base.length > 120 ? `${base.slice(0, 117).trimEnd()}...` : base;

  return {
    suggestedCategory,
    suggestedPriority,
    suggestedDepartment: department,
    summary,
    confidence: bestScore === 0 ? 0.52 : Math.min(0.96, 0.6 + bestScore * 0.12),
  };
}
