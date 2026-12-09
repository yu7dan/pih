import {
  AlertTriangle,
  ArrowDown,
  Check,
  ChevronRight,
  Command,
  Copy,
  ExternalLink,
  FileText,
  Folder,
  GitBranch,
  Info,
  Layers,
  PanelLeft,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Square,
  Sun,
  Terminal,
  Wrench,
  X,
  type LucideProps,
} from "lucide-react";

export interface IconProps extends Omit<LucideProps, "size"> {
  size?: number;
}

const DEFAULT_STROKE = 1.6;

export function ChevronRightIcon({ size = 13, strokeWidth = DEFAULT_STROKE, ...props }: IconProps) {
  return <ChevronRight size={size} strokeWidth={strokeWidth} aria-hidden="true" {...props} />;
}

export function CopyIcon({ size = 13, strokeWidth = DEFAULT_STROKE, ...props }: IconProps) {
  return <Copy size={size} strokeWidth={strokeWidth} aria-hidden="true" {...props} />;
}

export function CheckIcon({ size = 13, strokeWidth = 1.8, ...props }: IconProps) {
  return <Check size={size} strokeWidth={strokeWidth} aria-hidden="true" {...props} />;
}

export function CloseIcon({ size = 13, strokeWidth = DEFAULT_STROKE, ...props }: IconProps) {
  return <X size={size} strokeWidth={strokeWidth} aria-hidden="true" {...props} />;
}

export function TerminalIcon({ size = 13, strokeWidth = DEFAULT_STROKE, ...props }: IconProps) {
  return <Terminal size={size} strokeWidth={strokeWidth} aria-hidden="true" {...props} />;
}

export function FileIcon({ size = 13, strokeWidth = DEFAULT_STROKE, ...props }: IconProps) {
  return <FileText size={size} strokeWidth={strokeWidth} aria-hidden="true" {...props} />;
}

export function EditIcon({ size = 13, strokeWidth = DEFAULT_STROKE, ...props }: IconProps) {
  return <Pencil size={size} strokeWidth={strokeWidth} aria-hidden="true" {...props} />;
}

export function SearchIcon({ size = 14, strokeWidth = DEFAULT_STROKE, ...props }: IconProps) {
  return <Search size={size} strokeWidth={strokeWidth} aria-hidden="true" {...props} />;
}

export function WrenchIcon({ size = 13, strokeWidth = DEFAULT_STROKE, ...props }: IconProps) {
  return <Wrench size={size} strokeWidth={strokeWidth} aria-hidden="true" {...props} />;
}

export function AlertIcon({ size = 14, strokeWidth = DEFAULT_STROKE, ...props }: IconProps) {
  return <AlertTriangle size={size} strokeWidth={strokeWidth} aria-hidden="true" {...props} />;
}

export function InfoIcon({ size = 14, strokeWidth = DEFAULT_STROKE, ...props }: IconProps) {
  return <Info size={size} strokeWidth={strokeWidth} aria-hidden="true" {...props} />;
}

export function GitBranchIcon({ size = 13, strokeWidth = DEFAULT_STROKE, ...props }: IconProps) {
  return <GitBranch size={size} strokeWidth={strokeWidth} aria-hidden="true" {...props} />;
}

export function ArrowDownIcon({ size = 13, strokeWidth = DEFAULT_STROKE, ...props }: IconProps) {
  return <ArrowDown size={size} strokeWidth={strokeWidth} aria-hidden="true" {...props} />;
}

export function LayersIcon({ size = 13, strokeWidth = DEFAULT_STROKE, ...props }: IconProps) {
  return <Layers size={size} strokeWidth={strokeWidth} aria-hidden="true" {...props} />;
}

export function CommandIcon({ size = 13, strokeWidth = DEFAULT_STROKE, ...props }: IconProps) {
  return <Command size={size} strokeWidth={strokeWidth} aria-hidden="true" {...props} />;
}

export function SparkIcon({ size = 13, strokeWidth = DEFAULT_STROKE, ...props }: IconProps) {
  return <Sparkles size={size} strokeWidth={strokeWidth} aria-hidden="true" {...props} />;
}

export function SlidersIcon({ size = 13, strokeWidth = DEFAULT_STROKE, ...props }: IconProps) {
  return <SlidersHorizontal size={size} strokeWidth={strokeWidth} aria-hidden="true" {...props} />;
}

export function FolderIcon({ size = 13, strokeWidth = DEFAULT_STROKE, ...props }: IconProps) {
  return <Folder size={size} strokeWidth={strokeWidth} aria-hidden="true" {...props} />;
}

export function SunIcon({ size = 13, strokeWidth = DEFAULT_STROKE, ...props }: IconProps) {
  return <Sun size={size} strokeWidth={strokeWidth} aria-hidden="true" {...props} />;
}

export function SidebarIcon({ size = 13, strokeWidth = DEFAULT_STROKE, ...props }: IconProps) {
  return <PanelLeft size={size} strokeWidth={strokeWidth} aria-hidden="true" {...props} />;
}

export function StopIcon({ size = 12, strokeWidth = DEFAULT_STROKE, ...props }: IconProps) {
  return <Square size={size} strokeWidth={strokeWidth} fill="currentColor" aria-hidden="true" {...props} />;
}

export function PlusIcon({ size = 13, strokeWidth = DEFAULT_STROKE, ...props }: IconProps) {
  return <Plus size={size} strokeWidth={strokeWidth} aria-hidden="true" {...props} />;
}

export function ExternalLinkIcon({ size = 12, strokeWidth = DEFAULT_STROKE, ...props }: IconProps) {
  return <ExternalLink size={size} strokeWidth={strokeWidth} aria-hidden="true" {...props} />;
}
