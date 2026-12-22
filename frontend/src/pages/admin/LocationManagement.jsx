import { useEffect, useMemo, useState } from "react";
import {
  Building2,
  ClipboardList,
  MapPin,
  Pencil,
  Plus,
  Search,
} from "lucide-react";
import toast from "react-hot-toast";
import adminApi from "../../services/api/adminApi";
import useAsync from "../../hooks/useAsync";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Button from "../../components/ui/Button.jsx";
import Card, { CardBody } from "../../components/ui/Card.jsx";
import { Badge } from "../../components/ui/Badge.jsx";
import {
  TextInput,
  TextArea,
  Select,
  FormField,
} from "../../components/ui/FormField.jsx";
import {
  TableWrapper,
  THead,
  TRow,
  TCell,
} from "../../components/ui/Table.jsx";
import { SkeletonList } from "../../components/ui/Skeleton.jsx";
import Modal from "../../components/ui/Modal.jsx";
import ConfirmDialog from "../../components/ui/ConfirmDialog.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import { formatDate } from "../../utils/date";

const EMPTY_BUILDING_FORM = { name: "", blocks: "", floors: "1", usage: "" };
const EMPTY_LOCATION_FORM = {
  buildingId: "",
  block: "",
  floor: "0",
  room: "",
  description: "",
};

function statusBadgeClass(active) {
  return active
    ? "border-green-200 bg-green-50 text-green-700"
    : "border-slate-200 bg-slate-100 text-slate-600";
}

