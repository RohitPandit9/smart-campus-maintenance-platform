import apiClient from "./apiClient";
import { USE_MOCK_API } from "../../config";

const sources = new Map([
  ["OLLAMA_DECISION_MODEL", "Ollama AI"],
  ["RULE_BASED_FALLBACK", "Rule-based fallback"],
  ["REVIEW_REQUIRED", "Human review required"],
]);

export function analysisSource(provider) {
  return sources.get(provider);
}

export async function analyzeDraft({ title, description }, signal) {
  if (USE_MOCK_API)
    throw new Error("AI analysis requires the connected backend.");
  const { data } = await apiClient.post(
    "/ai/analyze-complaint",
    { title, description },
    {
      signal,
      // Decision and summary are sequential, each with a 90 second server read timeout.
      timeout: 190000,
      timeoutErrorMessage:
        "Analysis timed out. Retry or submit without suggestions.",
    },
  );
  if (
    !analysisSource(data?.provider) ||
    ![
      "suggestedCategory",
      "suggestedPriority",
      "suggestedDepartment",
      "summary",
      "categoryExplanation",
      "priorityExplanation",
    ].every((key) => typeof data[key] === "string" && data[key].trim())
  ) {
    throw new Error(
      "The server returned an incomplete analysis. Please retry.",
    );
  }
  return data;
}

export async function detectDuplicates(
  { title, description, categoryId, buildingId, locationId },
  signal,
) {
  const { data } = await apiClient.post(
    "/ai/detect-duplicates",
    {
      title,
      description,
      categoryId,
      buildingId,
      locationId: locationId || null,
    },
    { signal, timeout: 95000 },
  );
  if (!Array.isArray(data?.duplicates))
    throw new Error("Duplicate check unavailable.");
  return data;
}
