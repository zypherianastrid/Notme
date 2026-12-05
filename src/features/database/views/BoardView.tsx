import type { CSSProperties } from "react";
import {
  DndContext,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Plus, Trash2 } from "lucide-react";
import { NotmeButton } from "@/components/ui";
import { getOptionTone, getToneStyle, type ParsedRow, type PropertyDef } from "../databaseEngine";

interface BoardViewProps {
  properties: PropertyDef[];
  rows: ParsedRow[];
  groupByPropId: string;
  onMoveCard: (rowId: string, nextStatus: string) => void;
  onAddCard: (status: string) => void;
  onOpenRow: (row: ParsedRow) => void;
  onDeleteRow: (rowId: string) => void;
}

function KanbanCard({
  row,
  priorityProp,
  onOpenRow,
  onDeleteRow,
}: {
  row: ParsedRow;
  priorityProp?: PropertyDef;
  onOpenRow: (row: ParsedRow) => void;
  onDeleteRow: (rowId: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: row.id,
  });

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.65 : 1,
  };

  const title = String(row.values.title ?? "Untitled");
  const priority = String(row.values.priority ?? "");
  const priorityStyle = getToneStyle(getOptionTone(priorityProp, priority));

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="group rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] p-3 shadow-[var(--notme-shadow-sm)] transition-shadow hover:border-[var(--notme-accent-border)] hover:shadow-[var(--notme-shadow-md)]"
    >
      <div className="flex items-start justify-between gap-1.5">
        <NotmeButton
          {...attributes}
          {...listeners}
          variant="ghost"
          size="icon-sm"
          aria-label={`Seret kartu ${title}`}
          className="h-5 w-4 shrink-0 cursor-grab px-0 text-[var(--notme-text-muted)] opacity-45 transition-opacity hover:opacity-100 focus-visible:opacity-100 active:cursor-grabbing"
        >
          <GripVertical className="h-3 w-3" aria-hidden="true" />
        </NotmeButton>
        <NotmeButton
          variant="ghost"
          size="sm"
          className="h-auto min-w-0 flex-1 justify-start whitespace-normal px-1 py-0 text-left font-medium text-[var(--notme-text-primary)] hover:bg-transparent"
          onClick={() => onOpenRow(row)}
        >
          {title}
        </NotmeButton>
        <NotmeButton
          variant="ghost"
          size="icon-sm"
          aria-label="Hapus kartu"
          className="h-5 w-5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100"
          onClick={() => onDeleteRow(row.id)}
        >
          <Trash2 className="h-3 w-3 text-[var(--notme-text-muted)]" aria-hidden="true" />
        </NotmeButton>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 pl-5">
        {priority ? (
          <span
            className="inline-block rounded-full px-2 py-0.5 text-[11px] font-medium"
            style={{ backgroundColor: priorityStyle.bg, color: priorityStyle.color }}
          >
            {priority}
          </span>
        ) : (
          <span />
        )}
        {row.values.pic ? (
          <span className="text-xs text-[var(--notme-text-muted)]">{String(row.values.pic)}</span>
        ) : null}
      </div>
    </div>
  );
}

function KanbanColumn({
  status,
  rows,
  priorityProp,
  onAddCard,
  onOpenRow,
  onDeleteRow,
}: {
  status: string;
  rows: ParsedRow[];
  priorityProp?: PropertyDef;
  onAddCard: () => void;
  onOpenRow: (row: ParsedRow) => void;
  onDeleteRow: (rowId: string) => void;
}) {
  const { setNodeRef } = useDroppable({ id: `col-${status}` });

  return (
    <div
      ref={setNodeRef}
      className="flex w-[248px] shrink-0 flex-col gap-2.5 rounded-[12px] bg-[var(--notme-bg-sidebar)] p-3"
    >
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-[var(--notme-text-primary)]">{status}</span>
          <span className="text-xs text-[var(--notme-text-muted)]">{rows.length}</span>
        </div>
        <NotmeButton
          variant="ghost"
          size="icon-sm"
          aria-label={`Tambah ke ${status}`}
          onClick={onAddCard}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        </NotmeButton>
      </div>

      <SortableContext items={rows.map((r) => r.id)} strategy={verticalListSortingStrategy}>
        <div className="flex flex-col gap-2">
          {rows.map((r) => (
            <KanbanCard
              key={r.id}
              row={r}
              priorityProp={priorityProp}
              onOpenRow={onOpenRow}
              onDeleteRow={onDeleteRow}
            />
          ))}
        </div>
      </SortableContext>
    </div>
  );
}

export function BoardView({
  properties,
  rows,
  groupByPropId,
  onMoveCard,
  onAddCard,
  onOpenRow,
  onDeleteRow,
}: BoardViewProps) {
  const groupProp =
    properties.find((p) => p.id === groupByPropId) ??
    properties.find((p) => p.type === "select" || p.type === "tag");
  const priorityProp = properties.find((p) => p.id === "priority");

  const columns =
    groupProp?.options?.map((o) => o.label) ??
    Array.from(
      new Set(rows.map((r) => String(r.values[groupProp?.id ?? "status"] ?? "Lainnya")))
    );
  const effectiveCols =
    columns.length > 0 ? columns : ["Backlog", "Dalam proses", "Review", "Selesai"];

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;
    const overId = String(over.id);

    if (overId.startsWith("col-")) {
      onMoveCard(String(active.id), overId.replace("col-", ""));
      return;
    }

    const overRow = rows.find((r) => r.id === overId);
    if (overRow) {
      const targetStatus = String(overRow.values[groupProp?.id ?? "status"] ?? effectiveCols[0]);
      onMoveCard(String(active.id), targetStatus);
    }
  };

  return (
    <div data-testid="db-view-board" className="w-full overflow-x-auto pb-4">
      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
        <div className="flex items-start gap-4">
          {effectiveCols.map((col) => {
            const colRows = rows.filter(
              (r) => String(r.values[groupProp?.id ?? "status"] ?? effectiveCols[0]) === col
            );
            return (
              <KanbanColumn
                key={col}
                status={col}
                rows={colRows}
                priorityProp={priorityProp}
                onAddCard={() => onAddCard(col)}
                onOpenRow={onOpenRow}
                onDeleteRow={onDeleteRow}
              />
            );
          })}
        </div>
      </DndContext>
    </div>
  );
}
