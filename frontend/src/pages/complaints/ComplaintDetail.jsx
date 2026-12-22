import StoredImage from "../../components/ui/StoredImage";
import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Clock,
  MapPin,
  Tag,
  User,
  Building2,
  Sparkles,
  MessageSquare,
  Send,
  RotateCcw,
  CheckCircle2,
  ImageIcon,
  Star,
} from "lucide-react";
import toast from "react-hot-toast";
import complaintApi from "../../services/api/complaintApi";
import useAsync from "../../hooks/useAsync";
import { useAuth } from "../../context/AuthContext.jsx";
import { ROLES } from "../../constants";
import { formatDate, formatDateTime, timeAgo } from "../../utils/date";
import Button from "../../components/ui/Button.jsx";
import Card, { CardHeader, CardBody } from "../../components/ui/Card.jsx";
import {
  StatusBadge,
  PriorityBadge,
  Badge,
} from "../../components/ui/Badge.jsx";
import { Skeleton } from "../../components/ui/Skeleton.jsx";
import { FormField, Select, TextArea } from "../../components/ui/FormField.jsx";
import Avatar from "../../components/ui/Avatar.jsx";
import ConfirmDialog from "../../components/ui/ConfirmDialog.jsx";
import Modal from "../../components/ui/Modal.jsx";

