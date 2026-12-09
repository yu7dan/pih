import { type ReactNode } from "react";
import {
  Activity,
  Cpu,
  KeyRound,
  Keyboard,
  Palette,
  Puzzle,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useWorkbenchLayout, type SettingsSection } from "../../state/index.js";
import { resolveSpring, SPRING_SNAPPY, TACTILE_TAP } from "../primitives/index.js";
import { AppearanceSection } from "./AppearanceSection.js";
import { DaemonSection } from "./DaemonSection.js";
import { EcosystemSection } from "./EcosystemSection.js";
import { GeneralSection } from "./GeneralSection.js";
import { ModelsSection } from "./ModelsSection.js";
import { ProvidersSection } from "./ProvidersSection.js";
import { ShortcutsSection } from "./ShortcutsSection.js";
import { SETTINGS_NAV_ITEMS } from "./settings-helpers.js";

export interface SettingsViewProps {
  /** Optional controlled active section; defaults to `useWorkbenchLayout().settingsSection`. */
  readonly section?: SettingsSection;
  readonly onSectionChange?: (section: SettingsSection) => void;
  readonly onClose?: () => void;
  readonly className?: string;
}

const SECTION_ICONS: Record<SettingsSection, ReactNode> = {
  general: <SlidersHorizontal size={15} strokeWidth={1.65} />,
  appearance: <Palette size={15} strokeWidth={1.65} />,
  models: <Cpu size={15} strokeWidth={1.65} />,
  providers: <KeyRound size={15} strokeWidth={1.65} />,
  ecosystem: <Puzzle size={15} strokeWidth={1.65} />,
  shortcuts: <Keyboard size={15} strokeWidth={1.65} />,
  daemon: <Activity size={15} strokeWidth={1.65} />,
};

function renderSectionBody(section: SettingsSection): ReactNode {
  switch (section) {
    case "general":
      return <GeneralSection />;
    case "appearance":
      return <AppearanceSection />;
    case "models":
      return <ModelsSection />;
    case "providers":
      return <ProvidersSection />;
    case "ecosystem":
      return <EcosystemSection />;
    case "shortcuts":
      return <ShortcutsSection />;
    case "daemon":
      return <DaemonSection />;
  }
}

export function SettingsView({
  section,
  onSectionChange,
  onClose,
  className,
}: SettingsViewProps) {
  const layout = useWorkbenchLayout();
  const reducedMotion = useReducedMotion();
  const springSnappy = resolveSpring(SPRING_SNAPPY, reducedMotion);

  const activeSection = section ?? layout.settingsSection;
  const setActiveSection = onSectionChange ?? layout.setSettingsSection;
  const currentMeta =
    SETTINGS_NAV_ITEMS.find((item) => item.id === activeSection) ?? SETTINGS_NAV_ITEMS[0]!;

  return (
    <div className={["pi-settings-view", className ?? ""].filter(Boolean).join(" ")}>
      <aside className="pi-settings-rail" aria-label="Settings navigation">
        <div className="pi-settings-rail__header">
          <span className="pi-settings-rail__title">Settings</span>
          <kbd className="pi-kbd">⌘,</kbd>
        </div>

        <nav className="pi-settings-nav" role="tablist" aria-orientation="vertical">
          {SETTINGS_NAV_ITEMS.map((item) => {
            const isActive = item.id === activeSection;
            return (
              <motion.button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-active={isActive ? "true" : "false"}
                className="pi-settings-nav__item"
                whileTap={reducedMotion ? undefined : TACTILE_TAP}
                onClick={() => setActiveSection(item.id)}
              >
                {isActive ? (
                  <motion.span
                    layoutId="settings-nav-active"
                    className="pi-settings-nav__pill"
                    transition={springSnappy}
                  />
                ) : null}
                <span className="pi-settings-nav__content">
                  <span className="pi-settings-nav__icon" aria-hidden="true">
                    {SECTION_ICONS[item.id]}
                  </span>
                  <span>{item.label}</span>
                </span>
              </motion.button>
            );
          })}
        </nav>
      </aside>

      <div className="pi-settings-content">
        <header className="pi-settings-content__topbar">
          <div className="pi-settings-content__headings">
            <h2 className="pi-settings-content__title">{currentMeta.label}</h2>
            <p className="pi-settings-content__subtitle">{currentMeta.description}</p>
          </div>
          {onClose ? (
            <motion.button
              type="button"
              className="pi-settings-close-btn"
              aria-label="Close settings"
              title="Close (Esc)"
              whileTap={reducedMotion ? undefined : TACTILE_TAP}
              onClick={onClose}
            >
              <X size={16} strokeWidth={1.75} />
            </motion.button>
          ) : null}
        </header>

        <div className="pi-settings-scroll scrollbar-sleek">
          <div className="pi-settings-column">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeSection}
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 5 }}
                animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                exit={
                  reducedMotion
                    ? { opacity: 0, transition: { duration: 0.05 } }
                    : { opacity: 0, y: -3, transition: { duration: 0.075 } }
                }
                transition={springSnappy}
              >
                {renderSectionBody(activeSection)}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
