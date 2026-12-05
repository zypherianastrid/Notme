import { useEffect, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Copy, Minus, Plus, Square, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { NOTME_TRANSITIONS } from "@/lib/motion";

export interface NotmeTitlebarTab {
  id: string;
  title: string;
  icon?: ReactNode;
  closable?: boolean;
}

export interface NotmeTitlebarProps {
  tabs: NotmeTitlebarTab[];
  activeTabId: string;
  onSelectTab: (tabId: string) => void;
  onCloseTab?: (tabId: string) => void;
  onNewTab?: () => void;
  onBack?: () => void;
  onForward?: () => void;
  canGoBack?: boolean;
  canGoForward?: boolean;
  onMinimize?: () => void;
  onMaximize?: () => void;
  onClose?: () => void;
  rightSlot?: ReactNode;
}

function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

async function runWindowAction(action: "minimize" | "toggleMaximize" | "close") {
  if (!isTauriRuntime()) return;
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  const appWindow = getCurrentWindow();
  if (action === "minimize") await appWindow.minimize();
  if (action === "toggleMaximize") await appWindow.toggleMaximize();
  if (action === "close") await appWindow.close();
}

export function NotmeTitlebar({
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onBack,
  onForward,
  canGoBack = true,
  canGoForward = false,
  onMinimize,
  onMaximize,
  onClose,
  rightSlot,
}: NotmeTitlebarProps) {
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let active = true;
    let unlisten: (() => void) | undefined;

    void import("@tauri-apps/api/window")
      .then(async ({ getCurrentWindow }) => {
        const win = getCurrentWindow();
        if (!active) return;
        setIsMaximized(await win.isMaximized());
        unlisten = await win.onResized(async () => {
          if (active) setIsMaximized(await win.isMaximized());
        });
      })
      .catch(() => {
        // ignore outside Tauri window
      });

    return () => {
      active = false;
      unlisten?.();
    };
  }, []);

  const handleMinimize = () => {
    onMinimize?.();
    void runWindowAction("minimize");
  };

  const handleMaximize = async () => {
    onMaximize?.();
    if (isTauriRuntime()) {
      const { getCurrentWindow } = await import("@tauri-apps/api/window");
      const win = getCurrentWindow();
      await win.toggleMaximize();
      setIsMaximized(await win.isMaximized());
    } else {
      setIsMaximized((prev) => !prev);
    }
  };

  const handleClose = () => {
    onClose?.();
    void runWindowAction("close");
  };

  return (
    <header
      data-testid="notme-titlebar"
      data-tauri-drag-region
      className="relative z-30 flex h-[42px] w-full shrink-0 select-none items-center gap-1.5 border-b border-[var(--notme-border)] bg-[var(--notme-bg-titlebar)] pl-2.5"
    >
      <div className="flex items-center gap-0.5 pr-1">
        <img
          src="/notme-icon.svg"
          alt="Notme"
          className="mr-1.5 h-5 w-5 shrink-0 rounded-[5px] shadow-xs"
        />
        <motion.button
          type="button"
          aria-label="Back"
          disabled={!canGoBack}
          onClick={onBack}
          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[7px] text-[var(--notme-text-muted)] transition-colors hover:bg-[var(--notme-border)]/50 hover:text-[var(--notme-text-primary)] disabled:pointer-events-none disabled:opacity-40"
        >
          <ChevronLeft className="h-[17px] w-[17px]" aria-hidden="true" />
        </motion.button>
        <motion.button
          type="button"
          aria-label="Forward"
          disabled={!canGoForward}
          onClick={onForward}
          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[7px] text-[var(--notme-text-muted)] transition-colors hover:bg-[var(--notme-border)]/50 hover:text-[var(--notme-text-primary)] disabled:pointer-events-none disabled:opacity-40"
        >
          <ChevronRight className="h-[17px] w-[17px]" aria-hidden="true" />
        </motion.button>
      </div>

      <div className="flex h-full min-w-0 items-center gap-1 overflow-x-auto" role="tablist" aria-label="Workspace Tabs">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          return (
            <motion.div
              key={tab.id}
              layout
              transition={NOTME_TRANSITIONS.fast}
              className={cn(
                "group relative flex h-[30px] max-w-[200px] items-center rounded-[8px] transition-colors",
                isActive
                  ? "border border-[var(--notme-border)] bg-[var(--notme-bg-app)] text-[var(--notme-text-primary)] shadow-xs"
                  : "text-[var(--notme-text-muted)] hover:bg-[var(--notme-border)]/35 hover:text-[var(--notme-text-primary)]"
              )}
            >
              <button
                type="button"
                role="tab"
                aria-selected={isActive}
                data-active={isActive ? "on" : "off"}
                data-testid="titlebar-tab"
                onClick={() => onSelectTab(tab.id)}
                className={cn(
                  "flex h-full min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-[8px] px-3 text-[13px] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--notme-accent-ring)]",
                  tab.closable && onCloseTab && "pr-1.5",
                  isActive && "font-medium"
                )}
              >
                {tab.icon && <span className="inline-flex shrink-0">{tab.icon}</span>}
                <span className="truncate leading-none">{tab.title}</span>
              </button>
              {tab.closable && onCloseTab && (
                <button
                  type="button"
                  aria-label={`Tutup ${tab.title}`}
                  onClick={() => onCloseTab(tab.id)}
                  className="mr-1.5 inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded opacity-0 transition-opacity hover:bg-[var(--notme-border)] group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
            </motion.div>
          );
        })}

        {onNewTab && (
          <motion.button
            type="button"
            aria-label="New tab"
            onClick={onNewTab}
            className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-[7px] text-[var(--notme-text-muted)] transition-colors hover:bg-[var(--notme-border)]/50 hover:text-[var(--notme-text-primary)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </motion.button>
        )}
      </div>

      <div className="flex-1 self-stretch" data-tauri-drag-region />

      {rightSlot && <div className="mr-2 flex items-center self-center">{rightSlot}</div>}

      <div className="flex self-stretch">
        <button
          type="button"
          aria-label="Minimize"
          onClick={handleMinimize}
          className="inline-flex h-[42px] w-[46px] cursor-pointer items-center justify-center text-[var(--notme-text-muted)] transition-colors hover:bg-[var(--notme-border)]/55 hover:text-[var(--notme-text-primary)]"
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Maximize"
          onClick={() => void handleMaximize()}
          className="inline-flex h-[42px] w-[46px] cursor-pointer items-center justify-center text-[var(--notme-text-muted)] transition-colors hover:bg-[var(--notme-border)]/55 hover:text-[var(--notme-text-primary)]"
        >
          {isMaximized ? (
            <Copy className="h-3 w-3" aria-hidden="true" />
          ) : (
            <Square className="h-[13px] w-[13px]" aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          aria-label="Close"
          onClick={handleClose}
          className="inline-flex h-[42px] w-[46px] cursor-pointer items-center justify-center text-[var(--notme-text-muted)] transition-colors hover:bg-[#e11d48] hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
