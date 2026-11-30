import type { TimetableEntry } from "../api/entries.ts";

type SelectedCourseListProps = {
  entries: TimetableEntry[];
  onRemove: (id: number) => void;
};

const statusLabels: Record<TimetableEntry["status"], string> = {
  pending: "申請中",
  approved: "承認",
  rejected: "却下",
};

export function SelectedCourseList({ entries, onRemove }: SelectedCourseListProps) {
  return (
    <ul className="space-y-2">
      {entries.map((entry) => (
        <li key={entry.id} className="flex flex-wrap items-center gap-2">
          <span>{entry.course.name}</span>
          <span className="text-sm text-slate-700">{statusLabels[entry.status]}</span>
          <button className="rounded border px-2 py-1" type="button" onClick={() => onRemove(entry.id)}>
            外す
          </button>
        </li>
      ))}
    </ul>
  );
}
