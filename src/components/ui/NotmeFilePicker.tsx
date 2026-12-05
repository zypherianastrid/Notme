import { useRef, type ChangeEvent, type ReactNode } from "react";

export interface NotmeFilePickerProps {
  accept?: string;
  multiple?: boolean;
  onFilesSelected: (files: FileList) => void;
  triggerLabel?: string;
  children: (openPicker: () => void) => ReactNode;
}

export function NotmeFilePicker({
  accept,
  multiple = false,
  onFilesSelected,
  children,
}: NotmeFilePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFilesSelected(e.target.files);
      e.target.value = "";
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        onChange={handleChange}
        className="sr-only"
        tabIndex={-1}
      />
      {children(() => inputRef.current?.click())}
    </>
  );
}
