// One wording per status across the public site. The label is always written
// out, so the status never depends on colour alone.
export const statusLabels = {
  preview: "Förhandsversion",
  test: "Provas i testmiljö",
  planned: "Planerad",
  building: "Under uppbyggnad",
} as const;

export type Status = keyof typeof statusLabels;

const styles: Record<Status, string> = {
  preview: "bg-[var(--altura-green-light)] text-[var(--altura-green)]",
  test: "border border-[#d3cdbf] bg-white text-[var(--altura-green)]",
  planned: "border border-dashed border-[#b7c6bc] bg-transparent text-[var(--altura-ink-muted)]",
  building: "bg-[var(--altura-green-light)] text-[var(--altura-green)]",
};

export function StatusBadge({ status, className = "" }: { status: Status; className?: string }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${styles[status]} ${className}`}>
      {statusLabels[status]}
    </span>
  );
}
