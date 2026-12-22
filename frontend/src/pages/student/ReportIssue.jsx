import useImageRead, { IMAGE_ACCEPT } from "../../hooks/useImageRead";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Sparkles, Upload, X, MapPin } from "lucide-react";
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

const DESCRIPTION_MAX = 1200;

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
  const [loading, setLoading] = useState(false);
  const [imagePreview, setImagePreview] = useState(null);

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
  function handleImageChange(event) {
    imageRead.read(
      event,
      (data) => {
        setImagePreview(data);
        setField("image", data);
      },
      (message) => toast.error(message),
    );
  }

  function removeImage() {
    setImagePreview(null);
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
    if (imageRead.reading) return;
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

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
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Report New Issue"
        description="Describe the campus maintenance problem and our AI will help triage it."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Form */}
        <div className="lg:col-span-2">
          <Card>
            <CardBody>
              <form onSubmit={handleSubmit} noValidate className="space-y-5">
                <FormField
                  label="Complaint Title"
                  htmlFor="title"
                  required
                  error={errors.title}
                >
                  <TextInput
                    id="title"
                    value={form.title}
                    onChange={(e) => setField("title", e.target.value)}
                    placeholder="e.g. Broken ceiling fan in Room 204"
                    error={errors.title}
                    maxLength={180}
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

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                          No active categories with active department mappings
                          are available.
                        </p>
                      )}
                  </FormField>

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
                </div>

                <FormField
                  label="Priority"
                  htmlFor="priority"
                  helper="Choose the priority for your report. AI priority suggestions do not change this selection."
                >
                  <Select
                    id="priority"
                    value={form.priority}
                    onChange={(e) => setField("priority", e.target.value)}
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="CRITICAL">Critical</option>
                  </Select>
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

                {/* Image upload */}
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink">
                    Attach Photo{" "}
                    <span className="text-xs text-ink-soft/60">(optional)</span>
                  </label>
                  <p className="mb-2 text-xs text-ink-soft">
                    Photos are attached for staff review. AI analyzes only the
                    title and description.
                  </p>
                  {imagePreview ? (
                    <div className="relative inline-block">
                      <img
                        src={imagePreview}
                        alt="Complaint attachment preview"
                        className="h-40 rounded-lg border border-line object-cover"
                      />
                      <button
                        type="button"
                        onClick={removeImage}
                        className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-red-500 text-white shadow-sm hover:bg-red-600 cursor-pointer"
                        aria-label="Remove attached image"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <label className="focus-within:ring-2 focus-within:ring-teal flex h-32 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 text-ink-soft/60 transition-colors hover:border-teal/50 hover:text-teal">
                      <Upload className="mb-2 h-6 w-6" aria-hidden="true" />
                      <span className="text-sm">Click to upload an image</span>
                      <span className="text-xs">
                        JPEG, PNG or WebP up to 5 MB
                      </span>
                      <input
                        type="file"
                        accept={IMAGE_ACCEPT}
                        disabled={imageRead.reading || loading}
                        className="sr-only"
                        onChange={handleImageChange}
                        aria-label="Upload complaint image"
                      />
                    </label>
                  )}
                </div>

                <div className="flex items-center gap-3 border-t border-line/60 pt-5">
                  {imageRead.reading && (
                    <span role="status">Reading image...</span>
                  )}
                  <Button
                    type="submit"
                    disabled={imageRead.reading}
                    loading={loading}
                  >
                    Submit Complaint
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => navigate("/student")}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </CardBody>
          </Card>
        </div>

        <aside aria-labelledby="analysis-title" className="min-w-0">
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
                  <p className="text-xs text-ink-soft">
                    Intelligent complaint analysis
                  </p>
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
                      : "Get optional suggestions before submitting. Images are not analyzed."}
                  </p>
                )}
              </div>
              <Button
                className="w-full"
                variant={aiAnalysis ? "secondary" : "primary"}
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
      </div>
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