function WithdrawComplaint({ id, onSuccess, reload }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const valid = reason && (reason !== "OTHER" || details.trim().length >= 5);

  function close() {
    if (busy) return;
    setOpen(false);
    setReason("");
    setDetails("");
    setError("");
  }

  async function submit(event) {
    event.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError("");
    try {
      const updated = await complaintApi.withdrawComplaint(id, {
        reason,
        details: reason === "OTHER" ? details.trim() : undefined,
      });
      onSuccess(updated);
      toast.success("Complaint withdrawn.");
    } catch (err) {
      setError(
        err.message || "Could not withdraw the complaint. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        className="text-red-700"
        onClick={() => setOpen(true)}
      >
        Withdraw Complaint
      </Button>
      <Modal open={open} onClose={close} title="Withdraw complaint?">
        <form className="space-y-4" onSubmit={submit}>
          <p className="text-sm text-ink-soft">
            This will stop work on {id}. The complaint and reason will stay in
            your history. You cannot undo this action.
          </p>
          <FormField
            label="Withdrawal reason"
            htmlFor="withdraw-reason"
            required
          >
            <Select
              id="withdraw-reason"
              required
              disabled={busy}
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
                setError("");
              }}
            >
              <option value="">Select a reason</option>
              <option value="MISTAKE">Submitted by mistake</option>
              <option value="RESOLVED">Issue already resolved</option>
              <option value="DUPLICATE">Duplicate complaint</option>
              <option value="OTHER">Other</option>
            </Select>
          </FormField>
          {reason === "OTHER" && (
            <FormField
              label="Explain your reason"
              htmlFor="withdraw-details"
              required
              helper="5–490 characters"
            >
              <TextArea
                id="withdraw-details"
                required
                maxLength={490}
                rows={3}
                value={details}
                disabled={busy}
                onChange={(event) => setDetails(event.target.value)}
              />
            </FormField>
          )}
          {error && (
            <div role="alert" className="text-sm text-red-700">
              {error}{" "}
              <button type="button" className="underline" onClick={reload}>
                Refresh complaint
              </button>
            </div>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" disabled={busy} onClick={close}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              disabled={!valid || busy}
              loading={busy}
            >
              Confirm withdrawal
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

export default function ComplaintDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    data: complaint,
    loading,
    error,
    reload,
    setData,
  } = useAsync(() => complaintApi.getComplaintById(id), [id]);

  const [comment, setComment] = useState("");
  const [commentLoading, setCommentLoading] = useState(false);
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenLoading, setReopenLoading] = useState(false);
  const [reopenReason, setReopenReason] = useState("");
  const [reopenError, setReopenError] = useState("");
  const [feedbackRating, setFeedbackRating] = useState(0);
  const [feedbackComment, setFeedbackComment] = useState("");
  const [feedbackLoading, setFeedbackLoading] = useState(false);

  const isStudent = user?.role === ROLES.STUDENT;
  const isReporter = isStudent && complaint?.reportedBy === user?.id;
  const canVerify =
    isReporter &&
    complaint?.status === "RESOLVED" &&
    Boolean(complaint?.resolution);
  const canReopen =
    isReporter &&
    ["RESOLVED", "VERIFIED"].includes(complaint?.status) &&
    Boolean(complaint?.resolution);
  const submittedFeedback =
    complaint?.resolution?.feedback ||
    (complaint?.status === "VERIFIED" ? complaint?.feedback : null);

  async function handleAddComment() {
    if (!comment.trim()) return;
    setCommentLoading(true);
    try {
      await complaintApi.addComment(id, comment);
      toast.success("Comment added.");
      setComment("");
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCommentLoading(false);
    }
  }

  async function handleVerify() {
    setVerifyLoading(true);
    try {
      await complaintApi.verifyResolution(id);
      toast.success("Resolution confirmed. You can now rate your experience.");
      setVerifyOpen(false);
      reload();
    } catch (err) {
      toast.error(err.message || "Could not confirm this resolution.");
    } finally {
      setVerifyLoading(false);
    }
  }

  async function handleReopen() {
    const reason = reopenReason.trim();
    if (reason.length < 10) {
      setReopenError(
        "Please explain why the issue persists (at least 10 characters).",
      );
      return;
    }
    setReopenLoading(true);
    try {
      await complaintApi.reopenComplaint(id, reason);
      toast.success("Complaint reopened.");
      setReopenOpen(false);
      setReopenReason("");
      setReopenError("");
      reload();
    } catch (err) {
      toast.error(err.message || "Could not reopen this complaint.");
    } finally {
      setReopenLoading(false);
    }
  }

  async function handleSubmitFeedback() {
    if (!feedbackRating) {
      toast.error("Please select a rating from 1 to 5 stars.");
      return;
    }
    setFeedbackLoading(true);
    try {
      await complaintApi.addFeedback(id, feedbackRating, feedbackComment);
      toast.success("Thank you for your feedback.");
      reload();
    } catch (err) {
      toast.error(err.message || "Could not submit feedback.");
    } finally {
      setFeedbackLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 rounded-xl" />
        <Skeleton className="h-48 rounded-xl" />
      </div>
    );
  }

  if (error || !complaint) {
    return (
      <Card>
        <CardBody className="py-12 text-center">
          <p className="text-sm text-red-600">
            {error?.message || "Complaint not found."}
          </p>
          <Button
            variant="secondary"
            className="mt-4"
            onClick={() => navigate(-1)}
          >
            Go Back
          </Button>
        </CardBody>
      </Card>
    );
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>
        <div className="flex-1" />
        {isReporter && ["SUBMITTED", "ASSIGNED"].includes(complaint.status) && (
          <WithdrawComplaint
            key={complaint.id}
            id={complaint.id}
            onSuccess={setData}
            reload={reload}
          />
        )}
        {canVerify && (
          <Button size="sm" onClick={() => setVerifyOpen(true)}>
            <CheckCircle2 className="h-4 w-4" /> Confirm Resolution
          </Button>
        )}
        {canReopen && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setReopenOpen(true)}
          >
            <RotateCcw className="h-4 w-4" /> Reopen Complaint
          </Button>
        )}
      </div>

      {/* Main info card */}
      {complaint.status === "WITHDRAWN" && (
        <div
          className="rounded-xl border border-line bg-white px-5 py-4 text-sm text-ink"
          role="status"
        >
          <p className="font-semibold">Withdrawn by the reporting student</p>
          <p className="mt-1 break-words text-ink-soft">
            {
              complaint.statusHistory.find(
                (entry) => entry.status === "WITHDRAWN",
              )?.note
            }
          </p>
        </div>
      )}
      <Card className="min-w-0 overflow-hidden">
        <CardBody className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-teal">{complaint.id}</p>
              <h1 className="mt-1 break-words font-serif text-lg font-semibold text-ink">
                {complaint.title}
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={complaint.status} />
              <PriorityBadge priority={complaint.priority} />
            </div>
          </div>

          <p className="break-words text-sm leading-relaxed text-ink-soft">
            {complaint.description}
          </p>

          {/* Meta grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <MetaItem icon={Tag} label="Category" value={complaint.category} />
            <MetaItem
              icon={Building2}
              label="Department"
              value={complaint.departmentName}
            />
            <MetaItem
              icon={MapPin}
              label="Location"
              value={complaint.location}
            />
            <MetaItem
              icon={Clock}
              label="Submitted"
              value={formatDateTime(complaint.createdAt)}
            />
            <MetaItem
              icon={Clock}
              label="Last Updated"
              value={timeAgo(complaint.updatedAt)}
            />
            <MetaItem
              icon={Building2}
              label="Building"
              value={complaint.buildingName || complaint.buildingId || "—"}
            />
            <MetaItem
              icon={User}
              label="Reported By"
              value={complaint.reportedByName || complaint.reportedBy}
            />
          </div>

          {/* Attached image */}
          {complaint.image && (
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-soft/60">
                Attached Image
              </p>
              <StoredImage
                src={complaint.image}
                alt="Complaint attachment"
                className="max-h-64 w-full rounded-lg border border-line object-cover sm:w-auto"
              />
            </div>
          )}
        </CardBody>
      </Card>

      {/* Assignment history */}
      <Card>
        <CardHeader title="Assignment History" />
        <CardBody>
          {complaint.assignmentHistory?.length ? (
            <ol className="space-y-4">
              {complaint.assignmentHistory.map((entry, index) => (
                <li
                  key={`${entry.assignedAt}-${index}`}
                  className="rounded-lg bg-cream p-3"
                >
                  <p className="text-sm font-medium text-ink">
                    {entry.previousStaff?.name || "Unassigned"}{" "}
                    <span className="text-ink-soft">→</span>{" "}
                    {entry.newStaff?.name || "Unknown staff member"}
                  </p>
                  <p className="mt-1 text-xs text-ink-soft">
                    Assigned by{" "}
                    {entry.assignedBy?.name ||
                      entry.assignedBy?.id ||
                      "Unknown"}{" "}
                    ·{" "}
                    {entry.assignedAt
                      ? formatDateTime(entry.assignedAt)
                      : "Date unavailable"}
                  </p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-ink-soft/60">
              No assignment changes recorded.
            </p>
          )}
        </CardBody>
      </Card>

      {/* AI Analysis */}
      {complaint.aiAnalysis && (
        <Card>
          <CardHeader
            title="AI Smart Analysis"
            subtitle="Advisory suggestions from the complaint preview."
            action={
              <Badge className="bg-teal-soft text-teal border-teal/20">
                <Sparkles className="h-3 w-3" /> Suggestion
              </Badge>
            }
          />
          <CardBody>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <p className="text-xs text-ink-soft/60">Suggested Category</p>
                <p className="text-sm font-medium text-ink">
                  {complaint.aiAnalysis.suggestedCategory}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-soft/60">Suggested Priority</p>
                <p className="text-sm font-medium text-ink">
                  {complaint.aiAnalysis.suggestedPriority}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-soft/60">Suggested Department</p>
                <p className="text-sm font-medium text-ink">
                  {complaint.aiAnalysis.suggestedDepartment}
                </p>
              </div>
              {complaint.aiAnalysis.reviewRequired === false &&
                Number.isFinite(complaint.aiAnalysis.confidence) &&
                complaint.aiAnalysis.confidence >= 0.6 &&
                complaint.aiAnalysis.confidence <= 1 && (
                  <div>
                    <p className="text-xs text-ink-soft/60">Confidence</p>
                    <p className="text-sm font-medium text-ink">
                      {Math.round(complaint.aiAnalysis.confidence * 100)}%
                    </p>
                  </div>
                )}
            </div>
            {(complaint.aiAnalysis.reviewRequired ||
              complaint.aiAnalysis.fallbackReason) && (
              <p
                role="status"
                className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
              >
                Human review is recommended.{" "}
                {complaint.aiAnalysis.fallbackReason}
              </p>
            )}
            {complaint.aiAnalysis.categoryExplanation && (
              <p className="mt-3 rounded-lg bg-cream p-3 text-sm text-ink-soft">
                Category: {complaint.aiAnalysis.categoryExplanation}
              </p>
            )}
            {complaint.aiAnalysis.priorityExplanation && (
              <p className="mt-2 rounded-lg bg-cream p-3 text-sm text-ink-soft">
                Priority: {complaint.aiAnalysis.priorityExplanation}
              </p>
            )}
            {complaint.aiAnalysis.summary && (
              <p className="mt-3 rounded-lg bg-cream p-3 text-sm text-ink-soft">
                {complaint.aiAnalysis.summary}
              </p>
            )}
          </CardBody>
        </Card>
      )}

      {/* Resolution */}
      {complaint.resolution && (
        <Card>
          <CardHeader
            title="Resolution Summary"
            action={
              <Badge
                className={
                  complaint.resolution.verificationStatus === "VERIFIED"
                    ? "border-green-200 bg-green-50 text-green-700"
                    : "border-amber-200 bg-amber-50 text-amber-700"
                }
              >
                {complaint.resolution.verificationStatus === "VERIFIED"
                  ? "Verified"
                  : "Awaiting student verification"}
              </Badge>
            }
          />
          <CardBody className="space-y-3">
            <div className="flex items-start gap-3">
              <CheckCircle2
                className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm text-ink-soft">
                  {complaint.resolution.note}
                </p>
                <p className="mt-1 text-xs text-ink-soft/60">
                  Resolved {formatDateTime(complaint.resolution.at)}
                </p>
                {complaint.resolution.verifiedAt && (
                  <p className="mt-1 text-xs text-ink-soft/60">
                    Verified {formatDateTime(complaint.resolution.verifiedAt)}
                  </p>
                )}
              </div>
            </div>
            {(complaint.resolution.evidenceImages?.length
              ? complaint.resolution.evidenceImages
              : complaint.resolution.image
                ? [complaint.resolution.image]
                : []
            ).length > 0 && (
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-ink-soft/60">
                  <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />{" "}
                  Evidence images
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {(complaint.resolution.evidenceImages?.length
                    ? complaint.resolution.evidenceImages
                    : [complaint.resolution.image]
                  ).map((image, index) => (
                    <StoredImage
                      key={`${complaint.resolution.id || complaint.resolution.at}-${index}`}
                      src={image}
                      alt={`Resolution evidence ${index + 1}`}
                      className="max-h-64 w-full rounded-lg border border-line object-cover"
                    />
                  ))}
                </div>
              </div>
            )}

            {isReporter &&
              (submittedFeedback || complaint.status === "VERIFIED") && (
                <div className="border-t border-line/60 pt-4">
                  {submittedFeedback ? (
                    <FeedbackSummary feedback={submittedFeedback} />
                  ) : (
                    <div className="space-y-3">
                      <h2 className="text-sm font-semibold text-ink">
                        Rate this resolution
                      </h2>
                      <div
                        className="flex gap-1"
                        aria-label="Choose a rating from 1 to 5 stars"
                      >
                        {[1, 2, 3, 4, 5].map((rating) => (
                          <Button
                            key={rating}
                            variant="ghost"
                            size="sm"
                            aria-label={`${rating} star${rating === 1 ? "" : "s"}`}
                            aria-pressed={feedbackRating === rating}
                            onClick={() => setFeedbackRating(rating)}
                          >
                            <Star
                              className={
                                rating <= feedbackRating
                                  ? "h-5 w-5 fill-amber-400 text-amber-500"
                                  : "h-5 w-5 text-ink-soft/50"
                              }
                            />
                          </Button>
                        ))}
                      </div>
                      <FormField
                        label="Optional feedback"
                        htmlFor="resolution-feedback"
                        helper={`${feedbackComment.length}/1000 characters`}
                      >
                        <TextArea
                          id="resolution-feedback"
                          rows={3}
                          maxLength={1000}
                          value={feedbackComment}
                          onChange={(event) =>
                            setFeedbackComment(event.target.value)
                          }
                          placeholder="Share anything else about the resolution…"
                        />
                      </FormField>
                      <Button
                        onClick={handleSubmitFeedback}
                        loading={feedbackLoading}
                        disabled={!feedbackRating}
                      >
                        Submit Feedback
                      </Button>
                    </div>
                  )}
                </div>
              )}
          </CardBody>
        </Card>
      )}

      {(complaint.resolutionHistory?.some(
        (resolution) => resolution.feedback,
      ) ||
        complaint.feedbackHistory?.some((entry) => entry.feedback)) && (
        <Card>
          <CardHeader title="Previous Resolution Feedback" />
          <CardBody className="space-y-4">
            {(complaint.resolutionHistory || [])
              .filter((resolution) => resolution.feedback)
              .map((resolution, index) => (
                <div
                  key={resolution.id || `${resolution.at}-${index}`}
                  className="border-b border-line/60 pb-3 last:border-0 last:pb-0"
                >
                  <p className="mb-1 text-xs text-ink-soft/60">
                    Resolution from {formatDateTime(resolution.at)}
                  </p>
                  <FeedbackSummary feedback={resolution.feedback} />
                </div>
              ))}
            {(complaint.feedbackHistory || [])
              .filter((entry) => entry.feedback)
              .map((entry, index) => (
                <div
                  key={`legacy-feedback-${index}`}
                  className="border-b border-line/60 pb-3 last:border-0 last:pb-0"
                >
                  <p className="mb-1 text-xs text-ink-soft/60">
                    {entry.resolutionAt
                      ? `Resolution from ${formatDateTime(entry.resolutionAt)}`
                      : "Previously submitted feedback"}
                  </p>
                  <FeedbackSummary feedback={entry.feedback} />
                </div>
              ))}
          </CardBody>
        </Card>
      )}

      {/* Status Timeline */}
      <Card>
        <CardHeader title="Status Timeline" />
        <CardBody>
          <ol className="relative space-y-4 border-l border-line pl-6">
            {complaint.statusHistory.map((entry, i) => (
              <li key={i} className="relative">
                <span className="absolute -left-[31px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-teal" />
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={entry.status} />
                  <span className="text-xs text-ink-soft/60">
                    {formatDateTime(entry.at)}
                  </span>
                </div>
                {entry.note && (
                  <p className="mt-1 text-sm text-ink-soft">{entry.note}</p>
                )}
              </li>
            ))}
          </ol>
        </CardBody>
      </Card>

      {/* Comments */}
      <Card>
        <CardHeader
          title={`Comments (${complaint.comments.length})`}
          action={
            <MessageSquare className="h-4 w-4 text-line" aria-hidden="true" />
          }
        />
        <CardBody className="space-y-4">
          {complaint.comments.length === 0 ? (
            <p className="text-sm text-ink-soft/60">No comments yet.</p>
          ) : (
            complaint.comments.map((c) => (
              <div key={c.id} className="flex items-start gap-3">
                <Avatar name={c.userName || c.userId} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-ink">
                    {c.userName || c.userId}
                  </p>
                  <p className="text-sm text-ink-soft">{c.text}</p>
                  <p className="mt-0.5 text-xs text-ink-soft/60">
                    {timeAgo(c.at)}
                  </p>
                </div>
              </div>
            ))
          )}

          {/* Add comment */}
          <div className="flex items-end gap-2 border-t border-line/60 pt-4">
            <div className="flex-1">
              <label htmlFor="new-comment" className="sr-only">
                Add a comment
              </label>
              <TextArea
                id="new-comment"
                rows={2}
                maxLength={1200}
                placeholder="Add a comment…"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="min-h-16"
              />
            </div>
            <Button
              onClick={handleAddComment}
              loading={commentLoading}
              disabled={!comment.trim()}
              aria-label="Send comment"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </CardBody>
      </Card>

      <ConfirmDialog
        open={verifyOpen}
        onClose={() => setVerifyOpen(false)}
        onConfirm={handleVerify}
        title="Confirm Resolution"
        message="Confirm that the reported issue has been resolved. You can then leave a rating and feedback."
        confirmLabel="Confirm Resolution"
        loading={verifyLoading}
      />
      <Modal
        open={reopenOpen}
        onClose={() => {
          if (!reopenLoading) setReopenOpen(false);
        }}
        title="Reopen Complaint"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-ink-soft">
            Tell the maintenance team why the issue is still unresolved.
          </p>
          <FormField
            label="Reason for reopening"
            htmlFor="reopen-reason"
            required
            error={reopenError}
            helper={`${reopenReason.trim().length}/500 characters (minimum 10)`}
          >
            <TextArea
              id="reopen-reason"
              rows={4}
              maxLength={500}
              value={reopenReason}
              onChange={(event) => {
                setReopenReason(event.target.value);
                if (reopenError) setReopenError("");
              }}
              placeholder="Explain what remains unresolved…"
              error={reopenError}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setReopenOpen(false)}
              disabled={reopenLoading}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={handleReopen}
              loading={reopenLoading}
              disabled={reopenReason.trim().length < 10}
            >
              Reopen Complaint
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function FeedbackSummary({ feedback }) {
  return (
    <div>
      <div
        className="flex items-center gap-1"
        aria-label={`Rated ${feedback.rating} out of 5 stars`}
      >
        {[1, 2, 3, 4, 5].map((rating) => (
          <Star
            key={rating}
            className={
              rating <= feedback.rating
                ? "h-4 w-4 fill-amber-400 text-amber-500"
                : "h-4 w-4 text-ink-soft/30"
            }
          />
        ))}
        <span className="ml-1 text-xs text-ink-soft">{feedback.rating}/5</span>
      </div>
      {feedback.comment && (
        <p className="mt-1 text-sm text-ink-soft">{feedback.comment}</p>
      )}
      <p className="mt-1 text-xs text-ink-soft/60">
        Submitted {formatDateTime(feedback.at)}
      </p>
    </div>
  );
}

function MetaItem({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-2.5 rounded-lg bg-cream px-3 py-2.5">
      <Icon className="h-4 w-4 shrink-0 text-teal" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-[10px] uppercase tracking-wide text-ink-soft/60">
          {label}
        </p>
        <p className="truncate text-sm font-medium text-ink">{value}</p>
      </div>
    </div>
  );
}
