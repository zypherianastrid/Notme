import { useState } from "react";
import { Network, Shapes } from "lucide-react";
import { NotmeButton } from "@/components/ui";
import { InfiniteCanvasView } from "./InfiniteCanvasView";
import { KnowledgeGraphView } from "./KnowledgeGraphView";

export function GraphAndCanvasWorkspace() {
  const [mode, setMode] = useState<"graph" | "canvas">("graph");

  return (
    <div className="relative flex h-full w-full flex-1 flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-[var(--notme-border)] bg-[var(--notme-bg-app)] px-6 py-2.5">
        <div className="flex items-center gap-1.5">
          <NotmeButton
            data-testid="graph-mode-graph"
            variant={mode === "graph" ? "subtle" : "ghost"}
            size="sm"
            leftIcon={<Network className="h-4 w-4" aria-hidden="true" />}
            onClick={() => setMode("graph")}
          >
            Knowledge Graph
          </NotmeButton>
          <NotmeButton
            data-testid="graph-mode-canvas"
            variant={mode === "canvas" ? "subtle" : "ghost"}
            size="sm"
            leftIcon={<Shapes className="h-4 w-4" aria-hidden="true" />}
            onClick={() => setMode("canvas")}
          >
            Infinite Canvas
          </NotmeButton>
        </div>

        <span className="text-xs text-[var(--notme-text-muted)]">
          {mode === "graph"
            ? "Klik node untuk membuka catatan"
            : "Klik dua kali kartu untuk mengedit • Tarik handle untuk menghubungkan"}
        </span>
      </div>

      <div className="relative min-h-0 flex-1">
        <div className="absolute inset-0">
          {mode === "graph" ? <KnowledgeGraphView /> : <InfiniteCanvasView />}
        </div>
      </div>
    </div>
  );
}
