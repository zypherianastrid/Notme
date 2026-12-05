import { useEffect, useState } from "react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import {
  Copy,
  Download,
  FileAudio,
  FileUp,
  FileVideo,
  Globe,
  Image as ImageIcon,
  Layers,
  Maximize2,
  Minimize2,
  Paperclip,
  Trash2,
} from "lucide-react";
import { NotmeBadge, NotmeButton, NotmeFilePicker, NotmeInput, NotmeTextarea, notmeToast } from "@/components/ui";

const SYNCED_STORE_KEY = "notme_synced_blocks_v1";
const SYNCED_EVENT = "notme:synced-block-updated";
const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024;

function readSyncedMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(SYNCED_STORE_KEY);
    if (raw) return JSON.parse(raw) as Record<string, string>;
  } catch {
    // ignore storage parse error
  }
  return {};
}

function writeSyncedValue(syncKey: string, text: string) {
  try {
    const map = readSyncedMap();
    map[syncKey] = text;
    localStorage.setItem(SYNCED_STORE_KEY, JSON.stringify(map));
    window.dispatchEvent(new CustomEvent(SYNCED_EVENT, { detail: { syncKey, text } }));
  } catch {
    // ignore storage quota errors
  }
}

export function EmbedView({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const mode = String(node.attrs.mode ?? "attachment");
  const url = String(node.attrs.url ?? "");
  const label = String(node.attrs.label ?? "Synced Block");
  const syncKey = String(node.attrs.syncKey ?? "sync-utama");
  const caption = String(node.attrs.caption ?? "");
  const widthMode = String(node.attrs.width ?? "full");

  const [syncedText, setSyncedText] = useState(() => {
    if (mode !== "synced") return label;
    return readSyncedMap()[syncKey] ?? label;
  });

  useEffect(() => {
    if (mode !== "synced") return;
    const latest = readSyncedMap()[syncKey];
    if (latest !== undefined && latest !== syncedText) {
      setSyncedText(latest);
      if (latest !== label) updateAttributes({ label: latest });
    }
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<{ syncKey: string; text: string }>).detail;
      if (detail?.syncKey === syncKey) {
        setSyncedText(detail.text);
        if (detail.text !== node.attrs.label) {
          updateAttributes({ label: detail.text });
        }
      }
    };
    window.addEventListener(SYNCED_EVENT, handler);
    return () => window.removeEventListener(SYNCED_EVENT, handler);
  }, [mode, syncKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSyncedChange = (nextText: string) => {
    setSyncedText(nextText);
    updateAttributes({ label: nextText });
    writeSyncedValue(syncKey, nextText);
  };

  const handleLocalFiles = (files: FileList) => {
    const file = files[0];
    if (!file) return;
    if (file.size > MAX_ATTACHMENT_BYTES) {
      notmeToast.error({
        title: "Ukuran berkas melebihi 8 MB",
        description: "Pilih berkas lokal maksimal 8 MB untuk penyimpanan luring.",
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        const kb = Math.max(1, Math.round(file.size / 1024));
        updateAttributes({
          url: reader.result,
          label: file.name,
          caption: `${kb} KB`,
        });
        notmeToast.success({ title: `Berkas "${file.name}" siap luring` });
      }
    };
    reader.readAsDataURL(file);
  };

  const downloadLocalFile = () => {
    if (!url || (!url.startsWith("data:") && !url.startsWith("blob:"))) {
      notmeToast.info({ title: "Pilih berkas terlebih dahulu untuk mengunduh" });
      return;
    }
    const link = document.createElement("a");
    link.href = url;
    link.download = label || "lampiran-notme";
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const acceptMap: Record<string, string | undefined> = {
    image: "image/*",
    video: "video/*",
    audio: "audio/*",
    attachment: undefined,
  };

  const isLocalFileMode =
    mode === "attachment" || mode === "image" || mode === "video" || mode === "audio";

  return (
    <NodeViewWrapper
      data-testid={`block-${mode}`}
      contentEditable={false}
      className="notme-interactive-card group my-3 rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-subtle)] p-4"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--notme-text-muted)]">
        <div className="flex items-center gap-2">
          {mode === "synced" ? (
            <Layers className="h-3.5 w-3.5 text-[var(--notme-accent)]" aria-hidden="true" />
          ) : mode === "attachment" ? (
            <Paperclip className="h-3.5 w-3.5 text-[var(--notme-accent)]" aria-hidden="true" />
          ) : mode === "image" ? (
            <ImageIcon className="h-3.5 w-3.5 text-[var(--notme-accent)]" aria-hidden="true" />
          ) : mode === "video" ? (
            <FileVideo className="h-3.5 w-3.5 text-[var(--notme-accent)]" aria-hidden="true" />
          ) : mode === "audio" ? (
            <FileAudio className="h-3.5 w-3.5 text-[var(--notme-accent)]" aria-hidden="true" />
          ) : (
            <Globe className="h-3.5 w-3.5 text-[var(--notme-accent)]" aria-hidden="true" />
          )}
          <NotmeBadge variant="accent">
            {mode === "synced"
              ? `Synced Block · #${syncKey}`
              : mode === "attachment"
                ? "Attachment Lokal"
                : mode === "image"
                  ? "Gambar Lokal"
                  : mode === "video"
                    ? "Video Lokal"
                    : mode === "audio"
                      ? "Audio Lokal"
                      : "Referensi Media"}
          </NotmeBadge>
        </div>

        <div className="flex items-center gap-1">
          {mode === "image" && url && (
            <NotmeButton
              variant="ghost"
              size="icon-sm"
              aria-label="Ubah lebar gambar"
              onClick={() => updateAttributes({ width: widthMode === "full" ? "md" : "full" })}
            >
              {widthMode === "full" ? (
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </NotmeButton>
          )}

          {isLocalFileMode && url && (
            <NotmeButton
              data-testid={`download-${mode}-btn`}
              variant="secondary"
              size="sm"
              leftIcon={<Download className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={downloadLocalFile}
            >
              Unduh
            </NotmeButton>
          )}

          {isLocalFileMode && (
            <NotmeFilePicker accept={acceptMap[mode]} onFilesSelected={handleLocalFiles}>
              {(openPicker) => (
                <NotmeButton
                  variant="secondary"
                  size="sm"
                  leftIcon={<FileUp className="h-3.5 w-3.5" aria-hidden="true" />}
                  onClick={openPicker}
                >
                  {mode === "image"
                    ? "Pilih gambar"
                    : mode === "video"
                      ? "Pilih video"
                      : mode === "audio"
                        ? "Pilih audio"
                        : "Pilih file"}
                </NotmeButton>
              )}
            </NotmeFilePicker>
          )}

          {mode === "synced" && (
            <NotmeButton
              variant="ghost"
              size="sm"
              leftIcon={<Copy className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => {
                void navigator.clipboard?.writeText(syncedText);
                notmeToast.success({ title: "Isi Synced Block disalin" });
              }}
            >
              Salin
            </NotmeButton>
          )}

          <NotmeButton
            variant="ghost"
            size="icon-sm"
            aria-label="Hapus blok"
            className="opacity-0 transition-opacity group-hover:opacity-100"
            onClick={() => deleteNode()}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </NotmeButton>
        </div>
      </div>

      {mode === "synced" ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-[var(--notme-text-muted)]">Sync ID:</span>
            <NotmeInput
              inputSize="sm"
              data-testid="synced-key-input"
              value={syncKey}
              onChange={(e) => {
                const nextKey = e.target.value.trim() || "sync-utama";
                updateAttributes({ syncKey: nextKey });
                const stored = readSyncedMap()[nextKey];
                if (stored !== undefined) setSyncedText(stored);
              }}
              className="h-7 max-w-[180px] font-mono text-xs"
            />
          </div>
          <NotmeTextarea
            data-testid="synced-content-input"
            rows={2}
            value={syncedText}
            onChange={(e) => handleSyncedChange(e.target.value)}
            placeholder="Isi blok tersinkronisasi lintas halaman (otomatis terbarui ke semua halaman dengan Sync ID sama)..."
          />
        </div>
      ) : mode === "attachment" ? (
        <div className="flex items-center justify-between gap-2 text-sm font-medium text-[var(--notme-text-primary)]">
          <span className="truncate">{label}</span>
          {caption && <span className="text-xs text-[var(--notme-text-muted)]">{caption}</span>}
        </div>
      ) : mode === "image" ? (
        url ? (
          <div
            className={`mt-2 overflow-hidden rounded-[8px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] ${
              widthMode === "md" ? "mx-auto max-w-[440px]" : "w-full"
            }`}
          >
            <img src={url} alt={label} className="max-h-80 w-full object-contain" />
            <div className="border-t border-[var(--notme-border)] px-3 py-1.5">
              <NotmeInput
                inputSize="sm"
                value={caption}
                onChange={(e) => updateAttributes({ caption: e.target.value })}
                placeholder={`${label} — tulis keterangan gambar...`}
                className="h-6 border-0 bg-transparent px-0 text-xs focus-visible:ring-0"
              />
            </div>
          </div>
        ) : (
          <div className="text-xs text-[var(--notme-text-muted)]">
            Klik &ldquo;Pilih gambar&rdquo; untuk menyisipkan gambar luring ke catatan ini.
          </div>
        )
      ) : mode === "video" ? (
        url ? (
          <div className="mt-2 overflow-hidden rounded-[8px] border border-[var(--notme-border)] bg-black">
            <video controls src={url} className="max-h-80 w-full" />
            <div className="bg-[var(--notme-bg-elevated)] px-3 py-1.5 text-xs text-[var(--notme-text-muted)]">
              {label} {caption ? `· ${caption}` : ""}
            </div>
          </div>
        ) : (
          <div className="text-xs text-[var(--notme-text-muted)]">
            Klik &ldquo;Pilih video&rdquo; untuk memutar berkas video lokal (.mp4, .webm) secara luring.
          </div>
        )
      ) : mode === "audio" ? (
        url ? (
          <div className="mt-2 flex flex-col gap-1.5 rounded-[8px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] p-3">
            <div className="text-xs font-medium text-[var(--notme-text-primary)]">{label}</div>
            <audio controls src={url} className="w-full" />
          </div>
        ) : (
          <div className="text-xs text-[var(--notme-text-muted)]">
            Klik &ldquo;Pilih audio&rdquo; untuk memutar rekaman atau audio lokal (.mp3, .wav, .m4a).
          </div>
        )
      ) : (
        <NotmeInput
          inputSize="sm"
          value={url}
          onChange={(e) => updateAttributes({ url: e.target.value })}
          placeholder="Catatan referensi media..."
        />
      )}
    </NodeViewWrapper>
  );
}
