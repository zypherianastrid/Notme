import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import {
  addEdge,
  Background,
  BackgroundVariant,
  Handle,
  MarkerType,
  Panel,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  ViewportPortal,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import {
  ArrowUpRight,
  Circle,
  Eraser,
  FilePlus2,
  GitFork,
  Maximize2,
  Minus,
  MousePointer2,
  Pencil,
  Plus,
  RotateCcw,
  SquareDashed,
  StickyNote,
  Trash2,
  Undo2,
} from "lucide-react";
import { NotmeBadge, NotmeButton, NotmeInput, NotmeTextarea, notmeToast } from "@/components/ui";
import { tauriApi, toPageSummary } from "@/lib/tauri-api";
import { useWorkspaceStore } from "@/stores";

type NoteTone = "white" | "accent" | "warm";

interface InkStroke {
  d: string;
  color: string;
}

interface CanvasNoteData extends Record<string, unknown> {
  title: string;
  body: string;
  tone: NoteTone;
  onChange: (id: string, title: string, body: string) => void;
  onToneChange?: (id: string, tone: NoteTone) => void;
  onPromoteToPage?: (title: string, body: string) => void;
}

interface CanvasGroupData extends Record<string, unknown> {
  label: string;
  onRename?: (id: string, label: string) => void;
  onResize?: (id: string, width: number, height: number) => void;
}

interface CanvasShapeData extends Record<string, unknown> {
  label: string;
  shape: "pill" | "box";
  onRename?: (id: string, label: string) => void;
  onToggleShape?: (id: string) => void;
}

function CanvasNoteNode({ id, data, selected }: NodeProps<Node<CanvasNoteData>>) {
  const [editing, setEditing] = useState(false);

  const bgClass =
    data.tone === "accent"
      ? "bg-[var(--notme-accent-tint)] border-[var(--notme-accent-border)]"
      : data.tone === "warm"
        ? "bg-[var(--notme-warning-bg)] border-[var(--notme-warning-text)]/25"
        : "bg-[var(--notme-bg-elevated)] border-[var(--notme-border)]";

  return (
    <div
      data-testid={`canvas-note-${id}`}
      onDoubleClick={() => setEditing(true)}
      className={`w-[264px] rounded-[12px] border p-4 shadow-[var(--notme-shadow-sm)] transition-shadow ${bgClass} ${
        selected ? "!border-2 !border-[var(--notme-accent)]" : ""
      }`}
    >
      <Handle type="target" position={Position.Left} className="!h-2.5 !w-2.5 !bg-[var(--notme-accent)]" />
      {editing ? (
        <div className="flex flex-col gap-2">
          <NotmeInput
            inputSize="sm"
            value={data.title}
            onChange={(e) => data.onChange(id, e.target.value, data.body)}
          />
          <NotmeTextarea
            rows={2}
            value={data.body}
            onChange={(e) => data.onChange(id, data.title, e.target.value)}
            onBlur={() => setEditing(false)}
          />
        </div>
      ) : (
        <>
          <div className="font-semibold text-[var(--notme-text-primary)]">{data.title}</div>
          <div className="mt-1.5 text-xs leading-relaxed text-[var(--notme-text-muted)]">
            {data.body}
          </div>
        </>
      )}

      {selected && !editing && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-1 border-t border-[var(--notme-border)]/70 pt-2">
          <div className="flex items-center gap-1">
            {(["white", "accent", "warm"] as const).map((t) => (
              <NotmeButton
                key={t}
                variant={data.tone === t ? "subtle" : "ghost"}
                size="sm"
                className="h-5 px-1.5 text-[10px]"
                onClick={(e) => {
                  e.stopPropagation();
                  data.onToneChange?.(id, t);
                }}
              >
                {t === "white" ? "Polos" : t === "accent" ? "Aksen" : "Sorot"}
              </NotmeButton>
            ))}
          </div>
          {data.onPromoteToPage && (
            <NotmeButton
              variant="ghost"
              size="sm"
              className="h-5 px-1.5 text-[10px] text-[var(--notme-accent-text)]"
              leftIcon={<FilePlus2 className="h-3 w-3" aria-hidden="true" />}
              onClick={(e) => {
                e.stopPropagation();
                data.onPromoteToPage?.(data.title, data.body);
              }}
            >
              Jadi Halaman
            </NotmeButton>
          )}
        </div>
      )}

      <Handle type="source" position={Position.Right} className="!h-2.5 !w-2.5 !bg-[var(--notme-accent)]" />
    </div>
  );
}

