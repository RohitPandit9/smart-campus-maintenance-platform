import adminApi from "../../services/api/adminApi";
import useAsync from "../../hooks/useAsync";
import { getAnalyticsDateRangeError } from "../../utils/analytics";
import Button from "../ui/Button.jsx";
import Card, { CardBody } from "../ui/Card.jsx";
import { FormField, Select, TextInput } from "../ui/FormField.jsx";

export default function AnalyticsFilters({ filters, onChange, onReset }) {
  const {
    data: departments,
    loading: departmentsLoading,
    error: departmentsError,
  } = useAsync(() => adminApi.getDepartments(), []);
  const {
    data: categories,
    loading: categoriesLoading,
    error: categoriesError,
  } = useAsync(() => adminApi.getCategories(), []);
  const {
    data: buildings,
    loading: buildingsLoading,
    error: buildingsError,
  } = useAsync(() => adminApi.getBuildings(), []);
  const {
    data: locations,
    loading: locationsLoading,
    error: locationsError,
  } = useAsync(() => adminApi.getLocations(), []);

  const buildingsList = Array.isArray(buildings) ? buildings : [];
  const locationsList = Array.isArray(locations) ? locations : [];
  const buildingsById = new Map(
    buildingsList.map((building) => [building.id, building]),
  );
  const visibleLocations = locationsList.filter(
    (location) =>
      !filters.buildingId || location.buildingId === filters.buildingId,
  );
  const optionsError =
    departmentsError || categoriesError || buildingsError || locationsError;
  const dateRangeError = getAnalyticsDateRangeError(filters);

  return (
    <Card className="min-w-0 overflow-hidden">
      <CardBody>
        <div className="grid min-w-0 grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
          <FormField label="From" htmlFor="analytics-from">
            <TextInput
              id="analytics-from"
              type="date"
              max={filters.to || undefined}
              value={filters.from}
              onChange={(event) => onChange("from", event.target.value)}
              error={Boolean(dateRangeError)}
            />
          </FormField>
          <FormField label="To" htmlFor="analytics-to">
            <TextInput
              id="analytics-to"
              type="date"
              min={filters.from || undefined}
              value={filters.to}
              onChange={(event) => onChange("to", event.target.value)}
              error={Boolean(dateRangeError)}
            />
          </FormField>
          <FormField label="Department" htmlFor="analytics-department">
            <Select
              id="analytics-department"
              value={filters.departmentId}
              disabled={departmentsLoading}
              onChange={(event) => onChange("departmentId", event.target.value)}
            >
              <option value="">All departments</option>
              {(departments || []).map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Building" htmlFor="analytics-building">
            <Select
              id="analytics-building"
              value={filters.buildingId}
              disabled={buildingsLoading}
              onChange={(event) => {
                onChange("buildingId", event.target.value);
                onChange("locationId", "");
              }}
            >
              <option value="">All buildings</option>
              {buildingsList.map((building) => (
                <option key={building.id} value={building.id}>
                  {building.name}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Location" htmlFor="analytics-location">
            <Select
              id="analytics-location"
              value={filters.locationId}
              disabled={locationsLoading}
              onChange={(event) => onChange("locationId", event.target.value)}
            >
              <option value="">All locations</option>
              {visibleLocations.map((location) => (
                <option key={location.id} value={location.id}>
                  {buildingsById.get(location.buildingId)?.name
                    ? `${buildingsById.get(location.buildingId).name} · `
                    : ""}
                  {location.name ||
                    location.label ||
                    location.room ||
                    location.id}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Priority" htmlFor="analytics-priority">
            <Select
              id="analytics-priority"
              value={filters.priority}
              onChange={(event) => onChange("priority", event.target.value)}
            >
              <option value="">All priorities</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </Select>
          </FormField>
          <FormField label="Category" htmlFor="analytics-category">
            <Select
              id="analytics-category"
              value={filters.categoryId}
              disabled={categoriesLoading}
              onChange={(event) => onChange("categoryId", event.target.value)}
            >
              <option value="">All categories</option>
              {(categories || []).map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>
          </FormField>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs text-ink-soft">
              Dates include the complete selected end day. Inactive locations
              remain available for historical reporting.
            </p>
            {dateRangeError && (
              <p className="mt-1 text-xs text-red-600" role="alert">
                {dateRangeError}
              </p>
            )}
          </div>
          <Button variant="secondary" onClick={onReset}>
            Reset filters
          </Button>
        </div>
        {optionsError && (
          <p className="mt-3 text-sm text-red-600" role="alert">
            Could not load one or more filter lists: {optionsError.message}
          </p>
        )}
      </CardBody>
    </Card>
  );
}
