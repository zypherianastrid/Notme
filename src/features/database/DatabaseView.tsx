import { lazy, Suspense, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpDown,
  BarChart2,
  Calendar,
  ClipboardList,
  Eye,
  EyeOff,
  Filter,
  GanttChart,
  Kanban,
  LayoutGrid,
  Layers,
  ListIcon,
  Pencil,
  Plus,
  SlidersHorizontal,
  Table2,
} from "lucide-react";
import {
  NotmeButton,
  NotmeInput,
  NotmePopover,
  NotmeScrollArea,
  NotmeSelect,
  NotmeSkeleton,
  notmeToast,
} from "@/components/ui";
import { NOTME_TRANSITIONS, pageTransitionVariants } from "@/lib/motion";
import { getLocalDateString } from "@/lib/date";
import { tauriApi, type Page } from "@/lib/tauri-api";
import { useWorkspaceStore } from "@/stores";
import {
  applyFiltersAndSorts,
  getDefaultSprintSchema,
  parseViewConfig,
  serializeViewConfig,
  type DatabaseViewConfig,
  type DatabaseViewType,
  type FilterRule,
  type ParsedRow,
  type PropertyDef,
  type SortRule,
} from "./databaseEngine";
import { DatabaseRowModal } from "./DatabaseRowModal";
import { PropertyEditorModal } from "./PropertyEditorModal";
import { BoardView } from "./views/BoardView";
import { CalendarView } from "./views/CalendarView";
import { FormView } from "./views/FormView";
import { GalleryView } from "./views/GalleryView";
import { ListView } from "./views/ListView";
import { TableView } from "./views/TableView";
import { TimelineView } from "./views/TimelineView";

const ChartView = lazy(() =>
  import("./views/ChartView").then((m) => ({
    default: m.ChartView,
  }))
);

const VIEW_TABS: { id: DatabaseViewType; label: string; icon: ReactNode }[] = [
  { id: "table", label: "Table", icon: <Table2 className="h-4 w-4" aria-hidden="true" /> },
  { id: "board", label: "Board", icon: <Kanban className="h-4 w-4" aria-hidden="true" /> },
  { id: "list", label: "List", icon: <ListIcon className="h-4 w-4" aria-hidden="true" /> },
  { id: "form", label: "Form", icon: <ClipboardList className="h-4 w-4" aria-hidden="true" /> },
  { id: "calendar", label: "Calendar", icon: <Calendar className="h-4 w-4" aria-hidden="true" /> },
  { id: "gallery", label: "Gallery", icon: <LayoutGrid className="h-4 w-4" aria-hidden="true" /> },
  { id: "timeline", label: "Timeline", icon: <GanttChart className="h-4 w-4" aria-hidden="true" /> },
  { id: "chart", label: "Chart", icon: <BarChart2 className="h-4 w-4" aria-hidden="true" /> },
];