function CanvasGroupNode({ id, data, selected, width, height }: NodeProps<Node<CanvasGroupData>>) {
  const [editing, setEditing] = useState(false);

  const onResizePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    const startX = e.clientX;
    const startY = e.clientY;
    const startW = width ?? 320;
    const startH = height ?? 220;

    const onMove = (ev: globalThis.PointerEvent) => {
      const nextW = Math.max(220, Math.round(startW + (ev.clientX - startX)));
      const nextH = Math.max(150, Math.round(startH + (ev.clientY - startY)));
      data.onResize?.(id, nextW, nextH);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  return (
    <div
      data-testid={`canvas-group-${id}`}
      onDoubleClick={() => setEditing(true)}
      className={`relative h-full w-full min-h-[150px] min-w-[220px] rounded-[16px] border-2 border-dashed bg-[var(--notme-accent-tint)]/25 p-3 ${
        selected ? "border-[var(--notme-accent)]" : "border-[var(--notme-border-strong)]"
      }`}
    >
      {editing ? (
        <NotmeInput
          inputSize="sm"
          value={data.label}
          onChange={(e) => data.onRename?.(id, e.target.value)}
          onBlur={() => setEditing(false)}
          onKeyDown={(e) => {
            if (e.key === "Enter") setEditing(false);
          }}
          className="max-w-[200px]"
        />
      ) : (
        <span className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--notme-text-muted)]">
          {data.label}
        </span>
      )}

      <div
        role="separator"
        aria-label="Ubah ukuran grup"
        onPointerDown={onResizePointerDown}
        className="nodrag nopan absolute bottom-1.5 right-1.5 h-3.5 w-3.5 cursor-nwse-resize rounded-sm border-b-2 border-r-2 border-[var(--notme-accent)] opacity-70 hover:opacity-100"
      />
    </div>
  );
}

function CanvasShapeNode({ id, data, selected }: NodeProps<Node<CanvasShapeData>>) {
  const [editing, setEditing] = useState(false);

  return (
    <div
      data-testid={`canvas-shape-${id}`}
      onDoubleClick={() => setEditing(true)}
      className={`flex min-w-[150px] flex-col items-center justify-center gap-1 border-2 border-[var(--notme-accent)] bg-[var(--notme-accent-soft)] px-4 py-3 text-center text-xs font-semibold text-[var(--notme-accent-text)] shadow-[var(--notme-shadow-sm)] ${
        data.shape === "pill" ? "rounded-full" : "rounded-[12px]"
      } ${selected ? "ring-2 ring-[var(--notme-accent-ring)]" : ""}`}
    >
      <Handle type="target" position={Position.Left} className="!h-2.5 !w-2.5 !bg-[var(--notme-accent)]" />
      {editing ? (
        <NotmeInput
          inputSize="sm"
          value={data.label}
          onChange={(e) => data.onRename?.(id, e.target.value)}
          onBlur={() => setEditing(false)}
          onKeyDown={(e) => {
            if (e.key === "Enter") setEditing(false);
          }}
          className="h-6 w-28 text-center text-xs"
        />
      ) : (
        <span>{data.label}</span>
      )}

      {selected && !editing && (
        <NotmeButton
          variant="ghost"
          size="sm"
          className="h-5 px-1.5 text-[10px]"
          onClick={(e) => {
            e.stopPropagation();
            data.onToggleShape?.(id);
          }}
        >
          {data.shape === "pill" ? "Ubah Kotak" : "Ubah Pil"}
        </NotmeButton>
      )}
      <Handle type="source" position={Position.Right} className="!h-2.5 !w-2.5 !bg-[var(--notme-accent)]" />
    </div>
  );
}

