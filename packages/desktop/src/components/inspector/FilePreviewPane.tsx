import { useCallback, useState } from "react";
import { Copy, ExternalLink, FolderSearch, Plus, X } from "lucide-react";
import {
  MorphButton,
  ProgressRing,
  type MorphButtonState,
} from "../primitives/index.js";
import { formatFileSize } from "./inspector-helpers.js";

export interface FilePreviewData {
  readonly relativePath: string;
  readonly content: string;
  readonly truncated: boolean;
  readonly binary: boolean;
  readonly size: number;
}

export interface FilePreviewPaneProps {
  readonly selectedPath: string;
  readonly preview: FilePreviewData | null;
  readonly loading: boolean;
  readonly error: string | null;
  readonly defaultEditorLabel: string;
  readonly onInsertFilePath?: (path: string) => void;
  readonly onOpenInEditor: (path: string) => void;
  readonly onRevealInFinder: (path: string) => void;
  readonly onClose: () => void;
}

export function FilePreviewPane({
  selectedPath,
  preview,
  loading,
  error,
  defaultEditorLabel,
  onInsertFilePath,
  onOpenInEditor,
  onRevealInFinder,
  onClose,
}: FilePreviewPaneProps) {
  const [copyState, setCopyState] = useState<MorphButtonState>("idle");

  const handleCopyPath = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(selectedPath);
      setCopyState("success");
    } catch {
      setCopyState("error");
    } finally {
      setTimeout(() => setCopyState("idle"), 1500);
    }
  }, [selectedPath]);

  return (
    <div className="pi-file-preview">
      <div className="pi-file-preview__head">
        <div className="pi-file-preview__title-wrap">
          <span className="pi-file-preview__path pi-mono" title={selectedPath}>
            {selectedPath}
          </span>
          {preview ? (
            <span className="pi-file-preview__size pi-mono pi-tabular">
              {formatFileSize(preview.size)}
            </span>
          ) : null}
        </div>
        <button
          type="button"
          className="pi-inspector-icon-btn"
          aria-label="Close file preview"
          onClick={onClose}
        >
          <X size={13} strokeWidth={1.75} />
        </button>
      </div>

      <div className="pi-file-preview__actions">
        {onInsertFilePath ? (
          <MorphButton
            size="sm"
            variant="primary"
            idleLabel="Insert @path"
            idleIcon={<Plus size={12} strokeWidth={2} />}
            onClick={() => onInsertFilePath(selectedPath)}
          />
        ) : null}
        <MorphButton
          size="sm"
          variant="secondary"
          state={copyState}
          idleLabel="Copy path"
          successLabel="Copied"
          idleIcon={<Copy size={12} strokeWidth={1.75} />}
          onClick={() => void handleCopyPath()}
        />
        <button
          type="button"
          className="pi-inspector-icon-btn"
          title={`Open in ${defaultEditorLabel}`}
          aria-label={`Open ${selectedPath} in editor`}
          onClick={() => onOpenInEditor(selectedPath)}
        >
          <ExternalLink size={13} strokeWidth={1.75} />
        </button>
        <button
          type="button"
          className="pi-inspector-icon-btn"
          title="Reveal in Finder"
          aria-label={`Reveal ${selectedPath} in Finder`}
          onClick={() => onRevealInFinder(selectedPath)}
        >
          <FolderSearch size={13} strokeWidth={1.75} />
        </button>
      </div>

      <div className="pi-file-preview__body scrollbar-sleek">
        {loading ? (
          <div className="pi-inspector-loading-inline">
            <ProgressRing progress={0} indeterminate size={13} strokeWidth={2} />
            <span>Reading file…</span>
          </div>
        ) : error ? (
          <div className="pi-inspector-inline-error">{error}</div>
        ) : preview?.binary ? (
          <div className="pi-inspector-muted-note">
            Binary file ({formatFileSize(preview.size)}) — text preview unavailable.
          </div>
        ) : preview ? (
          <>
            <pre className="pi-file-preview__code pi-mono">
              <code>{preview.content || "(empty file)"}</code>
            </pre>
            {preview.truncated ? (
              <div className="pi-inspector-muted-note">
                Preview truncated — open in editor to inspect the complete file.
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
