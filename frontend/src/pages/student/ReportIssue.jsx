import useImageRead, { IMAGE_ACCEPT } from "../../hooks/useImageRead";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Sparkles, Upload, X } from "lucide-react";
import toast from "react-hot-toast";
import complaintApi from "../../services/api/complaintApi";
import adminApi from "../../services/api/adminApi";
import useAsync from "../../hooks/useAsync";
import { analyzeDraft, detectDuplicates } from "../../services/api/analysisApi";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Button from "../../components/ui/Button.jsx";
import Card, { CardBody } from "../../components/ui/Card.jsx";
import {
  FormField,
  TextInput,
  TextArea,
  Select,
} from "../../components/ui/FormField.jsx";
import { PriorityBadge } from "../../components/ui/Badge.jsx";

import ConfirmDialog from "../../components/ui/ConfirmDialog";
import { PRIORITY_COLORS, PRIORITY_LABELS } from "../../constants";

const TITLE_MAX = 180;
const DESCRIPTION_MAX = 1200;

function Section({ number, title, children }) {
  return (
    <Card className="min-w-0">
      <CardBody className="space-y-4">
        <h2 className="flex items-center gap-3 border-b border-line pb-3 text-base font-semibold text-ink">
          <span className="rounded-lg bg-teal-soft px-2 py-1 text-xs font-semibold text-teal">
            {number}
          </span>
          {title}
        </h2>
        {children}
      </CardBody>
    </Card>
  );
}

function focusError(errors) {
  const ids = {
    title: "title",
    description: "description",
    categoryId: "category",
    buildingId: "building",
    floor: "location-floor",
    locationId: "location",
  };
  const key = Object.keys(ids).find((name) => errors[name]);
  if (!key) return;
  const field = document.getElementById(ids[key]);
  if (!field) return;
  const target = field.disabled ? field.closest("div") : field;
  if (field.disabled) target.tabIndex = -1;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: "center", behavior: "instant" });
}