const nodeTypes = {
  canvasNote: CanvasNoteNode,
  canvasGroup: CanvasGroupNode,
  canvasShape: CanvasShapeNode,
};

const CANVAS_STORAGE_KEY = "notme_edgeless_canvas_v2";
const BRUSH_COLORS = [
  { label: "Indigo", hex: "#4F46E5" },
  { label: "Teal", hex: "#0F766E" },
  { label: "Rose", hex: "#BE185D" },
  { label: "Amber", hex: "#D97706" },
];

function createDefaultNodes(
  onChange: CanvasNoteData["onChange"],
  onToneChange: CanvasNoteData["onToneChange"],
  onPromoteToPage: CanvasNoteData["onPromoteToPage"]
): Node[] {
  return [
    {
      id: "c1",
      type: "canvasNote",
      position: { x: 80, y: 120 },
      data: {
        title: "Ide Utama",
        body: "Notme: workspace local-first yang terasa instan.",
        tone: "white",
        onChange,
        onToneChange,
        onPromoteToPage,
      },
    },
    {
      id: "c2",
      type: "canvasNote",
      position: { x: 420, y: 240 },
      data: {
        title: "Backend Rust",
        body: "SQLite + FTS5",
        tone: "accent",
        onChange,
        onToneChange,
        onPromoteToPage,
      },
    },
    {
      id: "c3",
      type: "canvasNote",
      position: { x: 480, y: 60 },
      data: {
        title: "Riset kompetitor",
        body: "3 catatan tertaut",
        tone: "warm",
        onChange,
        onToneChange,
        onPromoteToPage,
      },
    },
    {
      id: "c4",
      type: "canvasNote",
      position: { x: 740, y: 380 },
      data: {
        title: "Rilis Beta",
        body: "Siap distribusi x64",
        tone: "white",
        onChange,
        onToneChange,
        onPromoteToPage,
      },
    },
  ];
}

const DEFAULT_EDGES: Edge[] = [
  {
    id: "e1-2",
    source: "c1",
    target: "c2",
    style: { stroke: "var(--notme-accent)", strokeWidth: 2 },
    markerEnd: { type: MarkerType.ArrowClosed, color: "var(--notme-accent)" },
  },
  {
    id: "e1-3",
    source: "c1",
    target: "c3",
    style: { stroke: "var(--notme-accent)", strokeWidth: 2 },
    markerEnd: { type: MarkerType.ArrowClosed, color: "var(--notme-accent)" },
  },
  {
    id: "e2-4",
    source: "c2",
    target: "c4",
    style: { stroke: "var(--notme-accent)", strokeWidth: 2 },
    markerEnd: { type: MarkerType.ArrowClosed, color: "var(--notme-accent)" },
  },
];

