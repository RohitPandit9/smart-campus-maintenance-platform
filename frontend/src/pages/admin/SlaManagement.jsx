import { useState } from "react";
import { Timer, Save } from "lucide-react";
import toast from "react-hot-toast";
import adminApi from "../../services/api/adminApi";
import useAsync from "../../hooks/useAsync";
import { PRIORITY_LABELS } from "../../constants";
import { getSlaRuleValidationErrors } from "../../utils/sla";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Button from "../../components/ui/Button.jsx";
import Card, { CardHeader, CardBody } from "../../components/ui/Card.jsx";
import { PriorityBadge } from "../../components/ui/Badge.jsx";
import { TextInput, FormField } from "../../components/ui/FormField.jsx";
import { Skeleton } from "../../components/ui/Skeleton.jsx";
import {
  TableWrapper,
  THead,
  TRow,
  TCell,
} from "../../components/ui/Table.jsx";
import ConfirmDialog from "../../components/ui/ConfirmDialog.jsx";

export default function SlaManagement() {
  const {
    data: rules,
    loading,
    error,
    reload,
  } = useAsync(() => adminApi.getSlaRules(), []);
  const [edits, setEdits] = useState({});
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  function handleChange(priority, field, value) {
    setEdits((current) => ({
      ...current,
      [priority]: { ...(current[priority] || {}), [field]: value },
    }));
  }

  function getValue(priority, field, fallback) {
    return edits[priority]?.[field] ?? fallback;
  }

  const updatedRules = (rules || []).map((rule) => ({
    ...rule,
    acknowledgeHours: getValue(
      rule.priority,
      "acknowledgeHours",
      rule.acknowledgeHours,
    ),
    resolveHours: getValue(rule.priority, "resolveHours", rule.resolveHours),
  }));
  const validationErrors = getSlaRuleValidationErrors(updatedRules);
  const firstValidationError = Object.values(validationErrors)
    .flatMap((value) =>
      value && typeof value === "object" ? Object.values(value) : [value],
    )
    .find(Boolean);
  const hasChanges = Object.keys(edits).length > 0;

  function handleSave() {
    if (!hasChanges) return;
    if (firstValidationError) {
      toast.error(firstValidationError);
      return;
    }
    setConfirmOpen(true);
  }

  async function confirmSave() {
    setSaving(true);
    try {
      await adminApi.updateSlaRules(updatedRules);
      setEdits({});
      setConfirmOpen(false);
      toast.success("SLA rules updated.");
      await reload();
    } catch (saveError) {
      toast.error(saveError.message || "Could not update SLA rules.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  if (error) return <p className="text-sm text-red-600">{error.message}</p>;

  return (
    <div className="min-w-0 max-w-full space-y-6">
      <PageHeader
        title="SLA Management"
        description="Configure acknowledgement and resolution targets by priority."
        actions={
          hasChanges && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={() => setEdits({})}
                disabled={saving}
              >
                Discard Changes
              </Button>
              <Button onClick={handleSave} loading={saving}>
                <Save className="h-4 w-4" /> Save Changes
              </Button>
            </div>
          )
        }
      />

      <Card className="min-w-0 border-teal/30 bg-teal-soft/50">
        <CardBody className="flex items-start gap-3">
          <Timer
            className="mt-0.5 h-5 w-5 shrink-0 text-teal"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1 break-words text-sm text-ink">
            <p className="font-medium">Service Level Agreement (SLA)</p>
            <p className="mt-0.5 text-ink-soft">
              Targets define the maximum time allowed for acknowledgement and
              resolution. Acknowledgement must not exceed the resolution target.
              This mock model supports one target pair per priority;
              department-specific targets are not currently represented.
            </p>
          </div>
        </CardBody>
      </Card>

      <Card className="min-w-0 overflow-hidden">
        <CardHeader title="SLA Rules by Priority" />
        <TableWrapper>
          <THead
            columns={[
              { key: "priority", label: "Priority" },
              { key: "ack", label: "Acknowledge Within (hours)" },
              { key: "resolve", label: "Resolve Within (hours)" },
            ]}
          />
          <tbody>
            {(rules || []).map((rule) => (
              <TRow key={rule.priority}>
                <TCell>
                  <PriorityBadge priority={rule.priority} />
                </TCell>
                <TCell>
                  <FormField
                    label=""
                    htmlFor={`sla-ack-${rule.priority}`}
                    error={validationErrors[rule.priority]?.acknowledgeHours}
                  >
                    <TextInput
                      id={`sla-ack-${rule.priority}`}
                      type="number"
                      min="1"
                      max="720"
                      step="1"
                      required
                      className="w-28 tabular"
                      value={getValue(
                        rule.priority,
                        "acknowledgeHours",
                        rule.acknowledgeHours,
                      )}
                      onChange={(event) =>
                        handleChange(
                          rule.priority,
                          "acknowledgeHours",
                          event.target.value,
                        )
                      }
                      aria-label={`Acknowledge hours for ${PRIORITY_LABELS[rule.priority]}`}
                      aria-invalid={Boolean(
                        validationErrors[rule.priority]?.acknowledgeHours,
                      )}
                    />
                  </FormField>
                </TCell>
                <TCell>
                  <FormField
                    label=""
                    htmlFor={`sla-resolve-${rule.priority}`}
                    error={validationErrors[rule.priority]?.resolveHours}
                  >
                    <TextInput
                      id={`sla-resolve-${rule.priority}`}
                      type="number"
                      min="1"
                      max="2000"
                      step="1"
                      required
                      className="w-28 tabular"
                      value={getValue(
                        rule.priority,
                        "resolveHours",
                        rule.resolveHours,
                      )}
                      onChange={(event) =>
                        handleChange(
                          rule.priority,
                          "resolveHours",
                          event.target.value,
                        )
                      }
                      aria-label={`Resolve hours for ${PRIORITY_LABELS[rule.priority]}`}
                      aria-invalid={Boolean(
                        validationErrors[rule.priority]?.resolveHours,
                      )}
                    />
                  </FormField>
                </TCell>
              </TRow>
            ))}
          </tbody>
        </TableWrapper>
      </Card>

      <Card className="min-w-0 overflow-hidden">
        <CardHeader title="How SLA monitoring works" />
        <CardBody>
          <ul className="list-inside list-disc space-y-1 text-sm text-ink-soft">
            <li>
              Open complaints are monitored against acknowledgement and
              resolution deadlines.
            </li>
            <li>
              Resolved complaints are complete for SLA purposes; student
              verification does not make them overdue.
            </li>
            <li>
              Reopened complaints start a new SLA cycle at the latest recorded
              reopen time.
            </li>
            <li>
              Completed records missing a required timestamp are excluded from
              compliance and reported as incomplete.
            </li>
            <li>
              Deadline alerts use mock notifications and respect each
              recipient's SLA notification preference.
            </li>
          </ul>
        </CardBody>
      </Card>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => !saving && setConfirmOpen(false)}
        onConfirm={confirmSave}
        title="Update SLA targets?"
        message="These targets affect deadline monitoring, dashboard metrics, and future SLA notifications. Continue?"
        confirmLabel="Update targets"
        loading={saving}
      />
    </div>
  );
}