export default function ReportIssue() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: "",
    description: "",
    categoryId: "",
    priority: "MEDIUM",
    buildingId: "",
    floor: "",
    locationId: "",
    image: null,
  });
  const [errors, setErrors] = useState({});
  const shouldFocusError = useRef(false);
  useLayoutEffect(() => {
    if (shouldFocusError.current) {
      shouldFocusError.current = false;
      focusError(errors);
    }
  }, [errors]);
  const [loading, setLoading] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [dragging, setDragging] = useState(false);
  const dirty = Object.entries(form).some(([key, value]) =>
    key === "priority" ? value !== "MEDIUM" : Boolean(value),
  );

  const {
    data: buildings,
    loading: buildingsLoading,
    error: buildingsError,
    reload: reloadBuildings,
  } = useAsync(() => adminApi.getBuildings(), []);
  const {
    data: locations,
    loading: locationsLoading,
    error: locationsError,
    reload: reloadLocations,
  } = useAsync(() => adminApi.getLocations(), []);
  const {
    data: categories,
    loading: categoriesLoading,
    error: categoriesError,
  } = useAsync(() => adminApi.getCategories(), []);

  useEffect(() => {
    const refreshLocations = () => {
      reloadBuildings();
      reloadLocations();
    };
    window.addEventListener("storage", refreshLocations);
    window.addEventListener("campuscare:mock-store", refreshLocations);
    return () => {
      window.removeEventListener("storage", refreshLocations);
      window.removeEventListener("campuscare:mock-store", refreshLocations);
    };
  }, [reloadBuildings, reloadLocations]);

  const activeCategories = (categories || []).filter(
    (category) => category.active && category.departmentActive,
  );
  const selectedCategory = activeCategories.find(
    (category) => category.id === form.categoryId,
  );
  const activeBuildings = (buildings || []).filter(
    (building) => building.active,
  );
  const activeBuildingIds = new Set(
    activeBuildings.map((building) => building.id),
  );
  const activeLocations = (locations || []).filter(
    (location) => location.active && activeBuildingIds.has(location.buildingId),
  );
  const availableFloors = useMemo(
    () =>
      [
        ...new Set(
          activeLocations
            .filter((location) => location.buildingId === form.buildingId)
            .map((location) => String(location.floor || "0")),
        ),
      ].sort((a, b) => Number(a) - Number(b)),
    [activeLocations, form.buildingId],
  );

  const filteredLocations = useMemo(() => {
    if (!form.buildingId || !form.floor) return [];
    return activeLocations.filter(
      (location) =>
        location.buildingId === form.buildingId &&
        String(location.floor || "0") === form.floor,
    );
  }, [activeLocations, form.buildingId, form.floor]);

  const pending = useRef(null);
  const [aiAnalysis, setAnalysis] = useState(null);
  const [phase, setPhase] = useState("");
  const [analysisError, setAnalysisError] = useState("");
  const [duplicates, setDuplicates] = useState(null);
  const [duplicateError, setDuplicateError] = useState(false);

  useEffect(() => () => pending.current?.abort(), []);

  function cancelAnalysis() {
    pending.current?.abort();
    pending.current = null;
    setPhase("");
  }

  async function handleAnalyze() {
    if (pending.current || loading) return;
    const { title, description } = validate();
    setErrors((prev) => ({ ...prev, title, description }));
    if (title || description) {
      shouldFocusError.current = true;
      setAnalysisError("Enter a title and description before analyzing.");
      return;
    }

    const controller = new AbortController();
    pending.current = controller;
    const { signal } = controller;
    setAnalysis(null);
    setAnalysisError("");
    setDuplicates(null);
    setDuplicateError(false);
    setPhase("Analyzing...");
    try {
      const result = await analyzeDraft(form, signal);
      if (signal.aborted) return;
      setAnalysis(result);
      if (
        form.categoryId &&
        form.buildingId &&
        result.provider !== "REVIEW_REQUIRED"
      ) {
        setPhase("Checking duplicates...");
        try {
          const matches = await detectDuplicates(form, signal);
          if (!signal.aborted) setDuplicates(matches);
        } catch {
          if (!signal.aborted) setDuplicateError(true);
        }
      }
    } catch (error) {
      if (!signal.aborted)
        setAnalysisError(error.message || "Could not analyze this complaint.");
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setPhase("");
      }
    }
  }

  function setField(name, value) {
    const textChanged = name === "title" || name === "description";
    const scopeChanged = [
      "categoryId",
      "buildingId",
      "floor",
      "locationId",
    ].includes(name);
    if (textChanged || (scopeChanged && phase === "Analyzing...")) {
      cancelAnalysis();
      setAnalysis(null);
      setAnalysisError("");
    }
    if (textChanged || scopeChanged) {
      if (phase === "Checking duplicates...") cancelAnalysis();
      setDuplicates(null);
      setDuplicateError(false);
    }
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: null }));
  }

  const imageRead = useImageRead();
  function attachImage(files) {
    if (loading || imageRead.reading) return;
    imageRead.readFiles(
      files,
      (data) => setField("image", data),
      (message) => toast.error(message),
    );
  }

  function removeImage() {
    setField("image", null);
  }

  function validate() {
    const errs = {};
    if (!form.title.trim()) errs.title = "Title is required.";
    if (!form.description.trim()) errs.description = "Description is required.";
    if (form.description.length > DESCRIPTION_MAX)
      errs.description = `Description must be under ${DESCRIPTION_MAX} characters.`;
    if (!form.categoryId) errs.categoryId = "Please select a category.";
    if (!form.buildingId) errs.buildingId = "Please select a building.";
    if (!form.floor) errs.floor = "Please select a floor.";
    if (!form.locationId) errs.locationId = "Please select a location.";
    return errs;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (loading || imageRead.reading) return;
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      shouldFocusError.current = true;
      return;
    }

    cancelAnalysis();
    setLoading(true);
    try {
      const payload = {
        title: form.title,
        description: form.description,
        categoryId: form.categoryId,
        category: selectedCategory?.name || "",
        buildingId: form.buildingId,
        locationId: form.locationId,
        location:
          activeLocations.find((l) => l.id === form.locationId)?.label || "",
        image: form.image,
        aiAnalysis,
        priority: form.priority,
      };
      const created = await complaintApi.createComplaint(payload);
      toast.success(`Complaint ${created.id} submitted successfully!`);
      navigate(`/student/complaints/${created.id}`);
    } catch (err) {
      toast.error(err.message || "Failed to submit complaint.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Report New Issue"
        description="Describe the issue and where it happened. You can ask AI for suggestions before submitting."
      />
      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid min-w-0 grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,32%)]"
      >
        <fieldset disabled={loading} className="min-w-0 space-y-5">
          <Section number="01" title="Issue Details">
            <FormField
              label="Complaint Title"
              htmlFor="title"
              required
              error={errors.title}
              helper={form.title.length + "/" + TITLE_MAX + " characters"}
            >
              <TextInput
                id="title"
                value={form.title}
                onChange={(e) => setField("title", e.target.value)}
                placeholder="e.g. Broken ceiling fan in Room 204"
                error={errors.title}
                maxLength={TITLE_MAX}
              />
            </FormField>
            <FormField
              label="Detailed Description"
              htmlFor="description"
              required
              error={errors.description}
              helper={`${form.description.length}/${DESCRIPTION_MAX} characters`}
            >
              <TextArea
                id="description"
                value={form.description}
                onChange={(e) => setField("description", e.target.value)}
                placeholder="Describe the issue in detail — what is broken, where exactly, how it affects you..."
                error={errors.description}
                maxLength={DESCRIPTION_MAX}
                rows={5}
              />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Category"
                htmlFor="category"
                required
                error={errors.categoryId}
                helper={
                  selectedCategory
                    ? `Responsible department: ${selectedCategory.departmentName}`
                    : undefined
                }
              >
                <Select
                  id="category"
                  value={form.categoryId}
                  onChange={(e) => setField("categoryId", e.target.value)}
                  error={errors.categoryId}
                  disabled={categoriesLoading || Boolean(categoriesError)}
                >
                  <option value="">Select category…</option>
                  {activeCategories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </Select>
                {categoriesError && (
                  <p role="alert" className="mt-1 text-xs text-red-600">
                    Could not load categories. {categoriesError.message}
                  </p>
                )}
                {!categoriesLoading &&
                  !categoriesError &&
                  activeCategories.length === 0 && (
                    <p className="mt-1 text-xs text-red-600">
                      No active categories with active department mappings are
                      available.
                    </p>
                  )}
              </FormField>
              <FormField
                label="Priority"
                htmlFor="priority"
                helper="AI suggestions won’t change your selection."
              >
                <Select
                  id="priority"
                  value={form.priority}
                  onChange={(e) => setField("priority", e.target.value)}
                  className={"font-medium " + PRIORITY_COLORS[form.priority]}
                >
                  {["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((priority) => (
                    <option
                      key={priority}
                      value={priority}
                      className={PRIORITY_COLORS[priority]}
                    >
                      {PRIORITY_LABELS[priority]}
                    </option>
                  ))}
                </Select>
              </FormField>
            </div>
          </Section>
          <Section number="02" title="Location Details">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Building"
                htmlFor="building"
                required
                error={errors.buildingId}
              >
                <Select
                  id="building"
                  value={form.buildingId}
                  onChange={(e) => {
                    setField("buildingId", e.target.value);
                    setField("floor", "");
                    setField("locationId", "");
                  }}
                  error={errors.buildingId}
                >
                  <option value="">Select building…</option>
                  {activeBuildings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </Select>
                {buildingsError && (
                  <p role="alert" className="mt-1 text-xs text-red-600">
                    Could not load buildings. {buildingsError.message}
                  </p>
                )}
                {!buildingsLoading &&
                  !buildingsError &&
                  activeBuildings.length === 0 && (
                    <p className="mt-1 text-xs text-red-600">
                      No active buildings are available. Please contact an
                      administrator.
                    </p>
                  )}
                {!buildingsLoading &&
                  !locationsLoading &&
                  !buildingsError &&
                  !locationsError &&
                  activeBuildings.length > 0 &&
                  activeLocations.length === 0 && (
                    <p className="mt-1 text-xs text-red-600">
                      No active campus locations are available for complaint
                      reports.
                    </p>
                  )}
              </FormField>
              <FormField
                label="Floor"
                htmlFor="location-floor"
                required
                error={errors.floor}
              >
                <Select
                  id="location-floor"
                  value={form.floor}
                  onChange={(e) => {
                    setField("floor", e.target.value);
                    setField("locationId", "");
                  }}
                  error={errors.floor}
                  disabled={!form.buildingId || availableFloors.length === 0}
                >
                  <option value="">Select floor…</option>
                  {availableFloors.map((floor) => (
                    <option key={floor} value={floor}>
                      {floor === "0" ? "Ground floor" : `Floor ${floor}`}
                    </option>
                  ))}
                </Select>
                {locationsError && (
                  <p role="alert" className="mt-1 text-xs text-red-600">
                    Could not load locations. {locationsError.message}
                  </p>
                )}
                {!locationsLoading &&
                  !locationsError &&
                  form.buildingId &&
                  availableFloors.length === 0 && (
                    <p className="mt-1 text-xs text-red-600">
                      No active locations are available in this building.
                    </p>
                  )}
              </FormField>
            </div>
            <FormField
              label="Specific Location"
              htmlFor="location"
              required
              error={errors.locationId}
            >
              <Select
                id="location"
                value={form.locationId}
                onChange={(e) => setField("locationId", e.target.value)}
                error={errors.locationId}
                disabled={!form.floor || filteredLocations.length === 0}
              >
                <option value="">Select location…</option>
                {filteredLocations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.block} · {loc.room || "General"}
                  </option>
                ))}
              </Select>
              {!locationsLoading &&
                !locationsError &&
                form.floor &&
                filteredLocations.length === 0 && (
                  <p className="mt-1 text-xs text-red-600">
                    No active areas are available on this floor.
                  </p>
                )}
            </FormField>
          </Section>
          <Section number="03" title="Attachment (optional)">
            <p className="text-xs text-ink-soft">
              Staff can review your photo. AI only analyzes the title and
              description.
            </p>
            {form.image ? (
              <div className="relative">
                <img
                  src={form.image}
                  alt="Complaint attachment preview"
                  className="h-64 w-full rounded-lg border border-line bg-cream object-contain sm:h-80"
                />
                <button
                  type="button"
                  onClick={removeImage}
                  aria-label="Remove attached image"
                  className="absolute right-2 top-2 cursor-pointer rounded-full bg-white p-2 text-red-700 shadow-md hover:bg-red-50"
                >
                  <X size={18} />
                </button>
              </div>
            ) : (
              <label
                onDragOver={(event) => {
                  event.preventDefault();
                  if (!loading && !imageRead.reading) setDragging(true);
                }}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget))
                    setDragging(false);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  attachImage(Array.from(event.dataTransfer.files));
                }}
                className={
                  "relative flex min-h-36 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed px-3 py-5 text-center transition-colors focus-within:ring-2 focus-within:ring-teal hover:border-teal " +
                  (dragging
                    ? "border-teal bg-teal-soft"
                    : "border-slate-300 bg-cream/40")
                }
              >
                <Upload
                  size={22}
                  className="mb-1 text-teal"
                  aria-hidden="true"
                />
                <span className="text-sm font-semibold text-teal">
                  {imageRead.reading
                    ? "Reading image…"
                    : dragging
                      ? "Drop image here"
                      : "Choose a photo or drag it here"}
                </span>
                <span className="text-xs text-ink-soft">
                  One JPEG, PNG or WebP up to 5 MB
                </span>
                <input
                  type="file"
                  accept={IMAGE_ACCEPT}
                  disabled={imageRead.reading || loading}
                  className="sr-only"
                  aria-label="Upload complaint image"
                  onChange={(e) => {
                    const files = Array.from(e.target.files);
                    e.target.value = "";
                    attachImage(files);
                  }}
                />
              </label>
            )}
          </Section>
        </fieldset>
        <aside
          aria-labelledby="analysis-title"
          className="min-w-0 lg:sticky lg:top-4 lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto"
        >
          <Card>
            <CardBody className="space-y-3 [overflow-wrap:anywhere]">
              <div className="flex items-center gap-2.5 border-b border-line pb-3">
                <span className="rounded-lg bg-teal-soft p-2 text-teal">
                  <Sparkles size={18} aria-hidden />
                </span>
                <div>
                  <h2
                    id="analysis-title"
                    className="text-sm font-semibold text-ink"
                  >
                    AI Smart Analysis
                  </h2>
                  <p className="text-xs text-ink-soft">Optional suggestions</p>
                </div>
              </div>
              <div aria-live="polite" aria-busy={Boolean(phase)}>
                {analysisError ? (
                  <p role="alert" className="text-sm text-red-700">
                    {analysisError}
                  </p>
                ) : aiAnalysis ? (
                  <AnalysisResult
                    result={aiAnalysis}
                    duplicates={duplicates}
                    duplicateError={duplicateError}
                    phase={phase}
                  />
                ) : (
                  <p className="text-sm text-ink-soft">
                    {phase
                      ? "Checking your report…"
                      : "Enter a title and description for category and priority suggestions. Choose a category and building to check for duplicates."}
                  </p>
                )}
              </div>
              <Button
                className="w-full"
                variant={aiAnalysis ? "secondary" : "primary"}
                type="button"
                onClick={handleAnalyze}
                disabled={loading || Boolean(phase)}
                loading={Boolean(phase)}
              >
                {phase ||
                  (analysisError || aiAnalysis
                    ? "Re-analyze"
                    : "Analyze with AI")}
              </Button>
            </CardBody>
          </Card>
        </aside>
        <div className="flex flex-wrap justify-end gap-3 lg:col-start-1">
          <Button
            type="button"
            disabled={loading}
            variant="secondary"
            onClick={() =>
              dirty || imageRead.reading
                ? setConfirmDiscard(true)
                : navigate("/student")
            }
          >
            Cancel
          </Button>
          <Button type="submit" disabled={imageRead.reading} loading={loading}>
            Submit Complaint
          </Button>
        </div>
      </form>
      <ConfirmDialog
        open={confirmDiscard}
        title="Discard this report?"
        message="Your unsaved details and any attached photo will be lost."
        danger
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        onClose={() => setConfirmDiscard(false)}
        onConfirm={() => navigate("/student")}
      />
    </div>
  );
}

