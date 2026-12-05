import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Panel,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import {
  FilePlus2,
  FileText,
  Filter,
  GitBranch,
  LayoutGrid,
  Link2Off,
  Search,
  Sparkles,
} from "lucide-react";
import { NotmeBadge, NotmeButton, NotmeInput, notmeToast } from "@/components/ui";
import { tauriApi, toPageSummary, type PageLink, type PageSummary } from "@/lib/tauri-api";
import { removeWikiLinkFromDocJson, upsertWikiLinkInDocJson } from "@/lib/tiptap-links";
import { useWorkspaceStore } from "@/stores";

const EMPTY_LINKS: PageLink[] = [];

interface GraphNodeData extends Record<string, unknown> {
  pageId: string;
  title: string;
  connections: number;
  isFavorite: boolean;
  onOpen: (pageId: string, title: string) => void;
}

function GraphPageNode({ data, selected }: NodeProps<Node<GraphNodeData>>) {
  return (
    <div
      data-testid={`graph-node-${data.pageId}`}
      className={`min-w-[165px] rounded-[12px] border bg-[var(--notme-bg-elevated)] px-3 py-2.5 shadow-[var(--notme-shadow-sm)] transition-shadow ${
        selected
          ? "border-2 border-[var(--notme-accent)] ring-2 ring-[var(--notme-accent-soft)]"
          : "border-[var(--notme-border)]"
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!h-2.5 !w-2.5 !border-2 !border-[var(--notme-bg-elevated)] !bg-[var(--notme-accent)]"
      />
      <div className="flex items-center gap-2">
        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--notme-accent)]" />
        <NotmeButton
          variant="ghost"
          size="sm"
          className="h-6 flex-1 justify-start px-1 text-xs font-semibold text-[var(--notme-text-primary)]"
          leftIcon={<FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
          onDoubleClick={() => data.onOpen(data.pageId, data.title)}
          onClick={(e) => {
            if (e.detail >= 2) {
              data.onOpen(data.pageId, data.title);
            }
          }}
        >
          <span className="max-w-[150px] truncate">{data.title}</span>
        </NotmeButton>
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-[var(--notme-text-muted)]">
        <span>{data.connections} tautan</span>
        <div className="flex items-center gap-1">
          {data.isFavorite && <NotmeBadge variant="accent">Favorit</NotmeBadge>}
          <NotmeButton
            variant="ghost"
            size="sm"
            className="h-5 px-1.5 text-[10px] text-[var(--notme-accent-text)]"
            onClick={() => data.onOpen(data.pageId, data.title)}
          >
            Buka
          </NotmeButton>
        </div>
      </div>
      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-2.5 !w-2.5 !border-2 !border-[var(--notme-bg-elevated)] !bg-[var(--notme-accent)]"
      />
    </div>
  );
}

const nodeTypes = { graphPage: GraphPageNode };

function loadSavedPositions(workspaceId: string | null): Record<string, { x: number; y: number }> {
  if (!workspaceId) return {};
  try {
    const raw = localStorage.getItem(`notme_graph_pos_${workspaceId}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, { x: number; y: number }>;
      if (parsed && typeof parsed === "object") return parsed;
    }
  } catch {
    // ignore corrupted cache
  }
  return {};
}

function savePositions(
  workspaceId: string | null,
  pos: Record<string, { x: number; y: number }>
) {
  if (!workspaceId) return;
  try {
    const serialized = JSON.stringify(pos);
    localStorage.setItem(`notme_graph_pos_${workspaceId}`, serialized);
    void tauriApi.setKv(workspaceId, "graph_positions", serialized);
  } catch {
    // ignore quota errors
  }
}

function computeLayout(
  visiblePages: PageSummary[],
  mode: "radial" | "tree"
): Record<string, { x: number; y: number }> {
  const result: Record<string, { x: number; y: number }> = {};
  if (mode === "tree") {
    const childrenByParent = new Map<string, PageSummary[]>();
    const roots: PageSummary[] = [];
    for (const p of visiblePages) {
      if (p.parentId && visiblePages.some((parent) => parent.id === p.parentId)) {
        const list = childrenByParent.get(p.parentId) ?? [];
        list.push(p);
        childrenByParent.set(p.parentId, list);
      } else {
        roots.push(p);
      }
    }
    let col = 0;
    const place = (p: PageSummary, depth: number) => {
      const kids = childrenByParent.get(p.id) ?? [];
      if (kids.length === 0) {
        result[p.id] = { x: 80 + col * 220, y: 80 + depth * 150 };
        col += 1;
        return;
      }
      const startCol = col;
      for (const k of kids) place(k, depth + 1);
      const midCol = (startCol + col - 1) / 2;
      result[p.id] = { x: 80 + midCol * 220, y: 80 + depth * 150 };
    };
    for (const r of roots) place(r, 0);
    return result;
  }

  const centerX = 460;
  const centerY = 300;
  const radius = Math.max(190, visiblePages.length * 42);
  visiblePages.forEach((p, idx) => {
    if (idx === 0) {
      result[p.id] = { x: centerX - 85, y: centerY - 45 };
      return;
    }
    const angle = ((idx - 1) / Math.max(1, visiblePages.length - 1)) * Math.PI * 2;
    result[p.id] = {
      x: Math.round(centerX + Math.cos(angle) * radius - 85),
      y: Math.round(centerY + Math.sin(angle) * (radius * 0.72) - 45),
    };
  });
  return result;
}

