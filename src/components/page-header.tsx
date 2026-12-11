export function PageHeader({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold">{title}</h1>
        {description && <p className="mt-1 text-sm text-zinc-400">{description}</p>}
      </div>
      {children}
    </div>
  );
}

export function StatCard({ label, value, hint, tone = "default" }: { label: string; value: React.ReactNode; hint?: string; tone?: "default" | "good" | "bad" }) {
  const color = tone === "good" ? "text-emerald-400" : tone === "bad" ? "text-red-400" : "text-white";
  return (
    <div className="rounded-xl border border-white/10 bg-zinc-900 p-4">
      <p className="text-sm text-zinc-400">{label}</p>
      <p className={`mt-2 text-2xl font-semibold ${color}`}>{value}</p>
      <p className="mt-1 text-xs text-zinc-500">{hint ?? " "}</p>
    </div>
  );
}

const SEVERITY_STYLE = {
  info: "bg-sky-500/15 text-sky-300",
  warning: "bg-amber-500/15 text-amber-300",
  critical: "bg-red-500/15 text-red-300",
} as const;

export function SeverityBadge({ severity }: { severity: keyof typeof SEVERITY_STYLE }) {
  const label = { info: "ข้อมูล", warning: "เตือน", critical: "วิกฤต" }[severity];
  return <span className={`rounded px-2 py-0.5 text-xs ${SEVERITY_STYLE[severity]}`}>{label}</span>;
}

export function StatusBadge({ online }: { online: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs ${online ? "text-emerald-400" : "text-red-400"}`}>
      <span className={`h-2 w-2 rounded-full ${online ? "bg-emerald-400" : "bg-red-500"}`} />
      {online ? "ออนไลน์" : "ออฟไลน์"}
    </span>
  );
}

/** placeholder ระหว่างรอข้อมูลที่ต้องโหลดตอน request */
export function Skeleton({ className = "h-40" }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl border border-white/10 bg-zinc-900 ${className}`} />;
}
