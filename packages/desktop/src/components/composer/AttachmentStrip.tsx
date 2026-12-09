import { X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { formatBytes } from "../../lib/format.js";
import { resolveSpring, SPRING_SNAPPY } from "../primitives/index.js";

export interface AttachedImage {
  readonly id: string;
  readonly name: string;
  readonly size: number;
  readonly mimeType: string;
  readonly data: string;
  readonly previewUrl: string;
}

export const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

export function readImageFile(file: File): Promise<AttachedImage | null> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIdx = result.indexOf(",");
      if (commaIdx === -1) {
        resolve(null);
        return;
      }
      resolve({
        id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name || `image.${file.type.split("/")[1] || "png"}`,
        size: file.size,
        mimeType: file.type,
        data: result.slice(commaIdx + 1),
        previewUrl: result,
      });
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

export interface AttachmentStripProps {
  readonly attachments: readonly AttachedImage[];
  readonly onRemove: (id: string) => void;
}

export function AttachmentStrip({ attachments, onRemove }: AttachmentStripProps) {
  const reducedMotion = useReducedMotion();
  const transition = resolveSpring(SPRING_SNAPPY, reducedMotion);

  return (
    <AnimatePresence initial={false}>
      {attachments.length > 0 ? (
        <motion.div
          key="attachment-tray"
          className="pi-attachment-tray"
          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
          animate={reducedMotion ? { opacity: 1 } : { opacity: 1, height: "auto" }}
          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
          transition={transition}
        >
          <AnimatePresence initial={false}>
            {attachments.map((img) => (
              <motion.div
                key={img.id}
                layout={reducedMotion ? false : "position"}
                className="pi-attachment-chip"
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.92 }}
                animate={reducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
                transition={transition}
              >
                <img
                  src={img.previewUrl}
                  alt={img.name}
                  className="pi-attachment-thumb"
                />
                <span className="pi-attachment-meta">
                  <span className="pi-attachment-name">{img.name}</span>
                  <span className="pi-attachment-size pi-mono pi-tabular">
                    {formatBytes(img.size)}
                  </span>
                </span>
                <button
                  type="button"
                  className="pi-attachment-remove pi-interactive"
                  onClick={() => onRemove(img.id)}
                  aria-label={`Remove ${img.name}`}
                >
                  <X size={11} strokeWidth={1.7} />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
