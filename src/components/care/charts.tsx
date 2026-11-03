import { Bar, BarChart, CartesianGrid, Cell, LabelList, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from "recharts";
import { Card } from "@/components/ui/card";
import { CASE_STATUS_LABEL, STATUS_LABEL, type DocStatus } from "@/lib/readiness";

const PALETTE = ["var(--chart-1-light)", "var(--chart-2-light)", "var(--chart-3-light)", "var(--chart-4-light)", "var(--chart-5-light)", "var(--chart-6-light)"];
const DOC_COLOR: Record<DocStatus, string> = {
  present: "var(--success)",
  needs_attention: "var(--warning)",
  missing: "var(--danger)",
  unclear: "var(--unclear)",
};

export function CaseStatusChart({ cases }: { cases: { status: string }[] }) {
  const counts = Object.entries(
    cases.reduce<Record<string, number>>((a, c) => ({ ...a, [c.status]: (a[c.status] ?? 0) + 1 }), {}),
  ).map(([k, v]) => ({ name: CASE_STATUS_LABEL[k] ?? k, value: v }));
  return (
    <Card className="p-5 shadow-card">
      <h3 className="font-semibold">Case status</h3>
      <div className="h-64">
        {counts.length === 0 ? (
          <p className="pt-10 text-center text-sm text-muted-foreground">No cases yet.</p>
        ) : (
          <ResponsiveContainer>
            <PieChart>
              <Pie data={counts} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={2}
                labelLine={false}
                label={({ cx, cy, midAngle, innerRadius, outerRadius, value }) => {
                  const radius = (Number(innerRadius) + Number(outerRadius)) / 2;
                  const angle = -Number(midAngle) * Math.PI / 180;
                  return <text x={Number(cx) + radius * Math.cos(angle)} y={Number(cy) + radius * Math.sin(angle)} fill="var(--foreground)" textAnchor="middle" dominantBaseline="central" className="text-xs font-semibold">{value}</text>;
                }}>
                {counts.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
              </Pie>
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        )}
      </div>
    </Card>
  );
}

export function ReadinessCategoryChart({ statuses }: { statuses: DocStatus[] }) {
  const data = (Object.keys(STATUS_LABEL) as DocStatus[]).map((s) => ({
    name: STATUS_LABEL[s],
    key: s,
    value: statuses.filter((x) => x === s).length,
  }));
  return (
    <Card className="p-5 shadow-card">
      <h3 className="font-semibold">Document readiness</h3>
      <div className="h-64">
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 24, right: 5, bottom: 5, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis dataKey="name" tick={{ fontSize: 12 }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
            <Tooltip />
            <Bar dataKey="value" radius={[6, 6, 0, 0]}>
              <LabelList dataKey="value" position="top" fill="var(--foreground)" className="text-xs font-semibold" />
              {data.map((d) => <Cell key={d.key} fill={`color-mix(in oklab, ${DOC_COLOR[d.key]} 55%, var(--background))`} stroke={DOC_COLOR[d.key]} strokeWidth={1} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
