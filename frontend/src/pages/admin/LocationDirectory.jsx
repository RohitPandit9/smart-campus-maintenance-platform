import DirectoryPagination from "../../components/ui/DirectoryPagination";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Building2,
  MapPin,
  CircleCheck,
  CircleMinus,
  EllipsisVertical,
  LayoutGrid,
  List,
  Search,
  ArrowRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Pencil,
} from "lucide-react";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { Select, TextInput } from "../../components/ui/FormField";
import Modal from "../../components/ui/Modal";
import { TableWrapper, TRow, TCell } from "../../components/ui/Table";
import { formatDate } from "../../utils/date";

const collator = new Intl.Collator("en", {
  numeric: true,
  sensitivity: "base",
});
const columns = {
  label: "Location",
  building: "Building",
  block: "Block",
  floor: "Floor",
  room: "Room / Area",
  status: "Status",
  complaintCount: "Complaints",
  createdAt: "Created",
};
const floorName = (value) => (String(value) === "0" ? "Ground" : value);
const complaintUrl = (id) =>
  "/admin/complaints?buildingId=" + encodeURIComponent(id);
const defaults = { query: "", status: "", block: "", floor: "" };
function Status({ active }) {
  return (
    <Badge
      className={
        active
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border-slate-200 bg-slate-100 text-slate-600"
      }
    >
      {active ? "Active" : "Inactive"}
    </Badge>
  );
}

