import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import Card, { CardHeader, CardBody } from "../../components/ui/Card.jsx";
import { STATUS_LABELS, PRIORITY_LABELS } from "../../constants";
const CHART_COLORS = [
  "#1f7a8c",
  "#123c4b",
  "#f59e0b",
  "#10b981",
  "#ef4444",
  "#46626e",
  "#8b5cf6",
  "#e8b04b",
];

const tooltipStyle = {
  border: "1px solid #e6ded1",
  borderRadius: 10,
  fontSize: 12,
  maxWidth: 230,
  overflowWrap: "anywhere",
  boxShadow: "0 4px 14px #123c4b12",
};
const priorityColors = {
  CRITICAL: "#991b1b",
  HIGH: "#dc2626",
  MEDIUM: "#d97706",
  LOW: "#059669",
};
const statusColors = {
  SUBMITTED: "#64748b",
  ASSIGNED: "#2563eb",
  IN_PROGRESS: "#1f7a8c",
  RESOLVED: "#059669",
  VERIFIED: "#166534",
  REOPENED: "#d97706",
  REJECTED: "#dc2626",
  WITHDRAWN: "#94a3b8",
};
export function TrendChart({ data }) {
  return (
    <Card className="min-w-0 overflow-hidden">
      <CardHeader
        title="Monthly Submission and Resolution Trends"
        subtitle={
          data.trendTruncated
            ? "Showing the most recent 120 months. Submission counts use report dates; resolutions use recorded resolution events."
            : "Submission counts use the original report date; resolution counts use recorded resolution events."
        }
      />
      <CardBody>
        <ResponsiveContainer width="100%" height={250}>
          <AreaChart
            data={data.monthlyTrend}
            margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e6ded1" />
            <XAxis dataKey="month" tick={{ fontSize: 11 }} stroke="#46626e" />
            <YAxis
              tick={{ fontSize: 11 }}
              stroke="#46626e"
              allowDecimals={false}
            />
            <Tooltip contentStyle={tooltipStyle} />
            <Area
              type="monotone"
              dataKey="submitted"
              stroke="#1f7a8c"
              fill="#1f7a8c"
              fillOpacity={0.12}
              name="Submitted"
            />
            <Area
              type="monotone"
              dataKey="resolved"
              stroke="#10b981"
              fill="#10b981"
              fillOpacity={0.12}
              name="Resolved"
            />
            <Legend />
          </AreaChart>
        </ResponsiveContainer>
      </CardBody>
    </Card>
  );
}
export function CategoryChart({ data }) {
  return (
    <Card className="min-w-0 overflow-hidden">
      <CardHeader title="Complaints by Category" />
      <CardBody>
        <ResponsiveContainer width="100%" height={250}>
          <BarChart
            data={data.byCategory}
            margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e6ded1" />
            <XAxis
              dataKey="name"
              tick={{ fontSize: 11 }}
              stroke="#46626e"
              tickFormatter={(v) => (v.length > 14 ? v.slice(0, 13) + "…" : v)}
              angle={-20}
              textAnchor="end"
              height={55}
            />
            <YAxis
              tick={{ fontSize: 11 }}
              stroke="#46626e"
              allowDecimals={false}
            />
            <Tooltip contentStyle={tooltipStyle} />
            <Bar dataKey="count" name="Complaints" radius={[4, 4, 0, 0]}>
              {data.byCategory.map((item, index) => (
                <Cell
                  key={item.categoryId || item.name}
                  fill={CHART_COLORS[index % CHART_COLORS.length]}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </CardBody>
    </Card>
  );
}
export function StatusChart({ data }) {
  const statusData = data.byStatus.filter((item) => item.count > 0);
  return (
    <Card className="min-w-0 overflow-hidden">
      <CardHeader title="Complaints by Status" />
      <CardBody>
        <ResponsiveContainer width="100%" height={250}>
          <PieChart>
            <Pie
              data={statusData}
              cx="50%"
              cy="50%"
              innerRadius="52%"
              outerRadius="80%"
              dataKey="count"
              nameKey="name"
            >
              {statusData.map((item) => (
                <Cell
                  key={item.name}
                  fill={statusColors[item.name] || "#46626e"}
                />
              ))}
            </Pie>
            <Tooltip
              contentStyle={tooltipStyle}
              formatter={(value, name) => [value, STATUS_LABELS[name] || name]}
            />
            <Legend
              wrapperStyle={{ fontSize: 12 }}
              formatter={(name) =>
                (STATUS_LABELS[name] || name) +
                " (" +
                statusData.find((d) => d.name === name)?.count +
                ")"
              }
            />
          </PieChart>
        </ResponsiveContainer>
      </CardBody>
    </Card>
  );
}
export function PriorityChart({ data }) {
  const priorityData = data.byPriority.map((item) => ({
    ...item,
    label: PRIORITY_LABELS[item.name] || item.name,
  }));
  return (
    <Card>
      <CardHeader title="Complaints by Priority" />
      <CardBody>
        <ResponsiveContainer width="100%" height={250}>
          <BarChart
            data={priorityData}
            margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e6ded1" />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="#46626e" />
            <YAxis
              tick={{ fontSize: 11 }}
              stroke="#46626e"
              allowDecimals={false}
            />
            <Tooltip contentStyle={tooltipStyle} />
            <Bar dataKey="count" radius={[4, 4, 0, 0]} name="Complaints">
              {priorityData.map(({ name }) => (
                <Cell key={name} fill={priorityColors[name] || "#1f7a8c"} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </CardBody>
    </Card>
  );
}
export function DepartmentChart({ data }) {
  return (
    <Card className="xl:col-span-2">
      <CardHeader title="Department-wise Complaint Distribution" />
      <CardBody>
        <ResponsiveContainer
          width="100%"
          height={Math.max(250, data.byDepartment.length * 32 + 40)}
        >
          <BarChart
            data={data.byDepartment}
            layout="vertical"
            margin={{ top: 5, right: 10, left: 10, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e6ded1" />
            <XAxis
              type="number"
              tick={{ fontSize: 11 }}
              stroke="#46626e"
              allowDecimals={false}
            />
            <YAxis
              type="category"
              dataKey="name"
              tick={{ fontSize: 11 }}
              stroke="#46626e"
              width={110}
              tickFormatter={(v) => (v.length > 16 ? v.slice(0, 15) + "…" : v)}
            />
            <Tooltip contentStyle={tooltipStyle} />
            <Bar
              dataKey="count"
              fill="#1f7a8c"
              radius={[0, 4, 4, 0]}
              name="Complaints"
            />
          </BarChart>
        </ResponsiveContainer>
      </CardBody>
    </Card>
  );
}
