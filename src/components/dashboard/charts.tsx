import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Section } from "@/components/common/page-header";
import { MACHINES } from "@/data/master";
import { OUTPUT, QUALITY, REVENUE } from "@/data/metrics";

const axis = { fontSize: 11, fill: "var(--muted-foreground)" };
const tip = { contentStyle: { fontSize: 12, borderRadius: 6, border: "1px solid var(--border)", background: "var(--popover)", color: "var(--popover-foreground)" } };

function Frame({ title, description, children }: { title: string; description?: string; children: React.ReactElement }) {
  return (
    <Section title={title} {...(description ? { description } : {})}>
      <div className="h-56 p-3"><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>
    </Section>
  );
}

export function RevenueChart() {
  return (
    <Frame title="Revenue vs payments received" description="₹ lakh · last 6 months">
      <AreaChart data={REVENUE} margin={{ left: -18, right: 6, top: 6 }}>
        <CartesianGrid stroke="var(--border)" vertical={false} />
        <XAxis dataKey="m" tick={axis} axisLine={false} tickLine={false} /><YAxis tick={axis} axisLine={false} tickLine={false} />
        <Tooltip {...tip} /><Legend wrapperStyle={{ fontSize: 11 }} />
        <Area dataKey="revenue" name="Invoiced" stroke="var(--chart-1)" fill="var(--chart-1)" fillOpacity={0.12} strokeWidth={2} />
        <Area dataKey="received" name="Received" stroke="var(--chart-2)" fill="var(--chart-2)" fillOpacity={0.12} strokeWidth={2} />
      </AreaChart>
    </Frame>
  );
}

export function UtilizationChart() {
  return (
    <Frame title="Machine utilization" description="This week · % of available hours">
      <BarChart data={MACHINES.map((m) => ({ id: m.id, util: m.utilization, idle: 100 - m.utilization }))} margin={{ left: -18, right: 6, top: 6 }}>
        <CartesianGrid stroke="var(--border)" vertical={false} />
        <XAxis dataKey="id" tick={axis} axisLine={false} tickLine={false} /><YAxis tick={axis} axisLine={false} tickLine={false} domain={[0, 100]} />
        <Tooltip {...tip} /><Legend wrapperStyle={{ fontSize: 11 }} />
        <Bar dataKey="util" name="Utilized" stackId="a" fill="var(--chart-1)" />
        <Bar dataKey="idle" name="Idle" stackId="a" fill="var(--muted)" radius={[3, 3, 0, 0]} />
      </BarChart>
    </Frame>
  );
}

export function QualityChart() {
  return (
    <Frame title="Quality outcomes" description="% of inspected quantity by ISO week">
      <BarChart data={QUALITY} margin={{ left: -18, right: 6, top: 6 }}>
        <CartesianGrid stroke="var(--border)" vertical={false} />
        <XAxis dataKey="w" tick={axis} axisLine={false} tickLine={false} /><YAxis tick={axis} axisLine={false} tickLine={false} domain={[80, 100]} />
        <Tooltip {...tip} /><Legend wrapperStyle={{ fontSize: 11 }} />
        <Bar dataKey="accepted" name="Accepted" stackId="q" fill="var(--chart-3)" />
        <Bar dataKey="rework" name="Rework" stackId="q" fill="var(--chart-4)" />
        <Bar dataKey="rejected" name="Rejected" stackId="q" fill="var(--chart-5)" radius={[3, 3, 0, 0]} />
      </BarChart>
    </Frame>
  );
}

export function OutputChart() {
  return (
    <Frame title="Production output" description="Pieces · planned vs actual, this week">
      <BarChart data={OUTPUT} margin={{ left: -18, right: 6, top: 6 }}>
        <CartesianGrid stroke="var(--border)" vertical={false} />
        <XAxis dataKey="d" tick={axis} axisLine={false} tickLine={false} /><YAxis tick={axis} axisLine={false} tickLine={false} />
        <Tooltip {...tip} /><Legend wrapperStyle={{ fontSize: 11 }} />
        <Bar dataKey="planned" name="Planned" fill="var(--muted-foreground)" fillOpacity={0.35} radius={[3, 3, 0, 0]} />
        <Bar dataKey="actual" name="Actual" fill="var(--chart-2)" radius={[3, 3, 0, 0]} />
      </BarChart>
    </Frame>
  );
}
