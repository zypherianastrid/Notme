import { create } from "zustand";

interface CommandState {
  paletteOpen: boolean;
  setPaletteOpen: (open: boolean) => void;
  togglePalette: () => void;
  globalSearchOpen: boolean;
  setGlobalSearchOpen: (open: boolean) => void;
  toggleGlobalSearch: () => void;
  versionHistoryOpen: boolean;
  setVersionHistoryOpen: (open: boolean) => void;
  exportImportOpen: boolean;
  setExportImportOpen: (open: boolean) => void;
  templateGalleryOpen: boolean;
  setTemplateGalleryOpen: (open: boolean) => void;
  findInPageOpen: boolean;
  setFindInPageOpen: (open: boolean) => void;
  peekPageId: string | null;
  setPeekPageId: (pageId: string | null) => void;
}

export const useCommandStore = create<CommandState>((set) => ({
  paletteOpen: false,
  setPaletteOpen: (open) => set({ paletteOpen: open }),
  togglePalette: () => set((s) => ({ paletteOpen: !s.paletteOpen })),
  globalSearchOpen: false,
  setGlobalSearchOpen: (open) => set({ globalSearchOpen: open }),
  toggleGlobalSearch: () => set((s) => ({ globalSearchOpen: !s.globalSearchOpen })),
  versionHistoryOpen: false,
  setVersionHistoryOpen: (open) => set({ versionHistoryOpen: open }),
  exportImportOpen: false,
  setExportImportOpen: (open) => set({ exportImportOpen: open }),
  templateGalleryOpen: false,
  setTemplateGalleryOpen: (open) => set({ templateGalleryOpen: open }),
  findInPageOpen: false,
  setFindInPageOpen: (open) => set({ findInPageOpen: open }),
  peekPageId: null,
  setPeekPageId: (pageId) => set({ peekPageId: pageId }),
}));