function KnowledgeGraphInner() {
  const queryClient = useQueryClient();
  const { fitView } = useReactFlow();
  const { activeWorkspaceId, pages, openPageInTab, upsertPageSummary } = useWorkspaceStore();
  const [filter, setFilter] = useState("");
  const [onlyConnected, setOnlyConnected] = useState(false);
  const [layoutMode, setLayoutMode] = useState<"radial" | "tree">("radial");
  const [savedPositions, setSavedPositions] = useState<Record<string, { x: number; y: number }>>(
    () => loadSavedPositions(activeWorkspaceId)
  );
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [selectedPageId, setSelectedPageId] = useState<string | null>(null);

  useEffect(() => {
    setSavedPositions(loadSavedPositions(activeWorkspaceId));
    if (!activeWorkspaceId) return;
    let active = true;
    void tauriApi.getKv(activeWorkspaceId, "graph_positions").then((raw) => {
      if (!active || !raw) return;
      try {
        const parsed = JSON.parse(raw) as Record<string, { x: number; y: number }>;
        if (parsed && typeof parsed === "object") {
          setSavedPositions(parsed);
          localStorage.setItem(`notme_graph_pos_${activeWorkspaceId}`, raw);
        }
      } catch {
        // ignore invalid kv json
      }
    });
    return () => {
      active = false;
    };
  }, [activeWorkspaceId]);

  const { data: links = EMPTY_LINKS } = useQuery({
    queryKey: ["workspace-links", activeWorkspaceId],
    queryFn: () =>
      activeWorkspaceId ? tauriApi.listWorkspaceLinks(activeWorkspaceId) : Promise.resolve([]),
    enabled: Boolean(activeWorkspaceId),
  });

  const { computedNodes, computedEdges } = useMemo(() => {
    const connCount = new Map<string, number>();
    const edgeList: Edge[] = [];
    const q = filter.trim().toLowerCase();

    const filteredIds = new Set(
      (q ? pages.filter((p) => p.title.toLowerCase().includes(q)) : pages).map((p) => p.id)
    );

    for (const link of links) {
      if (!filteredIds.has(link.sourcePageId) || !filteredIds.has(link.targetPageId)) continue;
      connCount.set(link.sourcePageId, (connCount.get(link.sourcePageId) ?? 0) + 1);
      connCount.set(link.targetPageId, (connCount.get(link.targetPageId) ?? 0) + 1);
      edgeList.push({
        id: `link:${link.sourcePageId}:${link.targetPageId}`,
        source: link.sourcePageId,
        target: link.targetPageId,
        animated: true,
        label: link.linkText || undefined,
        style: { stroke: "var(--notme-accent)", strokeWidth: 2 },
        markerEnd: { type: MarkerType.ArrowClosed, color: "var(--notme-accent)" },
        data: { kind: "wiki", link },
      });
    }

    for (const p of pages) {
      if (!filteredIds.has(p.id)) continue;
      if (p.parentId && filteredIds.has(p.parentId)) {
        connCount.set(p.parentId, (connCount.get(p.parentId) ?? 0) + 1);
        connCount.set(p.id, (connCount.get(p.id) ?? 0) + 1);
        edgeList.push({
          id: `tree:${p.parentId}:${p.id}`,
          source: p.parentId,
          target: p.id,
          style: { stroke: "var(--notme-border-strong)", strokeWidth: 1.5, strokeDasharray: "4 4" },
          data: { kind: "tree" },
        });
      }
    }

    const visiblePages = pages.filter((p) => {
      if (!filteredIds.has(p.id)) return false;
      if (onlyConnected && (connCount.get(p.id) ?? 0) === 0) return false;
      return true;
    });

    const visibleSet = new Set(visiblePages.map((p) => p.id));
    const prunedEdges = edgeList.filter((e) => visibleSet.has(e.source) && visibleSet.has(e.target));

    const autoPos = computeLayout(visiblePages, layoutMode);
    const nodeList: Node<GraphNodeData>[] = visiblePages.map((p) => ({
      id: p.id,
      type: "graphPage",
      position: savedPositions[p.id] ?? autoPos[p.id] ?? { x: 180, y: 180 },
      data: {
        pageId: p.id,
        title: p.title,
        connections: connCount.get(p.id) ?? 0,
        isFavorite: p.isFavorite,
        onOpen: (id, title) => openPageInTab(id, title),
      },
    }));

    return { computedNodes: nodeList, computedEdges: prunedEdges };
  }, [pages, links, filter, onlyConnected, layoutMode, savedPositions, openPageInTab]);

  const [nodes, setNodes, onNodesChange] = useNodesState(computedNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(computedEdges);

  useEffect(() => {
    setNodes(computedNodes);
    setEdges(computedEdges);
  }, [computedNodes, computedEdges, setNodes, setEdges]);

  const handleNodeDragStop = useCallback(
    (_evt: unknown, dragged: Node) => {
      const next = {
        ...savedPositions,
        [dragged.id]: {
          x: Math.round(dragged.position.x),
          y: Math.round(dragged.position.y),
        },
      };
      setSavedPositions(next);
      savePositions(activeWorkspaceId, next);
    },
    [savedPositions, activeWorkspaceId]
  );

  const handleConnect = useCallback(
    async (connection: Connection) => {
      if (!activeWorkspaceId || !connection.source || !connection.target) return;
      if (connection.source === connection.target) return;

      const sourceId = connection.source;
      const targetId = connection.target;
      const targetPage = pages.find((p) => p.id === targetId);
      const existingFromSource = links
        .filter((l) => l.sourcePageId === sourceId)
        .map((l) => ({
          targetPageId: l.targetPageId,
          sourceBlockId: l.sourceBlockId,
          linkText: l.linkText,
        }));

      if (existingFromSource.some((l) => l.targetPageId === targetId)) {
        notmeToast.info({ title: "Tautan antar halaman ini sudah ada" });
        return;
      }

      const targetTitle = targetPage?.title ?? "Tautan";
      const nextTargets = [
        ...existingFromSource,
        {
          targetPageId: targetId,
          sourceBlockId: null,
          linkText: targetTitle,
        },
      ];

      // [TAHAP-1 F-02] Sinkronkan wikiLink node ke pages.content_json agar edit di NotmeEditor tidak menimpa edge Graph
      try {
        const sourcePage = await tauriApi.getPage(sourceId);
        const patched = upsertWikiLinkInDocJson(
          sourcePage.contentJson,
          sourcePage.plainText,
          targetId,
          targetTitle
        );
        await tauriApi.updatePage({
          id: sourceId,
          contentJson: patched.contentJson,
          plainText: patched.plainText,
        });
      } catch {
        // lanjutkan sync links bila page tidak dapat dibaca
      }

      await tauriApi.syncPageLinks(activeWorkspaceId, sourceId, nextTargets);
      void queryClient.invalidateQueries({ queryKey: ["page", sourceId] });
      void queryClient.invalidateQueries({ queryKey: ["workspace-links", activeWorkspaceId] });
      void queryClient.invalidateQueries({ queryKey: ["backlinks"] });
      notmeToast.success({ title: "Tautan halaman disimpan ke SQLite" });
    },
    [activeWorkspaceId, links, pages, queryClient]
  );

  const deleteWikiEdgeById = useCallback(
    async (edgeId: string) => {
      if (!activeWorkspaceId) return;
      if (!edgeId.startsWith("link:")) {
        notmeToast.info({
          title: "Garis putus-putus adalah hierarki folder induk",
          description: "Ubah induk halaman di sidebar untuk melepas hierarki.",
        });
        return;
      }
      const [, sourceId, targetId] = edgeId.split(":");
      if (!sourceId || !targetId) return;
      const remaining = links
        .filter((l) => l.sourcePageId === sourceId && l.targetPageId !== targetId)
        .map((l) => ({
          targetPageId: l.targetPageId,
          sourceBlockId: l.sourceBlockId,
          linkText: l.linkText,
        }));
      try {
        const sourcePage = await tauriApi.getPage(sourceId);
        const patched = removeWikiLinkFromDocJson(
          sourcePage.contentJson,
          sourcePage.plainText,
          targetId
        );
        await tauriApi.updatePage({
          id: sourceId,
          contentJson: patched.contentJson,
          plainText: patched.plainText,
        });
      } catch {
        // lanjutkan hapus link
      }
      await tauriApi.syncPageLinks(activeWorkspaceId, sourceId, remaining);
      setSelectedEdgeId(null);
      void queryClient.invalidateQueries({ queryKey: ["page", sourceId] });
      void queryClient.invalidateQueries({ queryKey: ["workspace-links", activeWorkspaceId] });
      void queryClient.invalidateQueries({ queryKey: ["backlinks"] });
      notmeToast.success({ title: "Tautan dihapus dari SQLite" });
    },
    [activeWorkspaceId, links, queryClient]
  );

  const applyAutoLayout = (nextMode: "radial" | "tree") => {
    setLayoutMode(nextMode);
    const fresh = computeLayout(pages, nextMode);
    setSavedPositions(fresh);
    savePositions(activeWorkspaceId, fresh);
    setTimeout(() => void fitView({ padding: 0.2 }), 60);
  };

  const createPageFromGraph = async () => {
    if (!activeWorkspaceId) return;
    const created = await tauriApi.createPage({
      workspaceId: activeWorkspaceId,
      parentId: selectedPageId ?? undefined,
      title: `Simpul Baru ${pages.length + 1}`,
      icon: "file-text",
    });
    upsertPageSummary(toPageSummary(created));
    const nextPos = {
      ...savedPositions,
      [created.id]: {
        x: 240 + (pages.length % 4) * 180,
        y: 220 + (pages.length % 3) * 120,
      },
    };
    setSavedPositions(nextPos);
    savePositions(activeWorkspaceId, nextPos);
    void queryClient.invalidateQueries({ queryKey: ["pages", activeWorkspaceId] });
    notmeToast.success({ title: `"${created.title}" ditambahkan ke workspace` });
  };

  return (
    <div data-testid="notme-knowledge-graph" className="h-full w-full bg-[var(--notme-bg-subtle)]">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeDragStop={handleNodeDragStop}
        onConnect={(c) => void handleConnect(c)}
        onSelectionChange={({ nodes: selNodes, edges: selEdges }) => {
          setSelectedPageId(selNodes[0]?.id ?? null);
          setSelectedEdgeId(selEdges[0]?.id ?? null);
        }}
        onEdgesDelete={(deleted) => {
          for (const e of deleted) void deleteWikiEdgeById(e.id);
        }}
        fitView
      >
        <Background variant={BackgroundVariant.Dots} gap={24} size={1.2} />
        <Controls />
        <MiniMap
          nodeColor="var(--notme-accent)"
          maskColor="rgba(0,0,0,0.08)"
          style={{ backgroundColor: "var(--notme-bg-elevated)" }}
        />

        <Panel position="top-left">
          <div className="flex flex-wrap items-center gap-2 rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] p-2 shadow-[var(--notme-shadow-sm)]">
            <div className="w-52">
              <NotmeInput
                data-testid="graph-filter-input"
                inputSize="sm"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filter node halaman..."
                leftIcon={<Search className="h-3.5 w-3.5" aria-hidden="true" />}
              />
            </div>

            <NotmeButton
              data-testid="graph-only-connected-btn"
              variant={onlyConnected ? "subtle" : "secondary"}
              size="sm"
              leftIcon={<Filter className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => setOnlyConnected((v) => !v)}
            >
              Terhubung
            </NotmeButton>

            <NotmeButton
              data-testid="graph-layout-radial"
              variant={layoutMode === "radial" ? "subtle" : "secondary"}
              size="sm"
              leftIcon={<LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => applyAutoLayout("radial")}
            >
              Radial
            </NotmeButton>

            <NotmeButton
              data-testid="graph-layout-tree"
              variant={layoutMode === "tree" ? "subtle" : "secondary"}
              size="sm"
              leftIcon={<GitBranch className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => applyAutoLayout("tree")}
            >
              Hierarki
            </NotmeButton>

            <NotmeButton
              data-testid="graph-new-page-btn"
              variant="primary"
              size="sm"
              leftIcon={<FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => void createPageFromGraph()}
            >
              Node Halaman
            </NotmeButton>

            {selectedEdgeId && selectedEdgeId.startsWith("link:") && (
              <NotmeButton
                data-testid="graph-unlink-edge-btn"
                variant="danger"
                size="sm"
                leftIcon={<Link2Off className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => void deleteWikiEdgeById(selectedEdgeId)}
              >
                Putus Tautan
              </NotmeButton>
            )}
          </div>
        </Panel>

        <Panel position="bottom-center">
          <div className="mb-2 flex items-center gap-2 rounded-[10px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] px-3 py-1.5 text-xs text-[var(--notme-text-muted)] shadow-[var(--notme-shadow-sm)]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--notme-accent)]" aria-hidden="true" />
            <span>
              {nodes.length} node · {edges.length} koneksi · Tarik handle untuk tautkan halaman
            </span>
          </div>
        </Panel>
      </ReactFlow>
    </div>
  );
}

export function KnowledgeGraphView() {
  return (
    <ReactFlowProvider>
      <KnowledgeGraphInner />
    </ReactFlowProvider>
  );
}
