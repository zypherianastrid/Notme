import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Bell,
  Copy,
  Database,
  FileText,
  FolderPlus,
  Moon,
  MoreHorizontal,
  Palette,
  Search,
  Sparkles,
  Sun,
  Trash2,
} from "lucide-react";
import {
  NotmeAccordion,
  NotmeBadge,
  NotmeButton,
  NotmeCheckbox,
  NotmeContextMenu,
  NotmeContextMenuItem,
  NotmeContextMenuSeparator,
  NotmeDropdown,
  NotmeDropdownItem,
  NotmeDropdownLabel,
  NotmeDropdownSeparator,
  NotmeInput,
  NotmeModal,
  NotmePopover,
  NotmeScrollArea,
  NotmeSelect,
  NotmeSkeleton,
  NotmeSwitch,
  NotmeTabs,
  NotmeTextarea,
  NotmeTooltip,
  notmeToast,
} from "@/components/ui";
import { pageTransitionVariants } from "@/lib/motion";
import { tauriApi } from "@/lib/tauri-api";
import { applyThemeTokens, type AccentTheme, type ThemeMode } from "@/lib/theme";

const accentOptions = [
  { value: "indigo", label: "Indigo" },
  { value: "teal", label: "Teal" },
  { value: "rose", label: "Rose" },
  { value: "orange", label: "Orange" },
];