export default function LocationManagement() {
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

  const [query, setQuery] = useState("");
  const [buildingFilter, setBuildingFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [modalType, setModalType] = useState(null);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_LOCATION_FORM);
  const [formLoading, setFormLoading] = useState(false);
  const [toggleTarget, setToggleTarget] = useState(null);
  const [toggleLoading, setToggleLoading] = useState(false);

  const loading = buildingsLoading || locationsLoading;

  useEffect(() => {
    const refresh = () => {
      reloadBuildings();
      reloadLocations();
    };
    window.addEventListener("storage", refresh);
    window.addEventListener("campuscare:mock-store", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("campuscare:mock-store", refresh);
    };
  }, [reloadBuildings, reloadLocations]);

  const buildingsById = useMemo(
    () => new Map((buildings || []).map((building) => [building.id, building])),
    [buildings],
  );
  const filteredLocations = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return (locations || []).filter((location) => {
      const building = buildingsById.get(location.buildingId);
      const effectivelyActive = Boolean(location.active && building?.active);
      if (buildingFilter !== "ALL" && location.buildingId !== buildingFilter)
        return false;
      if (statusFilter === "ACTIVE" && !effectivelyActive) return false;
      if (statusFilter === "INACTIVE" && effectivelyActive) return false;
      if (
        normalized &&
        ![
          location.label,
          location.block,
          location.floor,
          location.room,
          location.description,
          building?.name,
        ]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(normalized))
      ) {
        return false;
      }
      return true;
    });
  }, [buildingsById, buildingFilter, locations, query, statusFilter]);

  async function reloadData() {
    await Promise.all([reloadBuildings(), reloadLocations()]);
  }

  function openAddBuilding() {
    setEditing(null);
    setForm(EMPTY_BUILDING_FORM);
    setModalType("building");
  }

  function openEditBuilding(building) {
    setEditing(building);
    setForm({
      name: building.name,
      blocks: (building.blocks || []).join(", "),
      floors: String(building.floors || 1),
      usage: building.usage || "",
    });
    setModalType("building");
  }

  function openAddLocation() {
    setEditing(null);
    setForm({
      ...EMPTY_LOCATION_FORM,
      buildingId:
        (buildings || []).find((building) => building.active)?.id || "",
    });
    setModalType("location");
  }

  function openEditLocation(location) {
    setEditing(location);
    setForm({
      buildingId: location.buildingId,
      block: location.block || "",
      floor: String(location.floor || "0"),
      room: location.room || "",
      description: location.description || "",
    });
    setModalType("location");
  }

  async function handleSave(event) {
    event.preventDefault();
    if (modalType === "building") {
      const blocks = String(form.blocks || "")
        .split(",")
        .map((block) => block.trim())
        .filter(Boolean);
      if (!form.name.trim()) {
        toast.error("Building name is required.");
        return;
      }
      if (!blocks.length) {
        toast.error("Add at least one block.");
        return;
      }
      if (!Number.isInteger(Number(form.floors)) || Number(form.floors) < 1) {
        toast.error("Enter a valid floor count of at least 1.");
        return;
      }
    } else {
      if (!form.buildingId || !form.block.trim()) {
        toast.error("Building and block are required.");
        return;
      }
    }

    setFormLoading(true);
    try {
      if (modalType === "building") {
        const payload = {
          ...form,
          blocks: String(form.blocks)
            .split(",")
            .map((block) => block.trim())
            .filter(Boolean),
          floors: Number(form.floors),
        };
        if (editing) {
          await adminApi.updateBuilding(editing.id, payload);
          toast.success("Building updated.");
        } else {
          await adminApi.createBuilding(payload);
          toast.success("Building created.");
        }
      } else {
        if (editing) {
          await adminApi.updateLocation(editing.id, form);
          toast.success("Location updated.");
        } else {
          await adminApi.createLocation(form);
          toast.success("Location created.");
        }
      }
      setModalType(null);
      await reloadData();
    } catch (saveError) {
      toast.error(saveError.message || "Could not save this record.");
    } finally {
      setFormLoading(false);
    }
  }

  async function handleToggle() {
    if (!toggleTarget) return;
    setToggleLoading(true);
    try {
      const { type, record } = toggleTarget;
      const updated =
        type === "building"
          ? await adminApi.toggleBuildingActive(record.id)
          : await adminApi.toggleLocationActive(record.id);
      toast.success(
        `${type === "building" ? "Building" : "Location"} ${
          updated.active ? "activated" : "deactivated"
        }.`,
      );
      setToggleTarget(null);
      await reloadData();
    } catch (toggleError) {
      toast.error(toggleError.message || "Could not update status.");
    } finally {
      setToggleLoading(false);
    }
  }

  if (loading) return <SkeletonList rows={6} />;
  if (buildingsError || locationsError) {
    const error = buildingsError || locationsError;
    return (
      <div role="alert" className="text-sm text-red-600">
        Could not load campus locations. {error.message}
      </div>
    );
  }

  const buildingForm = modalType === "building";
  const currentBuilding =
    editing && !buildingForm ? buildingsById.get(editing.buildingId) : null;
  const formBuildings = (buildings || []).filter(
    (building) => building.active || building.id === currentBuilding?.id,
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Location Management"
        description="Manage campus buildings, blocks, floors and rooms."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={openAddBuilding}>
              <Plus className="h-4 w-4" /> Add Building
            </Button>
            <Button
              onClick={openAddLocation}
              disabled={!buildings?.some((building) => building.active)}
            >
              <Plus className="h-4 w-4" /> Add Location
            </Button>
          </div>
        }
      />

      <section aria-labelledby="buildings-heading" className="space-y-3">
        <h2 id="buildings-heading" className="text-sm font-semibold text-ink">
          Buildings
        </h2>
        {(buildings || []).length === 0 ? (
          <EmptyState
            icon={Building2}
            title="No buildings yet"
            message="Add a building before creating campus locations."
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(buildings || []).map((building) => (
              <Card key={building.id}>
                <CardBody>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-ink">
                          {building.name}
                        </h3>
                        <Badge className={statusBadgeClass(building.active)}>
                          {building.active ? "ACTIVE" : "INACTIVE"}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-ink-soft">
                        {(building.blocks || []).join(", ")} · {building.floors}{" "}
                        floors
                      </p>
                      <p className="mt-1 text-xs text-ink-soft">
                        {building.usage || "No description provided."}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEditBuilding(building)}
                      aria-label={`Edit ${building.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line/60 pt-3 text-xs text-ink-soft">
                    <p className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      {building.activeLocationCount} active{" "}
                      {building.activeLocationCount === 1
                        ? "location"
                        : "locations"}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <ClipboardList
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                      {building.complaintCount} complaint
                      {building.complaintCount === 1 ? "" : "s"}
                    </p>
                    <p>Created: {formatDate(building.createdAt)}</p>
                    <p>Updated: {formatDate(building.updatedAt)}</p>
                  </div>
                  <div className="mt-4 flex justify-end">
                    <Button
                      variant={building.active ? "danger" : "secondary"}
                      size="sm"
                      onClick={() =>
                        setToggleTarget({ type: "building", record: building })
                      }
                    >
                      {building.active ? "Deactivate" : "Activate"}
                    </Button>
                  </div>
                </CardBody>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="locations-heading" className="space-y-3">
        <h2 id="locations-heading" className="text-sm font-semibold text-ink">
          Locations
        </h2>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem_10rem]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft/50" />
            <TextInput
              placeholder="Search locations…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="pl-9"
              aria-label="Search locations"
            />
          </div>
          <Select
            value={buildingFilter}
            onChange={(event) => setBuildingFilter(event.target.value)}
            aria-label="Filter by building"
          >
            <option value="ALL">All buildings</option>
            {(buildings || []).map((building) => (
              <option key={building.id} value={building.id}>
                {building.name}
              </option>
            ))}
          </Select>
          <Select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter by location status"
          >
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </Select>
        </div>

        {filteredLocations.length === 0 ? (
          <EmptyState
            icon={MapPin}
            title={
              (locations || []).length
                ? "No locations match"
                : "No locations yet"
            }
            message={
              (locations || []).length
                ? "Try changing your search or filters."
                : "Add a location to make it available for complaint reports."
            }
          />
        ) : (
          <>
            <div className="space-y-3 md:hidden">
              {filteredLocations.map((location) => {
                const building = buildingsById.get(location.buildingId);
                const active = Boolean(location.active && building?.active);
                return (
                  <Card key={location.id}>
                    <CardBody>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-ink">
                              {location.label}
                            </h3>
                            <Badge className={statusBadgeClass(active)}>
                              {active ? "ACTIVE" : "INACTIVE"}
                            </Badge>
                          </div>
                          <p className="mt-1 text-xs text-ink-soft">
                            {building?.name || location.buildingId}
                          </p>
                          {location.description && (
                            <p className="mt-1 text-xs text-ink-soft">
                              {location.description}
                            </p>
                          )}
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditLocation(location)}
                          aria-label={`Edit ${location.label}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-line/60 pt-3 text-xs text-ink-soft">
                        <span>
                          {location.complaintCount} complaint
                          {location.complaintCount === 1 ? "" : "s"} · Created{" "}
                          {formatDate(location.createdAt)}
                        </span>
                        <Button
                          variant={location.active ? "danger" : "secondary"}
                          size="sm"
                          disabled={!location.active && !building?.active}
                          onClick={() =>
                            setToggleTarget({
                              type: "location",
                              record: location,
                            })
                          }
                        >
                          {location.active ? "Deactivate" : "Activate"}
                        </Button>
                      </div>
                    </CardBody>
                  </Card>
                );
              })}
            </div>
            <Card className="hidden md:block">
              <TableWrapper>
                <THead
                  columns={[
                    { key: "location", label: "Location" },
                    { key: "building", label: "Building" },
                    { key: "block", label: "Block" },
                    { key: "floor", label: "Floor" },
                    { key: "room", label: "Room / Area" },
                    { key: "status", label: "Status" },
                    { key: "complaints", label: "Complaints" },
                    { key: "created", label: "Created" },
                    { key: "actions", label: "", align: "right" },
                  ]}
                />
                <tbody>
                  {filteredLocations.map((location) => {
                    const building = buildingsById.get(location.buildingId);
                    const active = Boolean(location.active && building?.active);
                    return (
                      <TRow key={location.id}>
                        <TCell className="max-w-48 text-sm font-medium text-ink">
                          <span className="block truncate">
                            {location.label}
                          </span>
                          {location.description && (
                            <span className="mt-1 block truncate text-xs font-normal text-ink-soft">
                              {location.description}
                            </span>
                          )}
                        </TCell>
                        <TCell className="text-xs">
                          {building?.name || location.buildingId}
                        </TCell>
                        <TCell className="text-xs">{location.block}</TCell>
                        <TCell className="text-xs">
                          {location.floor === "0" ? "Ground" : location.floor}
                        </TCell>
                        <TCell className="text-xs">
                          {location.room || "General"}
                        </TCell>
                        <TCell>
                          <Badge className={statusBadgeClass(active)}>
                            {active ? "ACTIVE" : "INACTIVE"}
                          </Badge>
                        </TCell>
                        <TCell className="tabular text-xs">
                          {location.complaintCount}
                        </TCell>
                        <TCell className="whitespace-nowrap text-xs">
                          {formatDate(location.createdAt)}
                        </TCell>
                        <TCell align="right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditLocation(location)}
                              aria-label={`Edit ${location.label}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant={location.active ? "danger" : "secondary"}
                              size="sm"
                              disabled={!location.active && !building?.active}
                              onClick={() =>
                                setToggleTarget({
                                  type: "location",
                                  record: location,
                                })
                              }
                            >
                              {location.active ? "Deactivate" : "Activate"}
                            </Button>
                          </div>
                        </TCell>
                      </TRow>
                    );
                  })}
                </tbody>
              </TableWrapper>
            </Card>
          </>
        )}
      </section>

      <Modal
        open={Boolean(modalType)}
        onClose={() => !formLoading && setModalType(null)}
        title={
          buildingForm
            ? `${editing ? "Edit" : "Add"} Building`
            : `${editing ? "Edit" : "Add"} Location`
        }
        size="sm"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {buildingForm ? (
            <>
              <FormField label="Building Name" htmlFor="building-name" required>
                <TextInput
                  id="building-name"
                  value={form.name}
                  onChange={(event) =>
                    setForm({ ...form, name: event.target.value })
                  }
                  maxLength={100}
                  required
                />
              </FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField
                  label="Blocks (comma-separated)"
                  htmlFor="building-blocks"
                  required
                >
                  <TextInput
                    id="building-blocks"
                    value={form.blocks}
                    onChange={(event) =>
                      setForm({ ...form, blocks: event.target.value })
                    }
                    placeholder="A, B"
                    required
                  />
                </FormField>
                <FormField label="Floors" htmlFor="building-floors" required>
                  <TextInput
                    id="building-floors"
                    type="number"
                    min="1"
                    step="1"
                    value={form.floors}
                    onChange={(event) =>
                      setForm({ ...form, floors: event.target.value })
                    }
                    required
                  />
                </FormField>
              </div>
              <FormField label="Description / Use" htmlFor="building-usage">
                <TextArea
                  id="building-usage"
                  rows={3}
                  value={form.usage}
                  onChange={(event) =>
                    setForm({ ...form, usage: event.target.value })
                  }
                  maxLength={300}
                />
              </FormField>
            </>
          ) : (
            <>
              <FormField label="Building" htmlFor="location-building" required>
                <Select
                  id="location-building"
                  value={form.buildingId}
                  onChange={(event) =>
                    setForm({ ...form, buildingId: event.target.value })
                  }
                  required
                >
                  <option value="">Select building…</option>
                  {formBuildings.map((building) => (
                    <option key={building.id} value={building.id}>
                      {building.name}
                      {building.active ? "" : " (Inactive)"}
                    </option>
                  ))}
                </Select>
              </FormField>
              <div className="grid grid-cols-3 gap-3">
                <FormField label="Block" htmlFor="location-block" required>
                  <TextInput
                    id="location-block"
                    value={form.block}
                    onChange={(event) =>
                      setForm({ ...form, block: event.target.value })
                    }
                    maxLength={40}
                    required
                  />
                </FormField>
                <FormField label="Floor" htmlFor="location-floor">
                  <TextInput
                    id="location-floor"
                    value={form.floor}
                    onChange={(event) =>
                      setForm({ ...form, floor: event.target.value })
                    }
                    maxLength={20}
                    placeholder="0 = ground"
                  />
                </FormField>
                <FormField label="Room / Area" htmlFor="location-room">
                  <TextInput
                    id="location-room"
                    value={form.room}
                    onChange={(event) =>
                      setForm({ ...form, room: event.target.value })
                    }
                    maxLength={100}
                  />
                </FormField>
              </div>
              <FormField label="Description" htmlFor="location-description">
                <TextArea
                  id="location-description"
                  rows={3}
                  value={form.description}
                  onChange={(event) =>
                    setForm({ ...form, description: event.target.value })
                  }
                  maxLength={300}
                />
              </FormField>
            </>
          )}
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setModalType(null)}
              disabled={formLoading}
            >
              Cancel
            </Button>
            <Button type="submit" loading={formLoading}>
              {editing ? "Save Changes" : "Create"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onClose={() => !toggleLoading && setToggleTarget(null)}
        onConfirm={handleToggle}
        loading={toggleLoading}
        danger={toggleTarget?.record.active}
        title={
          toggleTarget?.record.active
            ? `Deactivate ${toggleTarget.type}`
            : `Activate ${toggleTarget?.type || "record"}`
        }
        confirmLabel={toggleTarget?.record.active ? "Deactivate" : "Activate"}
        message={
          toggleTarget?.type === "building"
            ? toggleTarget.record.active
              ? `This building currently has ${toggleTarget.record.activeLocationCount} active locations and ${toggleTarget.record.complaintCount} linked complaints. New complaints will no longer be able to use its locations. Existing complaint records remain unchanged.`
              : "This building and its locations will become available for new complaints again. Existing complaint records remain unchanged."
            : toggleTarget?.record.active
              ? `This location is referenced by ${toggleTarget.record.complaintCount} complaints. It will be unavailable for new reports, but historical complaint location details will be preserved.`
              : "This location will be available for new complaint reports again."
        }
      />
    </div>
  );
}