function InfiniteCanvasInner() {
  const { zoomIn, zoomOut, fitView, getZoom, screenToFlowPosition } = useReactFlow();
  const { activeWorkspaceId, upsertPageSummary, openPageInTab } = useWorkspaceStore();
  const [zoomPct, setZoomPct] = useState(100);
  const [tool, setTool] = useState<"select" | "connect" | "draw">("select");
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [brushColor, setBrushColor] = useState<string>(BRUSH_COLORS[0]!.hex);
  const [strokes, setStrokes] = useState<InkStroke[]>([]);
  const [activeStroke, setActiveStroke] = useState<InkStroke | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<Edge | null>(null);
  const [hasSelection, setHasSelection] = useState(false);

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(DEFAULT_EDGES);

  const handleNodeTextChange = useCallback(
    (id: string, title: string, body: string) => {
      setNodes((nds) =>
        nds.map((n) => (n.id === id ? { ...n, data: { ...n.data, title, body } } : n))
      );
    },
    [setNodes]
  );

  const handleToneChange = useCallback(
    (id: string, tone: NoteTone) => {
      setNodes((nds) =>
        nds.map((n) => (n.id === id ? { ...n, data: { ...n.data, tone } } : n))
      );
    },
    [setNodes]
  );

  const handleGroupRename = useCallback(
    (id: string, label: string) => {
      setNodes((nds) =>
        nds.map((n) => (n.id === id ? { ...n, data: { ...n.data, label } } : n))
      );
    },
    [setNodes]
  );

  const handleGroupResize = useCallback(
    (id: string, width: number, height: number) => {
      setNodes((nds) =>
        nds.map((n) =>
          n.id === id ? { ...n, style: { ...(n.style ?? {}), width, height } } : n
        )
      );
    },
    [setNodes]
  );

  const handleShapeToggle = useCallback(
    (id: string) => {
      setNodes((nds) =>
        nds.map((n) =>
          n.id === id
            ? {
                ...n,
                data: {
                  ...n.data,
                  shape: n.data.shape === "pill" ? "box" : "pill",
                },
              }
            : n
        )
      );
    },
    [setNodes]
  );

  const promoteCardToPage = useCallback(
    async (title: string, body: string) => {
      if (!activeWorkspaceId) return;
      const created = await tauriApi.createPage({
        workspaceId: activeWorkspaceId,
        title: title.trim() || "Kartu Kanvas",
        icon: "file-text",
      });
      await tauriApi.updatePage({
        id: created.id,
        plainText: body,
        contentJson: JSON.stringify({
          type: "doc",
          content: [{ type: "paragraph", content: body ? [{ type: "text", text: body }] : [] }],
        }),
      });
      upsertPageSummary(toPageSummary(created));
      openPageInTab(created.id, created.title, true);
      notmeToast.success({ title: `"${created.title}" dijadikan halaman` });
    },
    [activeWorkspaceId, openPageInTab, upsertPageSummary]
  );

  const attachHandlers = useCallback(
    (rawNodes: Node[]): Node[] =>
      rawNodes.map((n) => {
        if (n.type === "canvasGroup") {
          return {
            ...n,
            data: {
              ...n.data,
              onRename: handleGroupRename,
              onResize: handleGroupResize,
            },
          };
        }
        if (n.type === "canvasShape") {
          return {
            ...n,
            data: {
              ...n.data,
              onRename: handleGroupRename,
              onToggleShape: handleShapeToggle,
            },
          };
        }
        return {
          ...n,
          data: {
            ...n.data,
            onChange: handleNodeTextChange,
            onToneChange: handleToneChange,
            onPromoteToPage: (title: string, body: string) => void promoteCardToPage(title, body),
          },
        };
      }),
    [handleGroupRename, handleGroupResize, handleNodeTextChange, handleShapeToggle, handleToneChange, promoteCardToPage]
  );

  const canvasHydratedRef = useRef(false);

  // Hydrate persisted canvas from SQLite kv_store (and localStorage mirror) per workspace
  useEffect(() => {
    let active = true;
    canvasHydratedRef.current = false;
    const scope = activeWorkspaceId ?? "global";
    const storageKey = `${CANVAS_STORAGE_KEY}:${scope}`;

    const applySerialized = (raw: string | null): boolean => {
      if (!raw) return false;
      try {
        const parsed = JSON.parse(raw) as {
          nodes?: Node[];
          edges?: Edge[];
          strokes?: InkStroke[];
        };
        if (Array.isArray(parsed.nodes) && parsed.nodes.length > 0) {
          setNodes(attachHandlers(parsed.nodes));
          if (Array.isArray(parsed.edges)) setEdges(parsed.edges);
          if (Array.isArray(parsed.strokes)) setStrokes(parsed.strokes);
          return true;
        }
      } catch {
        // ignore corrupted cache
      }
      return false;
    };

    const localSaved =
      localStorage.getItem(storageKey) ??
      localStorage.getItem(CANVAS_STORAGE_KEY) ??
      localStorage.getItem("notme_edgeless_canvas_v1");

    const loadedLocal = applySerialized(localSaved);
    if (!loadedLocal) {
      setNodes(createDefaultNodes(handleNodeTextChange, handleToneChange, promoteCardToPage));
      setEdges(DEFAULT_EDGES);
      setStrokes([]);
    }

    void tauriApi.getKv(scope, "canvas_state").then((remoteRaw) => {
      if (!active) return;
      if (remoteRaw && applySerialized(remoteRaw)) {
        try {
          localStorage.setItem(storageKey, remoteRaw);
        } catch {
          // ignore
        }
      }
      canvasHydratedRef.current = true;
    });

    return () => {
      active = false;
    };
  }, [activeWorkspaceId, attachHandlers, handleNodeTextChange, handleToneChange, promoteCardToPage, setEdges, setNodes]);

  // Persist nodes, edges, and flow-space strokes per workspace
  useEffect(() => {
    if (nodes.length === 0 || !canvasHydratedRef.current) return;
    const scope = activeWorkspaceId ?? "global";
    const storageKey = `${CANVAS_STORAGE_KEY}:${scope}`;
    const timer = setTimeout(() => {
      try {
        const cleanNodes = nodes.map(({ data, ...rest }) => {
          const {
            onChange: _c,
            onToneChange: _t,
            onPromoteToPage: _p,
            onRename: _r,
            onResize: _rs,
            onToggleShape: _ts,
            ...plainData
          } = data as Record<string, unknown>;
          return { ...rest, data: plainData };
        });
        const serialized = JSON.stringify({ nodes: cleanNodes, edges, strokes });
        localStorage.setItem(storageKey, serialized);
        void tauriApi.setKv(scope, "canvas_state", serialized);
      } catch {
        // ignore quota exceeded
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [activeWorkspaceId, nodes, edges, strokes]);

  const onConnect = useCallback(
    (params: Connection) =>
      setEdges((eds) =>
        addEdge(
          {
            ...params,
            style: { stroke: "var(--notme-accent)", strokeWidth: 2 },
            markerEnd: { type: MarkerType.ArrowClosed, color: "var(--notme-accent)" },
          },
          eds
        )
      ),
    [setEdges]
  );

  const handleNodeClick = (_evt: unknown, clicked: Node) => {
    if (tool !== "connect") return;
    if (!connectSourceId) {
      setConnectSourceId(clicked.id);
      return;
    }
    if (connectSourceId === clicked.id) {
      setConnectSourceId(null);
      return;
    }
    setEdges((eds) =>
      addEdge(
        {
          id: `e-${connectSourceId}-${clicked.id}-${Date.now()}`,
          source: connectSourceId,
          target: clicked.id,
          style: { stroke: "var(--notme-accent)", strokeWidth: 2 },
          markerEnd: { type: MarkerType.ArrowClosed, color: "var(--notme-accent)" },
        },
        eds
      )
    );
    setConnectSourceId(null);
    notmeToast.success({ title: "Panah penghubung dibuat" });
  };

  const addNoteCard = () => {
    const id = `note-${Date.now()}`;
    setNodes((nds) => [
      ...nds,
      {
        id,
        type: "canvasNote",
        position: { x: 220 + (nds.length % 4) * 50, y: 140 + (nds.length % 3) * 40 },
        data: {
          title: `Kartu Ide ${nds.length + 1}`,
          body: "Klik dua kali untuk menyunting.",
          tone: "white",
          onChange: handleNodeTextChange,
          onToneChange: handleToneChange,
          onPromoteToPage: (title: string, body: string) => void promoteCardToPage(title, body),
        },
      },
    ]);
  };

  const addGroup = () => {
    const id = `grp-${Date.now()}`;
    setNodes((nds) => [
      {
        id,
        type: "canvasGroup",
        position: { x: 140, y: 80 },
        style: { width: 320, height: 220, zIndex: -1 },
        data: {
          label: "Kelompok Ide",
          onRename: handleGroupRename,
          onResize: handleGroupResize,
        },
      },
      ...nds,
    ]);
  };

  const addShape = () => {
    const id = `shape-${Date.now()}`;
    setNodes((nds) => [
      ...nds,
      {
        id,
        type: "canvasShape",
        position: { x: 260 + (nds.length % 3) * 60, y: 200 + (nds.length % 3) * 40 },
        data: {
          label: `Simpul ${nds.length + 1}`,
          shape: nds.length % 2 === 0 ? "pill" : "box",
          onRename: handleGroupRename,
          onToggleShape: handleShapeToggle,
        },
      },
    ]);
  };

  const addMindmapBranch = () => {
    const anchor = nodes.find((n) => n.selected) ?? nodes[0];
    const id = `mm-${Date.now()}`;
    const basePos = anchor?.position ?? { x: 160, y: 160 };
    const newNode: Node = {
      id,
      type: "canvasNote",
      position: { x: basePos.x + 280, y: basePos.y + ((nodes.length % 3) - 1) * 110 },
      data: {
        title: "Cabang Mindmap",
        body: "Gagasan turunan terhubung.",
        tone: "accent",
        onChange: handleNodeTextChange,
        onToneChange: handleToneChange,
        onPromoteToPage: (title: string, body: string) => void promoteCardToPage(title, body),
      },
    };
    setNodes((nds) => [...nds, newNode]);
    if (anchor) {
      setEdges((eds) =>
        addEdge(
          {
            id: `e-mm-${anchor.id}-${id}`,
            source: anchor.id,
            target: id,
            style: { stroke: "var(--notme-accent)", strokeWidth: 2 },
            markerEnd: { type: MarkerType.ArrowClosed, color: "var(--notme-accent)" },
          },
          eds
        )
      );
    }
  };

  const deleteSelected = () => {
    const selNodeIds = new Set(nodes.filter((n) => n.selected).map((n) => n.id));
    setNodes((nds) => nds.filter((n) => !n.selected));
    setEdges((eds) =>
      eds.filter((e) => !e.selected && !selNodeIds.has(e.source) && !selNodeIds.has(e.target))
    );
    setSelectedEdge(null);
    setHasSelection(false);
  };

  const resetCanvas = () => {
    setNodes(createDefaultNodes(handleNodeTextChange, handleToneChange, promoteCardToPage));
    setEdges(DEFAULT_EDGES);
    setStrokes([]);
    localStorage.removeItem(CANVAS_STORAGE_KEY);
    setTimeout(() => void fitView({ padding: 0.2 }), 60);
    notmeToast.info({ title: "Kanvas dikembalikan ke templat awal" });
  };

  // Flow-space freehand drawing pointer handlers
  const onDrawPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (tool !== "draw") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = screenToFlowPosition({ x: e.clientX, y: e.clientY });
    setActiveStroke({ d: `M ${Math.round(pt.x)} ${Math.round(pt.y)}`, color: brushColor });
  };

  const onDrawPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (tool !== "draw" || !activeStroke) return;
    const pt = screenToFlowPosition({ x: e.clientX, y: e.clientY });
    setActiveStroke((prev) =>
      prev ? { ...prev, d: `${prev.d} L ${Math.round(pt.x)} ${Math.round(pt.y)}` } : null
    );
  };

  const onDrawPointerUp = () => {
    if (activeStroke) {
      setStrokes((prev) => [...prev, activeStroke]);
      setActiveStroke(null);
    }
  };

  return (
    <div data-testid="notme-infinite-canvas" className="relative h-full w-full bg-[var(--notme-bg-subtle)]">
      {tool === "draw" && (
        <div
          data-testid="canvas-draw-capture"
          onPointerDown={onDrawPointerDown}
          onPointerMove={onDrawPointerMove}
          onPointerUp={onDrawPointerUp}
          className="absolute inset-0 z-10 cursor-crosshair"
        />
      )}

      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeClick={handleNodeClick}
        onSelectionChange={({ nodes: sNodes, edges: sEdges }) => {
          setSelectedEdge(sEdges[0] ?? null);
          setHasSelection(sNodes.length > 0 || sEdges.length > 0);
        }}
        onMoveEnd={() => setZoomPct(Math.round(getZoom() * 100))}
        fitView
      >
        <Background variant={BackgroundVariant.Dots} gap={24} size={1.2} />

        {/* Flow-space strokes zoom & pan cleanly in lockstep with nodes */}
        <ViewportPortal>
          <svg
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: 1,
              height: 1,
              overflow: "visible",
              pointerEvents: "none",
            }}
          >
            {strokes.map((s, i) => (
              <path
                key={i}
                d={s.d}
                fill="none"
                stroke={s.color}
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
            {activeStroke && (
              <path
                d={activeStroke.d}
                fill="none"
                stroke={activeStroke.color}
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </svg>
        </ViewportPortal>

        {tool === "connect" && (
          <Panel position="top-center">
            <div className="rounded-full border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] px-3.5 py-1.5 text-xs font-medium text-[var(--notme-text-primary)] shadow-[var(--notme-shadow-sm)]">
              {connectSourceId
                ? "Klik simpul tujuan untuk membuat panah..."
                : "Mode Panah aktif: klik simpul asal lalu klik simpul tujuan"}
            </div>
          </Panel>
        )}

        {selectedEdge && (
          <Panel position="top-right">
            <div className="flex items-center gap-2 rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] p-2 shadow-[var(--notme-shadow-sm)]">
              <NotmeBadge variant="accent">Label Panah</NotmeBadge>
              <div className="w-40">
                <NotmeInput
                  inputSize="sm"
                  value={String(selectedEdge.label ?? "")}
                  placeholder="Tulis keterangan panah..."
                  onChange={(e) => {
                    const label = e.target.value;
                    setEdges((eds) =>
                      eds.map((ed) => (ed.id === selectedEdge.id ? { ...ed, label } : ed))
                    );
                    setSelectedEdge((prev) => (prev ? { ...prev, label } : null));
                  }}
                />
              </div>
            </div>
          </Panel>
        )}

        {/* Bottom Floating Toolbar */}
        <Panel position="bottom-center">
          <div className="mb-3 flex flex-wrap items-center gap-1 rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] p-1.5 shadow-[var(--notme-shadow-md)]">
            <NotmeButton
              variant={tool === "select" ? "subtle" : "ghost"}
              size="icon-sm"
              aria-label="Select"
              onClick={() => {
                setTool("select");
                setConnectSourceId(null);
              }}
            >
              <MousePointer2 className="h-4 w-4" aria-hidden="true" />
            </NotmeButton>

            <NotmeButton
              data-testid="canvas-add-note-btn"
              variant="ghost"
              size="icon-sm"
              aria-label="Note card"
              onClick={addNoteCard}
            >
              <StickyNote className="h-4 w-4" aria-hidden="true" />
            </NotmeButton>

            <NotmeButton
              data-testid="canvas-connect-tool-btn"
              variant={tool === "connect" ? "subtle" : "ghost"}
              size="icon-sm"
              aria-label="Arrow"
              onClick={() => {
                setConnectSourceId(null);
                setTool((t) => (t === "connect" ? "select" : "connect"));
              }}
            >
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </NotmeButton>

            <NotmeButton
              data-testid="canvas-add-group-btn"
              variant="ghost"
              size="icon-sm"
              aria-label="Group"
              onClick={addGroup}
            >
              <SquareDashed className="h-4 w-4" aria-hidden="true" />
            </NotmeButton>

            <NotmeButton
              data-testid="canvas-add-shape-btn"
              variant="ghost"
              size="icon-sm"
              aria-label="Shape"
              onClick={addShape}
            >
              <Circle className="h-4 w-4" aria-hidden="true" />
            </NotmeButton>

            <NotmeButton
              data-testid="canvas-add-mindmap-btn"
              variant="ghost"
              size="icon-sm"
              aria-label="Mindmap branch"
              onClick={addMindmapBranch}
            >
              <GitFork className="h-4 w-4" aria-hidden="true" />
            </NotmeButton>

            <NotmeButton
              data-testid="canvas-draw-btn"
              variant={tool === "draw" ? "subtle" : "ghost"}
              size="icon-sm"
              aria-label="Freehand Brush"
              onClick={() => setTool((t) => (t === "draw" ? "select" : "draw"))}
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
            </NotmeButton>

            {tool === "draw" && (
              <div className="mx-1 flex items-center gap-1 border-l border-[var(--notme-border)] pl-1.5">
                {BRUSH_COLORS.map((c) => (
                  <NotmeButton
                    key={c.hex}
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Tinta ${c.label}`}
                    className={`h-5 w-5 rounded-full p-0 ${
                      brushColor === c.hex ? "ring-2 ring-[var(--notme-text-primary)] ring-offset-1" : ""
                    }`}
                    style={{ backgroundColor: c.hex }}
                    onClick={() => setBrushColor(c.hex)}
                  />
                ))}
              </div>
            )}

            {strokes.length > 0 && (
              <>
                <NotmeButton
                  data-testid="canvas-undo-ink-btn"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Urungkan coretan terakhir"
                  onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                >
                  <Undo2 className="h-4 w-4" aria-hidden="true" />
                </NotmeButton>
                <NotmeButton
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Bersihkan coretan"
                  onClick={() => setStrokes([])}
                >
                  <Eraser className="h-4 w-4" aria-hidden="true" />
                </NotmeButton>
              </>
            )}

            {hasSelection && (
              <NotmeButton
                data-testid="canvas-delete-selected-btn"
                variant="danger"
                size="icon-sm"
                aria-label="Hapus item terpilih"
                onClick={deleteSelected}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </NotmeButton>
            )}

            <span className="mx-1 h-4 w-px bg-[var(--notme-border)]" aria-hidden="true" />

            <NotmeButton
              variant="ghost"
              size="icon-sm"
              aria-label="Zoom out"
              onClick={() => {
                void zoomOut();
                setTimeout(() => setZoomPct(Math.round(getZoom() * 100)), 150);
              }}
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </NotmeButton>

            <span className="min-w-[44px] text-center text-xs text-[var(--notme-text-muted)]">
              {zoomPct}%
            </span>

            <NotmeButton
              variant="ghost"
              size="icon-sm"
              aria-label="Zoom in"
              onClick={() => {
                void zoomIn();
                setTimeout(() => setZoomPct(Math.round(getZoom() * 100)), 150);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </NotmeButton>

            <NotmeButton
              variant="ghost"
              size="icon-sm"
              aria-label="Fit view"
              onClick={() => {
                void fitView();
                setTimeout(() => setZoomPct(Math.round(getZoom() * 100)), 150);
              }}
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            </NotmeButton>

            <NotmeButton
              data-testid="canvas-reset-btn"
              variant="ghost"
              size="icon-sm"
              aria-label="Reset kanvas"
              onClick={resetCanvas}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </NotmeButton>
          </div>
        </Panel>
      </ReactFlow>
    </div>
  );
}

export function InfiniteCanvasView() {
  return (
    <ReactFlowProvider>
      <InfiniteCanvasInner />
    </ReactFlowProvider>
  );
}
