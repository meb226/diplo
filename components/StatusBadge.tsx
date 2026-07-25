import type { CodeStatus } from "@/lib/ofm";

const STYLES: Record<CodeStatus | "notInTable", { label: string; className: string }> = {
  active: {
    label: "Active",
    className: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30",
  },
  discontinued: {
    label: "Discontinued",
    className: "bg-amber-500/15 text-amber-300 ring-amber-500/30",
  },
  unconfirmed: {
    label: "Unconfirmed",
    className: "bg-violet-500/15 text-violet-300 ring-violet-500/30",
  },
  ambiguous: {
    label: "Ambiguous",
    className: "bg-sky-500/15 text-sky-300 ring-sky-500/30",
  },
  unknown: {
    label: "Unknown code",
    className: "bg-neutral-500/15 text-neutral-300 ring-neutral-500/30",
  },
  notInTable: {
    label: "Not in table",
    className: "bg-rose-500/15 text-rose-300 ring-rose-500/30",
  },
};

export function StatusBadge({ status }: { status: CodeStatus | "notInTable" }) {
  const { label, className } = STYLES[status];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${className}`}
    >
      {label}
    </span>
  );
}