export function DatabaseView({ page }: { page: Page }) {
  const queryClient = useQueryClient();
  const layoutId = useId();
  const preferredView = useWorkspaceStore((s) => s.preferredDbViews[page.id]) as
    | DatabaseViewType
    | undefined;
  const [activeView, setActiveView] = useState<DatabaseViewType>(preferredView ?? "table");
  useEffect(() => {
    if (preferredView) setActiveView(preferredView);
  }, [preferredView]);

  const [filters, setFilters] = useState<FilterRule[]>([]);
  const [sorts, setSorts] = useState<SortRule[]>([]);
  const [groupBy, setGroupBy] = useState<string | null>(null);
  const [propEditorOpen, setPropEditorOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState<PropertyDef | null>(null);
  const [openRowId, setOpenRowId] = useState<string | null>(null);

  const [filterText, setFilterText] = useState("");
  const [filterPropId, setFilterPropId] = useState("status");
  const [filterValue, setFilterValue] = useState("ALL");

  const { data: database, isLoading: dbLoading } = useQuery({
    queryKey: ["page-database", page.workspaceId, page.id],
    queryFn: async () => {
      const existing = await tauriApi.listDatabases(page.workspaceId);
      const match = existing.find((d) => d.pageId === page.id);
      if (match) return match;

      return tauriApi.createDatabase({
        workspaceId: page.workspaceId,
        pageId: page.id,
        title: page.title,
        schemaJson: JSON.stringify(getDefaultSprintSchema()),
        viewsJson: serializeViewConfig({}),
      });
    },
  });

  const { data: rawRows = [], isLoading: rowsLoading } = useQuery({
    queryKey: ["database-rows", database?.id],
    queryFn: () => (database ? tauriApi.listDatabaseRows(database.id) : Promise.resolve([])),
    enabled: Boolean(database?.id),
  });

  useEffect(() => {
    const activeFilters: FilterRule[] = [];
    if (filterText.trim()) {
      activeFilters.push({
        id: "search",
        propertyId: "title",
        operator: "contains",
        value: filterText,
      });
    }
    if (filterValue !== "ALL") {
      activeFilters.push({
        id: "prop",
        propertyId: filterPropId,
        operator: "equals",
        value: filterValue,
      });
    }
    setFilters(activeFilters);
  }, [filterText, filterPropId, filterValue]);

  const properties: PropertyDef[] = useMemo(() => {
    if (!database?.schemaJson) return getDefaultSprintSchema();
    try {
      const parsed = JSON.parse(database.schemaJson) as PropertyDef[];
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : getDefaultSprintSchema();
    } catch {
      return getDefaultSprintSchema();
    }
  }, [database?.schemaJson]);

  const viewConfig: DatabaseViewConfig = useMemo(
    () => parseViewConfig(database?.viewsJson),
    [database?.viewsJson]
  );

  const handleUpdateConfig = async (patch: Partial<DatabaseViewConfig>) => {
    if (!database) return;
    const nextConfig: DatabaseViewConfig = { ...viewConfig, ...patch };
    await tauriApi.updateDatabase({
      id: database.id,
      viewsJson: serializeViewConfig(nextConfig),
    });
    void queryClient.invalidateQueries({ queryKey: ["page-database", page.workspaceId, page.id] });
  };

  const parsedRows: ParsedRow[] = useMemo(
    () =>
      rawRows.map((r) => {
        let values: Record<string, unknown> = {};
        try {
          values = JSON.parse(r.propertiesJson) as Record<string, unknown>;
        } catch {
          values = {};
        }
        return {
          id: r.id,
          databaseId: r.databaseId,
          sortOrder: r.sortOrder,
          values,
        };
      }),
    [rawRows]
  );

  const visibleRows = useMemo(
    () => applyFiltersAndSorts(parsedRows, properties, filters, sorts),
    [parsedRows, properties, filters, sorts]
  );

  const activeRow = useMemo(
    () => parsedRows.find((r) => r.id === openRowId) ?? null,
    [parsedRows, openRowId]
  );

  const creatingRowRef = useRef(false);
  const lastRowCreateMsRef = useRef(0);

  const handleUpdateRowValues = async (rowId: string, patch: Record<string, unknown>) => {
    if (!database) return;
    const row = parsedRows.find((r) => r.id === rowId);
    if (!row) return;
    const nextValues = { ...row.values, ...patch };
    try {
      await tauriApi.upsertDatabaseRow({
        id: row.id,
        databaseId: database.id,
        propertiesJson: JSON.stringify(nextValues),
        sortOrder: row.sortOrder,
      });
      void queryClient.invalidateQueries({ queryKey: ["database-rows", database.id] });
    } catch (err) {
      notmeToast.error({
        title: "Gagal memperbarui sel database",
        description: err instanceof Error ? err.message : "Periksa penyimpanan lokal.",
      });
    }
  };

  const handleUpdateCell = async (rowId: string, propId: string, value: unknown) => {
    await handleUpdateRowValues(rowId, { [propId]: value });
  };

  const handleAddRow = async (
    overrides: Record<string, unknown> = {},
    openModalAfter = false
  ) => {
    const now = Date.now();
    if (!database || creatingRowRef.current || now - lastRowCreateMsRef.current < 350) return;
    creatingRowRef.current = true;
    lastRowCreateMsRef.current = now;
    try {
      const created = await tauriApi.upsertDatabaseRow({
        databaseId: database.id,
        propertiesJson: JSON.stringify({
          done: false,
          title: `Item Baru ${parsedRows.length + 1}`,
          status: "Backlog",
          priority: "Sedang",
          dueDate: getLocalDateString(),
          startDate: getLocalDateString(),
          estimate: 3,
          pic: "Rina",
          ...overrides,
        }),
        sortOrder: parsedRows.length,
      });
      await queryClient.invalidateQueries({ queryKey: ["database-rows", database.id] });
      if (openModalAfter && created?.id) {
        setOpenRowId(created.id);
      }
    } catch (err) {
      notmeToast.error({
        title: "Gagal menambah baris database",
        description: err instanceof Error ? err.message : "Periksa penyimpanan lokal.",
      });
    } finally {
      creatingRowRef.current = false;
    }
  };

  const handleDuplicateRow = async (row: ParsedRow) => {
    if (!database) return;
    try {
      await tauriApi.upsertDatabaseRow({
        databaseId: database.id,
        propertiesJson: JSON.stringify({
          ...row.values,
          title: `${String(row.values.title ?? "Item")} (Salinan)`,
        }),
        sortOrder: parsedRows.length,
      });
      void queryClient.invalidateQueries({ queryKey: ["database-rows", database.id] });
      notmeToast.success({ title: "Baris diduplikat" });
    } catch (err) {
      notmeToast.error({
        title: "Gagal menduplikat baris",
        description: err instanceof Error ? err.message : "Coba ulangi sesaat lagi.",
      });
    }
  };

  const handleSubmitForm = async (values: Record<string, unknown>) => {
    if (!database) return;
    try {
      await tauriApi.upsertDatabaseRow({
        databaseId: database.id,
        propertiesJson: JSON.stringify(values),
        sortOrder: parsedRows.length,
      });
      void queryClient.invalidateQueries({ queryKey: ["database-rows", database.id] });
    } catch (err) {
      notmeToast.error({
        title: "Gagal mengirim form",
        description: err instanceof Error ? err.message : "Periksa penyimpanan lokal.",
      });
    }
  };

  const handleDeleteRow = async (rowId: string) => {
    if (!database) return;
    try {
      await tauriApi.deleteDatabaseRow(rowId);
      if (openRowId === rowId) setOpenRowId(null);
      void queryClient.invalidateQueries({ queryKey: ["database-rows", database.id] });
    } catch (err) {
      notmeToast.error({
        title: "Gagal menghapus baris",
        description: err instanceof Error ? err.message : "Periksa penyimpanan lokal.",
      });
    }
  };

  const handleSaveProperty = async (nextProp: PropertyDef) => {
    if (!database) return;
    const exists = properties.some((p) => p.id === nextProp.id);
    const updatedSchema = exists
      ? properties.map((p) => (p.id === nextProp.id ? nextProp : p))
      : [...properties, nextProp];
    try {
      await tauriApi.updateDatabase({
        id: database.id,
        schemaJson: JSON.stringify(updatedSchema),
      });
      void queryClient.invalidateQueries({ queryKey: ["page-database", page.workspaceId, page.id] });
      notmeToast.success({ title: "Properti disimpan", description: nextProp.name });
    } catch (err) {
      notmeToast.error({
        title: "Gagal menyimpan properti",
        description: err instanceof Error ? err.message : "Periksa skema properti.",
      });
    }
  };

  const handleDeleteProperty = async (propId: string) => {
    if (!database || propId === "title") return;
    const updatedSchema = properties.filter((p) => p.id !== propId);
    try {
      await tauriApi.updateDatabase({
        id: database.id,
        schemaJson: JSON.stringify(updatedSchema),
      });
      void queryClient.invalidateQueries({ queryKey: ["page-database", page.workspaceId, page.id] });
      notmeToast.info({ title: "Properti dihapus" });
    } catch (err) {
      notmeToast.error({
        title: "Gagal menghapus properti",
        description: err instanceof Error ? err.message : "Periksa penyimpanan lokal.",
      });
    }
  };

  const toggleHideProperty = (propId: string) => {
    const cur = new Set(viewConfig.hiddenProps ?? []);
    if (cur.has(propId)) cur.delete(propId);
    else cur.add(propId);
    void handleUpdateConfig({ hiddenProps: Array.from(cur) });
  };

  const selectProps = properties.filter((p) => p.type === "select" || p.type === "tag");
  const filterTargetProp = selectProps.find((p) => p.id === filterPropId) ?? selectProps[0];

  if (dbLoading || rowsLoading) {
    return (
      <div className="flex flex-1 flex-col gap-4 p-10">
        <NotmeSkeleton className="h-9 w-48" />
        <NotmeSkeleton variant="card" className="h-64" />
      </div>
    );
  }

  return (
    <NotmeScrollArea className="h-full flex-1 bg-[var(--notme-bg-app)]">
      <div data-testid="notme-database-view" className="px-8 py-8">
        <h1 className="m-0 mb-3.5 text-[2rem] font-bold tracking-tight text-[var(--notme-text-primary)]">
          {page.title}
        </h1>

        {/* View Switcher & Dynamic Toolbar */}
        <div className="mb-5 flex flex-wrap items-center gap-1.5">
          {VIEW_TABS.map((vt) => {
            const active = activeView === vt.id;
            return (
              <div key={vt.id} className="relative">
                {active && (
                  <motion.span
                    layoutId={`db-view-pill-${layoutId}`}
                    transition={NOTME_TRANSITIONS.fast}
                    className="absolute inset-0 rounded-[8px] bg-[var(--notme-accent-soft)]"
                  />
                )}
                <NotmeButton
                  data-testid={`db-switch-${vt.id}`}
                  variant="ghost"
                  size="sm"
                  className={`relative z-10 h-8 px-2.5 ${
                    active ? "font-medium text-[var(--notme-accent-text)]" : ""
                  }`}
                  leftIcon={vt.icon}
                  onClick={() => setActiveView(vt.id)}
                >
                  {vt.label}
                </NotmeButton>
              </div>
            );
          })}

          <div className="flex-1" />

          {/* Dynamic Filter Popover */}
          <NotmePopover
            trigger={
              <NotmeButton
                variant={filterText || filterValue !== "ALL" ? "subtle" : "secondary"}
                size="sm"
                leftIcon={<Filter className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Filter
              </NotmeButton>
            }
          >
            <div className="flex w-60 flex-col gap-3">
              <NotmeInput
                label="Cari item"
                inputSize="sm"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Ketik judul..."
              />
              {selectProps.length > 0 && (
                <>
                  <NotmeSelect
                    label="Kolom filter"
                    value={filterTargetProp?.id ?? "status"}
                    onValueChange={(id) => {
                      setFilterPropId(id);
                      setFilterValue("ALL");
                    }}
                    options={selectProps.map((p) => ({ value: p.id, label: p.name }))}
                  />
                  <NotmeSelect
                    label="Nilai"
                    value={filterValue}
                    onValueChange={setFilterValue}
                    options={[
                      { value: "ALL", label: "Semua nilai" },
                      ...(filterTargetProp?.options ?? []).map((o) => ({
                        value: o.label,
                        label: o.label,
                      })),
                    ]}
                  />
                </>
              )}
            </div>
          </NotmePopover>

          {/* Dynamic Sort Popover */}
          <NotmePopover
            trigger={
              <NotmeButton
                variant={sorts.length > 0 ? "subtle" : "secondary"}
                size="sm"
                leftIcon={<ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                {sorts.length > 0
                  ? `Sort: ${properties.find((p) => p.id === sorts[0]?.propertyId)?.name ?? sorts[0]?.propertyId} (${sorts[0]?.direction.toUpperCase()})`
                  : "Sort"}
              </NotmeButton>
            }
          >
            <div className="flex w-56 flex-col gap-3">
              <NotmeSelect
                label="Urutkan kolom"
                value={sorts[0]?.propertyId ?? "NONE"}
                onValueChange={(propId) => {
                  if (propId === "NONE") setSorts([]);
                  else setSorts([{ propertyId: propId, direction: sorts[0]?.direction ?? "asc" }]);
                }}
                options={[
                  { value: "NONE", label: "Tanpa urutan" },
                  ...properties.map((p) => ({ value: p.id, label: p.name })),
                ]}
              />
              {sorts.length > 0 && (
                <div className="flex gap-1.5">
                  <NotmeButton
                    variant={sorts[0]?.direction === "asc" ? "subtle" : "secondary"}
                    size="sm"
                    className="flex-1"
                    onClick={() =>
                      setSorts([{ propertyId: sorts[0]!.propertyId, direction: "asc" }])
                    }
                  >
                    Naik (A→Z)
                  </NotmeButton>
                  <NotmeButton
                    variant={sorts[0]?.direction === "desc" ? "subtle" : "secondary"}
                    size="sm"
                    className="flex-1"
                    onClick={() =>
                      setSorts([{ propertyId: sorts[0]!.propertyId, direction: "desc" }])
                    }
                  >
                    Turun (Z→A)
                  </NotmeButton>
                </div>
              )}
            </div>
          </NotmePopover>

          {/* Dynamic Group Popover */}
          <NotmePopover
            trigger={
              <NotmeButton
                variant={groupBy ? "subtle" : "secondary"}
                size="sm"
                leftIcon={<Layers className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                {groupBy
                  ? `Group: ${properties.find((p) => p.id === groupBy)?.name ?? groupBy}`
                  : "Group"}
              </NotmeButton>
            }
          >
            <div className="w-52">
              <NotmeSelect
                label="Kelompokkan menurut"
                value={groupBy ?? "NONE"}
                onValueChange={(v) => setGroupBy(v === "NONE" ? null : v)}
                options={[
                  { value: "NONE", label: "Tidak dikelompokkan" },
                  ...properties
                    .filter((p) => p.type !== "formula" && p.type !== "rollup")
                    .map((p) => ({ value: p.id, label: p.name })),
                ]}
              />
            </div>
          </NotmePopover>

          {/* Properties Manager Popover */}
          <NotmePopover
            trigger={
              <NotmeButton
                data-testid="db-open-prop-editor"
                variant="secondary"
                size="sm"
                leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Properti
              </NotmeButton>
            }
          >
            <div className="flex w-64 flex-col gap-1.5">
              <div className="mb-1 text-[11px] font-semibold tracking-[0.06em] text-[var(--notme-text-muted)]">
                KELOLA &amp; KUSTOMISASI PROPERTI
              </div>
              {properties.map((p) => {
                const isHidden = (viewConfig.hiddenProps ?? []).includes(p.id);
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-1 rounded-[8px] px-1.5 py-1 hover:bg-[var(--notme-bg-subtle)]"
                  >
                    <span className="truncate text-xs font-medium text-[var(--notme-text-primary)]">
                      {p.name}
                    </span>
                    <div className="flex items-center gap-0.5">
                      <NotmeButton
                        variant="ghost"
                        size="icon-sm"
                        className="h-6 w-6"
                        aria-label={`Edit ${p.name}`}
                        onClick={() => {
                          setEditingProperty(p);
                          setPropEditorOpen(true);
                        }}
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                      </NotmeButton>
                      {p.id !== "title" && (
                        <NotmeButton
                          variant="ghost"
                          size="icon-sm"
                          className="h-6 w-6"
                          aria-label={isHidden ? `Tampilkan ${p.name}` : `Sembunyikan ${p.name}`}
                          onClick={() => toggleHideProperty(p.id)}
                        >
                          {isHidden ? (
                            <EyeOff className="h-3 w-3 text-[var(--notme-text-muted)]" aria-hidden="true" />
                          ) : (
                            <Eye className="h-3 w-3 text-[var(--notme-accent)]" aria-hidden="true" />
                          )}
                        </NotmeButton>
                      )}
                    </div>
                  </div>
                );
              })}
              <NotmeButton
                data-testid="db-add-prop-btn"
                variant="primary"
                size="sm"
                className="mt-2 w-full"
                leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => {
                  setEditingProperty(null);
                  setPropEditorOpen(true);
                }}
              >
                Tambah Properti
              </NotmeButton>
            </div>
          </NotmePopover>

          <NotmeButton
            variant="primary"
            size="sm"
            leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={() => void handleAddRow({}, activeView !== "table")}
          >
            New
          </NotmeButton>
        </div>

        {/* Active View Content */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeView}
            variants={pageTransitionVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            {activeView === "table" && (
              <TableView
                properties={properties}
                hiddenProps={viewConfig.hiddenProps}
                rows={visibleRows}
                groupBy={groupBy}
                onUpdateCell={(id, propId, val) => void handleUpdateCell(id, propId, val)}
                onAddRow={() => void handleAddRow()}
                onDeleteRow={(id) => void handleDeleteRow(id)}
                onOpenRow={(row) => setOpenRowId(row.id)}
                onEditProperty={(p) => {
                  setEditingProperty(p);
                  setPropEditorOpen(true);
                }}
                onAddProperty={() => {
                  setEditingProperty(null);
                  setPropEditorOpen(true);
                }}
                onHideProperty={toggleHideProperty}
                onSortByProperty={(propId, direction) => setSorts([{ propertyId: propId, direction }])}
              />
            )}

            {activeView === "board" && (
              <BoardView
                properties={properties}
                rows={visibleRows}
                groupByPropId={groupBy ?? "status"}
                onMoveCard={(rowId, nextStatus) =>
                  void handleUpdateCell(rowId, groupBy ?? "status", nextStatus)
                }
                onAddCard={(status) => void handleAddRow({ [groupBy ?? "status"]: status })}
                onOpenRow={(row) => setOpenRowId(row.id)}
                onDeleteRow={(id) => void handleDeleteRow(id)}
              />
            )}

            {activeView === "list" && (
              <ListView
                properties={properties}
                hiddenProps={viewConfig.hiddenProps}
                rows={visibleRows}
                onUpdateCell={(id, propId, val) => void handleUpdateCell(id, propId, val)}
                onAddRow={() => void handleAddRow()}
                onDeleteRow={(id) => void handleDeleteRow(id)}
                onOpenRow={(row) => setOpenRowId(row.id)}
              />
            )}

            {activeView === "form" && (
              <FormView
                properties={properties}
                config={viewConfig}
                onUpdateConfig={(patch) => void handleUpdateConfig(patch)}
                onAddProperty={() => {
                  setEditingProperty(null);
                  setPropEditorOpen(true);
                }}
                onSubmit={handleSubmitForm}
              />
            )}

            {activeView === "calendar" && (
              <CalendarView
                properties={properties}
                rows={visibleRows}
                config={viewConfig}
                onUpdateConfig={(patch) => void handleUpdateConfig(patch)}
                onAddRowOnDate={(dateStr) =>
                  void handleAddRow(
                    {
                      [viewConfig.calendarDateProp ?? "dueDate"]: dateStr,
                      startDate: dateStr,
                    },
                    true
                  )
                }
                onOpenRow={(row) => setOpenRowId(row.id)}
              />
            )}

            {activeView === "gallery" && (
              <GalleryView
                properties={properties}
                hiddenProps={viewConfig.hiddenProps}
                rows={visibleRows}
                config={viewConfig}
                onUpdateConfig={(patch) => void handleUpdateConfig(patch)}
                onAddRow={() => void handleAddRow({}, true)}
                onOpenRow={(row) => setOpenRowId(row.id)}
              />
            )}

            {activeView === "timeline" && (
              <TimelineView
                properties={properties}
                rows={visibleRows}
                config={viewConfig}
                onUpdateConfig={(patch) => void handleUpdateConfig(patch)}
                onUpdateRowValues={(id, patch) => void handleUpdateRowValues(id, patch)}
                onAddRow={() => void handleAddRow({}, true)}
                onOpenRow={(row) => setOpenRowId(row.id)}
              />
            )}

            {activeView === "chart" && (
              <Suspense fallback={<NotmeSkeleton variant="card" className="h-64" />}>
                <ChartView
                  properties={properties}
                  rows={visibleRows}
                  config={viewConfig}
                  onUpdateConfig={(patch) => void handleUpdateConfig(patch)}
                />
              </Suspense>
            )}
          </motion.div>
        </AnimatePresence>

        <PropertyEditorModal
          open={propEditorOpen}
          onOpenChange={setPropEditorOpen}
          properties={properties}
          editingProperty={editingProperty}
          sampleRow={parsedRows[0]}
          onSaveProperty={(prop) => void handleSaveProperty(prop)}
          onDeleteProperty={(id) => void handleDeleteProperty(id)}
        />

        <DatabaseRowModal
          open={Boolean(activeRow)}
          onOpenChange={(open) => {
            if (!open) setOpenRowId(null);
          }}
          row={activeRow}
          properties={properties}
          onUpdateCell={(id, propId, val) => void handleUpdateCell(id, propId, val)}
          onDuplicateRow={(r) => void handleDuplicateRow(r)}
          onDeleteRow={(id) => void handleDeleteRow(id)}
        />
      </div>
    </NotmeScrollArea>
  );
}