export default function LocationDirectory({
  buildings,
  locations,
  byId,
  showLocations,
  buildingId,
  onSwitch,
  onEdit,
  onToggle,
}) {
  const [filters, setFilters] = useState(defaults);
  const [list, setList] = useState(false);
  const [reverse, setReverse] = useState(false);
  const [sort, setSort] = useState({ key: "label", desc: false });
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [dialog, setDialog] = useState(null);
  const active = (l) => !!(l.active && byId.get(l.buildingId)?.active);
  const activeCount = locations.filter(active).length;
  function change(patch) {
    setFilters({ ...filters, ...patch });
    setPage(1);
  }
  function switchTo(next, id = "") {
    change(defaults);
    onSwitch(next, id);
  }
  const matches = (enabled, ...values) =>
    (!filters.status || filters.status === (enabled ? "Active" : "Inactive")) &&
    values.some((v) =>
      String(v ?? "")
        .toLowerCase()
        .includes(filters.query.trim().toLowerCase()),
    );
  const cards = buildings
    .filter((b) => matches(b.active, b.name, b.usage, b.blocks?.join(" ")))
    .sort((a, b) => collator.compare(a.name, b.name) * (reverse ? -1 : 1));
  const scope = locations.filter(
    (l) => !buildingId || l.buildingId === buildingId,
  );
  function options(key) {
    return [...new Set(scope.map((l) => String(l[key] ?? "")).filter(Boolean))]
      .sort(collator.compare)
      .map((v) => (
        <option key={v} value={v}>
          {key === "floor" ? floorName(v) : v}
        </option>
      ));
  }
  function value(l, key) {
    if (key === "building") return byId.get(l.buildingId)?.name ?? l.buildingId;
    if (key === "status") return active(l) ? "Active" : "Inactive";
    if (key === "createdAt") return new Date(l.createdAt).getTime();
    return l[key] ?? "";
  }
  const rows = scope
    .filter(
      (l) =>
        (!filters.block || filters.block === l.block) &&
        (!filters.floor || filters.floor === String(l.floor)) &&
        matches(
          active(l),
          l.label,
          l.description,
          l.block,
          l.floor,
          l.room,
          value(l, "building"),
        ),
    )
    .sort(
      (a, b) =>
        collator.compare(value(a, sort.key), value(b, sort.key)) *
        (sort.desc ? -1 : 1),
    );
  const pages = Math.ceil(rows.length / size);
  const current = Math.min(page, pages) || 1;

  const visible = rows.slice((current - 1) * size, current * size);
  const name = (r) => (showLocations ? r.label : r.name);
  const actions = (r) => (
    <Button
      variant="ghost"
      size="sm"
      className="px-2"
      aria-label={"Actions for " + name(r)}
      onClick={() => setDialog({ record: r })}
    >
      <EllipsisVertical size={17} />
    </Button>
  );
  const record = dialog?.record;
  const filtered = buildingId || Object.values(filters).some(Boolean);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          [Building2, "Buildings", buildings.length, "bg-teal-soft text-teal"],
          [MapPin, "Locations", locations.length, "bg-blue-50 text-blue-700"],
          [
            CircleCheck,
            "Active locations",
            activeCount,
            "bg-emerald-50 text-emerald-700",
          ],
          [
            CircleMinus,
            "Inactive locations",
            locations.length - activeCount,
            "bg-slate-100 text-slate-600",
          ],
        ].map(([Icon, label, count, color]) => (
          <Card key={label} className="flex flex-wrap items-center gap-3 p-4">
            <span className={"rounded-lg p-2 " + color}>
              <Icon size={20} />
            </span>
            <div>
              <p className="text-xs text-ink-soft">{label}</p>
              <p className="text-xl font-semibold text-ink">{count}</p>
            </div>
          </Card>
        ))}
      </div>
      <div className="flex gap-6 border-b border-line">
        {[false, true].map((loc) => (
          <button
            key={String(loc)}
            aria-pressed={loc === showLocations}
            onClick={() => loc !== showLocations && switchTo(loc)}
            className={
              "cursor-pointer border-b-2 py-3 text-sm font-semibold " +
              (loc === showLocations
                ? "border-teal text-teal"
                : "border-transparent text-ink-soft")
            }
          >
            {loc ? "Locations" : "Buildings"} (
            {loc ? locations.length : buildings.length})
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 [&>select]:w-auto [&>select]:max-w-full">
        <div className="relative min-w-0 basis-52 grow">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft"
          />
          <TextInput
            aria-label={showLocations ? "Search locations" : "Search buildings"}
            placeholder={
              showLocations ? "Search locations…" : "Search buildings…"
            }
            className="pl-9"
            value={filters.query}
            onChange={(e) => change({ query: e.target.value })}
          />
        </div>
        {showLocations && (
          <>
            <Select
              aria-label="Building"
              value={buildingId}
              onChange={(e) => {
                onSwitch(true, e.target.value);
                change({ block: "", floor: "" });
              }}
            >
              <option value="">All buildings</option>
              {buildings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
            {["block", "floor"].map((key) => (
              <Select
                key={key}
                aria-label={"Filter by " + key}
                value={filters[key]}
                onChange={(e) => change({ [key]: e.target.value })}
              >
                <option value="">All {key}s</option>
                {options(key)}
              </Select>
            ))}
          </>
        )}
        <Select
          aria-label="Status"
          value={filters.status}
          onChange={(e) => change({ status: e.target.value })}
        >
          <option value="">All statuses</option>
          <option>Active</option>
          <option>Inactive</option>
        </Select>
        {!showLocations && (
          <>
            <Select
              aria-label="Sort buildings"
              value={String(reverse)}
              onChange={(e) => setReverse(e.target.value === "true")}
            >
              <option value="false">Name A–Z</option>
              <option value="true">Name Z–A</option>
            </Select>
            <div className="flex rounded-lg border border-line bg-white p-1">
              {[LayoutGrid, List].map((Icon, i) => (
                <Button
                  key={i}
                  size="sm"
                  variant={list === Boolean(i) ? "primary" : "ghost"}
                  aria-pressed={list === Boolean(i)}
                  aria-label={i ? "List view" : "Grid view"}
                  onClick={() => setList(Boolean(i))}
                >
                  <Icon size={16} />
                </Button>
              ))}
            </div>
          </>
        )}
        {filtered && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => switchTo(showLocations)}
          >
            Clear filters
          </Button>
        )}
      </div>
      {!(showLocations ? rows : cards).length ? (
        <Card className="p-8 text-center text-sm text-ink-soft">
          {filtered
            ? "No matches. Try clearing the filters."
            : showLocations
              ? "No locations yet."
              : "No buildings yet."}
        </Card>
      ) : !showLocations ? (
        <div
          className={
            list ? "space-y-3" : "grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
          }
        >
          {cards.map((b) => (
            <Card
              key={b.id}
              className={
                "flex min-w-0 gap-4 p-4 transition hover:border-teal/40 hover:shadow-md " +
                (list ? "flex-col md:flex-row md:items-center" : "flex-col")
              }
            >
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <Building2
                  size={36}
                  className="shrink-0 rounded-lg bg-teal-soft p-2 text-teal"
                />
                <div className="min-w-0 flex-1 break-words">
                  <h3 className="mb-1 font-semibold text-ink">{b.name}</h3>
                  <Status active={b.active} />
                  <p className="mt-2 line-clamp-2 text-sm text-ink-soft">
                    {b.usage}
                  </p>
                  <p className="mt-2 text-xs text-ink-soft">
                    Blocks {b.blocks?.join(", ") || "—"} · {b.floors}{" "}
                    {b.floors === 1 ? "floor" : "floors"}
                  </p>
                </div>
                {actions(b)}
              </div>
              <div className="flex flex-wrap justify-between gap-2 text-xs text-ink-soft">
                <span>
                  {b.activeLocationCount} active{" "}
                  {b.activeLocationCount === 1 ? "location" : "locations"}
                </span>
                <Link
                  className="text-teal hover:underline"
                  to={complaintUrl(b.id)}
                >
                  {b.complaintCount}{" "}
                  {b.complaintCount === 1 ? "complaint" : "complaints"}
                </Link>
              </div>
              <div
                className={
                  "flex items-center justify-between gap-2 " +
                  (!list ? "border-t border-line pt-3" : "")
                }
              >
                <button
                  className="flex cursor-pointer items-center gap-1 text-sm font-semibold text-teal hover:underline"
                  onClick={() => switchTo(true, b.id)}
                >
                  View locations <ArrowRight size={15} />
                </button>
                <Button variant="ghost" size="sm" onClick={() => onEdit(b)}>
                  <Pencil size={14} />
                  Edit
                </Button>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <div className="divide-y divide-line md:hidden">
            {visible.map((l) => (
              <div key={l.id} className="space-y-2 p-4 text-sm text-ink-soft">
                <div className="flex justify-between">
                  <strong className="break-all text-ink">{l.label}</strong>
                  {actions(l)}
                </div>
                <Status active={active(l)} />
                <p>
                  {value(l, "building")} · Block {l.block} · Floor{" "}
                  {floorName(l.floor)} · {l.room || "General"}
                </p>
                <p>{l.description}</p>
                <button
                  className="text-teal underline"
                  onClick={() => setDialog({ record: l, details: true })}
                >
                  Complaints ({l.complaintCount})
                </button>
              </div>
            ))}
          </div>
          <TableWrapper className="hidden max-h-[58dvh] rounded-t-xl md:block">
            <thead className="sticky top-0 z-10 bg-cream">
              <tr>
                {Object.entries(columns).map(([key, label]) => {
                  const Icon =
                    key !== sort.key
                      ? ArrowUpDown
                      : sort.desc
                        ? ArrowDown
                        : ArrowUp;
                  return (
                    <th
                      key={key}
                      aria-sort={
                        key !== sort.key
                          ? "none"
                          : sort.desc
                            ? "descending"
                            : "ascending"
                      }
                      className="p-3 text-xs text-ink-soft"
                    >
                      <button
                        className="flex cursor-pointer items-center gap-1 whitespace-nowrap"
                        onClick={() => {
                          setSort({
                            key,
                            desc: key === sort.key && !sort.desc,
                          });
                          setPage(1);
                        }}
                      >
                        {label}
                        <Icon size={13} />
                      </button>
                    </th>
                  );
                })}
                <th className="text-xs text-ink-soft">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((l) => (
                <TRow key={l.id} className="text-xs hover:bg-cream/60">
                  <TCell className="min-w-40 font-semibold text-ink">
                    {l.label}
                    <p className="line-clamp-2 font-normal text-ink-soft">
                      {l.description}
                    </p>
                  </TCell>
                  <TCell>{value(l, "building")}</TCell>
                  <TCell>{l.block}</TCell>
                  <TCell>{floorName(l.floor)}</TCell>
                  <TCell>{l.room || "General"}</TCell>
                  <TCell>
                    <Status active={active(l)} />
                  </TCell>
                  <TCell>
                    <button
                      className="cursor-pointer text-teal underline"
                      aria-label={"Complaint count for " + l.label}
                      onClick={() => setDialog({ record: l, details: true })}
                    >
                      {l.complaintCount}
                    </button>
                  </TCell>
                  <TCell className="whitespace-nowrap">
                    {formatDate(l.createdAt)}
                  </TCell>
                  <TCell>{actions(l)}</TCell>
                </TRow>
              ))}
            </tbody>
          </TableWrapper>
          <DirectoryPagination
            noun="location"
            current={current}
            pages={pages}
            total={rows.length}
            size={size}
            setSize={setSize}
            setPage={setPage}
          />
        </Card>
      )}
      {record && (
        <Modal
          open
          size="sm"
          title={name(record)}
          onClose={() => setDialog(null)}
        >
          <div className="flex flex-col gap-3 text-sm text-ink-soft">
            {dialog.details ? (
              <>
                <Status
                  active={showLocations ? active(record) : record.active}
                />
                {showLocations ? (
                  <>
                    <p>
                      {value(record, "building")} · Block {record.block} · Floor{" "}
                      {floorName(record.floor)} · {record.room || "General"}
                    </p>
                    <p>{record.description}</p>
                  </>
                ) : (
                  <>
                    <p>{record.usage}</p>
                    <p>
                      Blocks {record.blocks?.join(", ")} · Floors{" "}
                      {record.floors}
                    </p>
                  </>
                )}
                <p>Created {formatDate(record.createdAt)}</p>
                {record.updatedAt && (
                  <p>Updated {formatDate(record.updatedAt)}</p>
                )}
                <p>
                  Complaints for this {showLocations ? "location" : "building"}:{" "}
                  {record.complaintCount}
                </p>
                <Link
                  className="font-semibold text-teal hover:underline"
                  to={complaintUrl(
                    showLocations ? record.buildingId : record.id,
                  )}
                >
                  View all complaints for this building →
                </Link>
              </>
            ) : (
              <>
                <Button
                  variant="secondary"
                  onClick={() => setDialog({ record, details: true })}
                >
                  View details
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setDialog(null);
                    onEdit(record);
                  }}
                >
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  className={record.active ? "text-red-600" : ""}
                  disabled={
                    showLocations &&
                    !record.active &&
                    !byId.get(record.buildingId)?.active
                  }
                  onClick={() => {
                    setDialog(null);
                    onToggle(record);
                  }}
                >
                  {record.active ? "Deactivate" : "Activate"}
                </Button>
                {showLocations && !byId.get(record.buildingId)?.active && (
                  <p>This building is inactive.</p>
                )}
              </>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