export function DesignSystemShowcase() {
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [accent, setAccent] = useState<AccentTheme>("indigo");
  const [workspaceName, setWorkspaceName] = useState("Personal");
  const [noteBody, setNoteBody] = useState("");
  const [autoFocusMode, setAutoFocusMode] = useState(true);
  const [includeSubpages, setIncludeSubpages] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const { data: health } = useQuery({
    queryKey: ["app-health"],
    queryFn: () => tauriApi.appHealth(),
  });

  const toggleTheme = () => {
    const next: ThemeMode = theme === "light" ? "dark" : "light";
    setTheme(next);
    applyThemeTokens(next, accent);
  };

  const handleAccentChange = (val: string) => {
    const next = val as AccentTheme;
    setAccent(next);
    applyThemeTokens(theme, next);
  };

  return (
    <NotmeScrollArea className="h-full flex-1 bg-[var(--notme-bg-app)]">
      <motion.div
        variants={pageTransitionVariants}
        initial="hidden"
        animate="visible"
        className="mx-auto flex w-full max-w-[920px] flex-col gap-6 px-10 py-10"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--notme-border)] pb-5">
          <div>
            <div className="mb-1 flex items-center gap-2">
              <NotmeBadge variant="accent">Notme UI v0.2</NotmeBadge>
              <NotmeBadge variant="success">Radix + Framer Motion</NotmeBadge>
              <NotmeBadge
                data-testid="backend-health-badge"
                variant="outline"
                icon={<Database className="h-3 w-3" aria-hidden="true" />}
              >
                {health ? `${health.dbEngine} · FTS5` : "Local SQLite"}
              </NotmeBadge>
            </div>
            <h1 className="m-0 text-[28px] font-semibold tracking-tight text-[var(--notme-text-primary)]">
              Notme Custom Design System
            </h1>
            <p className="m-0 mt-1 text-sm text-[var(--notme-text-muted)]">
              Komponen kustom terpusat tanpa elemen HTML native mentah di halaman fitur.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <NotmeTooltip content="Ganti tema Terang / Gelap" shortcut="Ctrl Shift L">
              <NotmeButton
                data-testid="theme-toggle-btn"
                variant="secondary"
                leftIcon={
                  theme === "light" ? (
                    <Moon className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Sun className="h-4 w-4" aria-hidden="true" />
                  )
                }
                onClick={toggleTheme}
              >
                {theme === "light" ? "Mode Gelap" : "Mode Terang"}
              </NotmeButton>
            </NotmeTooltip>

            <NotmeButton
              data-testid="demo-toast-trigger"
              variant="primary"
              leftIcon={<Bell className="h-4 w-4" aria-hidden="true" />}
              onClick={() =>
                notmeToast.success({
                  title: "Tersimpan otomatis",
                  description: "Product Roadmap Q1",
                  actionLabel: "Urungkan",
                })
              }
            >
              Tampilkan Toast
            </NotmeButton>
          </div>
        </div>

        {/* Tabs */}
        <NotmeTabs
          defaultValue="controls"
          items={[
            {
              value: "controls",
              label: "Kontrol & Form",
              icon: <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />,
              content: (
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  {/* Inputs Card */}
                  <div className="flex flex-col gap-4 rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] p-5">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--notme-text-muted)]">
                      Input &amp; Seleksi
                    </div>

                    <NotmeInput
                      data-testid="demo-input"
                      label="Nama Workspace"
                      placeholder="Cari atau ketik nama workspace..."
                      value={workspaceName}
                      onChange={(e) => setWorkspaceName(e.target.value)}
                      leftIcon={<Search className="h-4 w-4" aria-hidden="true" />}
                      rightSlot={
                        <kbd className="rounded-[5px] border border-[var(--notme-border)] bg-[var(--notme-bg-app)] px-1.5 py-0.5 text-[11px] text-[var(--notme-text-muted)]">
                          Ctrl K
                        </kbd>
                      }
                    />

                    <NotmeTextarea
                      data-testid="demo-textarea"
                      label="Catatan Singkat"
                      placeholder="Tulis catatan markdown atau formula..."
                      value={noteBody}
                      onChange={(e) => setNoteBody(e.target.value)}
                      rows={3}
                    />

                    <NotmeSelect
                      label="Warna Aksen"
                      value={accent}
                      onValueChange={handleAccentChange}
                      options={accentOptions}
                      triggerTestId="demo-select-trigger"
                    />
                  </div>

                  {/* Toggles & Overlays Card */}
                  <div className="flex flex-col gap-4 rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] p-5">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--notme-text-muted)]">
                      Toggle, Overlay &amp; Menu
                    </div>

                    <NotmeCheckbox
                      data-testid="demo-checkbox"
                      label="Sertakan sub-halaman saat ekspor"
                      checked={includeSubpages}
                      onCheckedChange={(v) => setIncludeSubpages(v === true)}
                    />

                    <div className="border-t border-[var(--notme-border)] pt-3">
                      <NotmeSwitch
                        data-testid="demo-switch"
                        label="Mode fokus otomatis"
                        description="Sembunyikan sidebar saat mengetik"
                        checked={autoFocusMode}
                        onCheckedChange={setAutoFocusMode}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-[var(--notme-border)] pt-3">
                      <NotmeButton
                        data-testid="demo-modal-trigger"
                        variant="primary"
                        onClick={() => setModalOpen(true)}
                      >
                        Buka Modal
                      </NotmeButton>

                      <NotmePopover
                        contentTestId="demo-popover-content"
                        trigger={
                          <NotmeButton
                            data-testid="demo-popover-trigger"
                            variant="secondary"
                            leftIcon={<Palette className="h-4 w-4" aria-hidden="true" />}
                          >
                            Popover
                          </NotmeButton>
                        }
                      >
                        <div className="font-medium text-[var(--notme-text-primary)]">
                          Properti Blok
                        </div>
                        <p className="mt-1 text-xs text-[var(--notme-text-muted)]">
                          Popover dengan efek glassmorphism &amp; transisi mulus.
                        </p>
                      </NotmePopover>

                      <NotmeDropdown
                        trigger={
                          <NotmeButton
                            data-testid="demo-dropdown-trigger"
                            variant="secondary"
                            rightIcon={<MoreHorizontal className="h-4 w-4" aria-hidden="true" />}
                          >
                            Aksi
                          </NotmeButton>
                        }
                      >
                        <NotmeDropdownLabel>Halaman</NotmeDropdownLabel>
                        <NotmeDropdownItem
                          icon={<Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                          shortcut="Ctrl D"
                          onSelect={() =>
                            notmeToast.info({ title: "Halaman diduplikasi" })
                          }
                        >
                          Duplikat halaman
                        </NotmeDropdownItem>
                        <NotmeDropdownItem
                          icon={<FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />}
                        >
                          Pindahkan ke folder
                        </NotmeDropdownItem>
                        <NotmeDropdownSeparator />
                        <NotmeDropdownItem
                          danger
                          icon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
                        >
                          Hapus ke Sampah
                        </NotmeDropdownItem>
                      </NotmeDropdown>
                    </div>

                    <NotmeContextMenu
                      menu={
                        <>
                          <NotmeContextMenuItem
                            icon={<FileText className="h-3.5 w-3.5" aria-hidden="true" />}
                          >
                            Buka di panel baru
                          </NotmeContextMenuItem>
                          <NotmeContextMenuSeparator />
                          <NotmeContextMenuItem
                            danger
                            icon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
                          >
                            Hapus catatan
                          </NotmeContextMenuItem>
                        </>
                      }
                    >
                      <div
                        data-testid="demo-context-target"
                        className="rounded-[10px] border border-dashed border-[var(--notme-border-strong)] bg-[var(--notme-bg-subtle)] px-3.5 py-3 text-center text-xs text-[var(--notme-text-muted)]"
                      >
                        Klik kanan di area ini untuk membuka NotmeContextMenu
                      </div>
                    </NotmeContextMenu>
                  </div>
                </div>
              ),
            },
            {
              value: "feedback",
              label: "Badge, Accordion & Skeleton",
              content: (
                <div className="flex flex-col gap-5 rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] p-5">
                  <div className="flex flex-wrap gap-2">
                    <NotmeBadge variant="accent">[[Design System]]</NotmeBadge>
                    <NotmeBadge variant="success">Engineering</NotmeBadge>
                    <NotmeBadge variant="warning">Konflik</NotmeBadge>
                    <NotmeBadge variant="danger">Error</NotmeBadge>
                    <NotmeBadge variant="mono">prop("Estimasi") * 2</NotmeBadge>
                  </div>

                  <NotmeAccordion
                    defaultValue={["item-1"]}
                    items={[
                      {
                        value: "item-1",
                        trigger: "Toggle Blok Pengetahuan Lokal",
                        content:
                          "Semua blok dan relasi tersimpan lokal di SQLite dengan FTS5 untuk pencarian instan.",
                      },
                      {
                        value: "item-2",
                        trigger: "Pintasan Keyboard Utama",
                        content: "Tekan Ctrl+K untuk Command Palette atau / di editor untuk menyisipkan blok.",
                      },
                    ]}
                  />

                  <div className="flex flex-col gap-2">
                    <NotmeSkeleton className="h-5 w-1/3" />
                    <NotmeSkeleton className="h-4 w-2/3" />
                    <NotmeSkeleton variant="card" className="h-16" />
                  </div>
                </div>
              ),
            },
          ]}
        />

        <NotmeModal
          open={modalOpen}
          onOpenChange={setModalOpen}
          title="Buat Workspace Baru"
          description="Semua data tersimpan lokal di perangkat ini."
          footer={
            <>
              <NotmeButton variant="secondary" onClick={() => setModalOpen(false)}>
                Batal
              </NotmeButton>
              <NotmeButton
                variant="primary"
                onClick={() => {
                  setModalOpen(false);
                  notmeToast.success({
                    title: "Workspace diperbarui",
                    description: workspaceName,
                  });
                }}
              >
                Simpan
              </NotmeButton>
            </>
          }
        >
          <NotmeInput
            label="Nama Workspace"
            value={workspaceName}
            onChange={(e) => setWorkspaceName(e.target.value)}
            autoFocus
          />
        </NotmeModal>
      </motion.div>
    </NotmeScrollArea>
  );
}