function AnalysisResult({ result, duplicates, duplicateError, phase }) {
  const decision = result.provider === "OLLAMA_DECISION_MODEL";
  const summary = result.summaryProvider === "OLLAMA_CHAT_MODEL";
  const blocked = result.provider === "REVIEW_REQUIRED";
  const partial =
    (decision || summary) && (!decision || !summary || result.reviewRequired);
  const keywordFallback =
    (duplicates?.method || duplicates?.source) === "KEYWORD_FALLBACK";
  const display = (value) =>
    value === "REVIEW_REQUIRED" ? "Needs review" : value;
  return (
    <div className="space-y-3 text-sm text-ink">
      {blocked ? (
        <div className="space-y-1 text-amber-800">
          <p className="font-semibold">Human review required</p>
          <p>{result.fallbackReason || "Please review the report manually."}</p>
        </div>
      ) : (
        <>
          {partial && (
            <p className="text-xs font-medium text-amber-800">
              Partial AI analysis
            </p>
          )}
          <section className="rounded-lg bg-mist px-3 py-2.5">
            <h3 className="mb-1 text-xs font-semibold text-teal">AI Summary</h3>
            <p className="leading-5">
              {summary ? result.summary : "AI summary unavailable."}
            </p>
          </section>
          <section>
            <h3 className="mb-2 font-semibold">AI Recommendations</h3>
            {!decision && (
              <p className="mb-2 text-xs text-amber-800">Rule-based fallback</p>
            )}
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 text-xs">
              <dt className="text-ink-soft">Category</dt>
              <dd className="text-right font-medium">
                {display(result.suggestedCategory)}
              </dd>
              <dt className="text-ink-soft">Priority</dt>
              <dd className="text-right">
                {result.suggestedPriority === "REVIEW_REQUIRED" ? (
                  "Needs review"
                ) : (
                  <PriorityBadge priority={result.suggestedPriority} />
                )}
              </dd>
              <dt className="text-ink-soft">Department</dt>
              <dd className="text-right font-medium">
                {display(result.suggestedDepartment)}
              </dd>
            </dl>
          </section>
          <section className="border-t border-line pt-3 text-xs text-ink-soft">
            <h3 className="mb-1 text-sm font-semibold text-ink">
              Duplicate Check
            </h3>
            {duplicateError ? (
              <p role="alert" className="text-amber-800">
                Check failed. Re-analyze to try again.
              </p>
            ) : duplicates ? (
              <>
                <p>
                  {duplicates.duplicates.length
                    ? "Possible duplicates"
                    : "No matching complaints found."}
                </p>
                {duplicates.duplicates.map((match) => (
                  <p key={match.id}>
                    {match.id} &middot; {match.status}
                  </p>
                ))}
                {keywordFallback && <p className="mt-1">Keyword fallback</p>}
              </>
            ) : (
              <p>
                {phase || "Choose a category and building, then analyze again."}
              </p>
            )}
          </section>
          <details className="space-y-2 text-xs leading-5 text-ink-soft">
            <summary className="cursor-pointer font-semibold text-teal">
              Why these suggestions?
            </summary>
            {result.fallbackReason && <p>{result.fallbackReason}</p>}
            <p>
              <strong className="font-medium text-ink">Category</strong>
              <br />
              {result.categoryExplanation}
            </p>
            <p>
              <strong className="font-medium text-ink">Priority</strong>
              <br />
              {result.priorityExplanation}
            </p>
            {result.summaryFallbackReason && (
              <p>{result.summaryFallbackReason}</p>
            )}
          </details>
        </>
      )}
      <p className="border-t border-line pt-2 text-xs text-ink-soft">
        Review AI recommendations before submitting.
      </p>
    </div>
  );
}
