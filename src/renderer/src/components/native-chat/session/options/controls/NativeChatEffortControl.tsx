import { useState } from 'react'
import { RotateCw } from 'lucide-react'
import { cn } from '@/lib/class-names'
import { translate } from '@/i18n/i18n'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import {
  isReadOnlySessionOptionValue,
  type SessionOptionDescriptor
} from '../../../../../../../shared/native-chat/input/native-chat-session-options'
import {
  nativeChatSessionChoiceLabel,
  nativeChatSessionChoiceShortLabel,
  nativeChatSessionOptionLabel
} from '../../../../../../../shared/native-chat/input/session-options/native-chat-session-option-labels'
import { sayNativeChatSessionOptionTranslated as say } from './native-chat-session-option-labels-text'
import { NativeChatSessionOptionWriteGroup } from './NativeChatSessionOptionWriteGroup'
import { NativeChatEffortSlider } from './NativeChatEffortSlider'
import { KNOWN_EFFORT_LEVELS } from '../../../../../../../shared/agent-session/options/view/effort-level-order'
import { TEXT_ACTION_DEFAULT_MODEL } from '../../../../../../../shared/agent-launch/picker/agent-launch-picker-text-action'
import { effortSliderLevels, nextEffortSliderLevel } from './native-chat-effort-levels'

const noEffortReason = (): string => say('noEffortLevels')
const thinkingDefault = (): string => translate('agentPicker.effortDefault', 'Default')

// Every thinking level name the slider can show, so its label column has one width.
const effortLabelSizers = (): string[] => [
  thinkingDefault(),
  ...KNOWN_EFFORT_LEVELS.map((value) =>
    nativeChatSessionChoiceShortLabel({ value, label: value }, say, 'effort')
  ),
  '—'
]

/** The disabled full-length track for a model without thinking levels, so every row keeps one shape. */
export function NativeChatNoEffortSlider({ className }: { className?: string }): React.JSX.Element {
  return (
    <NativeChatEffortSlider
      stops={[]}
      value={undefined}
      onValueChange={() => {}}
      ariaLabel={say('thinking')}
      emptyReason={noEffortReason()}
      labelSizers={effortLabelSizers()}
      className={className}
    />
  )
}

/** Thinking as a stepped off→max slider, with double-click and Alt+Arrow to cycle supported levels. */
export function NativeChatEffortControl({
  descriptor,
  gone,
  busy,
  reason,
  part,
  onSet
}: {
  descriptor: SessionOptionDescriptor
  gone: boolean
  busy: boolean
  reason: string | null
  /** Each part renders in its own slot, so focus order follows the footer left to right. */
  part: 'slider' | 'cycle'
  onSet: (value: string) => void
}): React.JSX.Element | null {
  const t = useTranslate()
  const choices = descriptor.kind.type === 'select' ? descriptor.kind.choices : []
  const current =
    descriptor.kind.type === 'select' && !gone ? descriptor.kind.currentValue : undefined
  const { stops } = effortSliderLevels(choices)
  const [remembered, setRemembered] = useState(current)
  if (current !== undefined && current !== remembered) {
    setRemembered(current)
  }
  // A single read-only level still shows on the track, as a disabled slider.
  const off = gone || !descriptor.settable || isReadOnlySessionOptionValue(descriptor)
  // In a launch draft no level chosen means the agent's own default (its sentinel stop); a live
  // session that hasn't reported its level stays unset.
  const level = current ?? stops.find((stop) => stop.value === TEXT_ACTION_DEFAULT_MODEL)?.value
  // A current value outside the stops (set by Arguments) is announced by name, not as a level.
  const unsetChoice = choices.find((choice) => choice.value === current && !stops.includes(choice))
  // A settled session that never reported its level runs the agent's own default; say so rather
  // than a dash. Not while its levels are still loading, nor once the option is gone.
  const agentDefault =
    descriptor.valueSource === 'unknown' &&
    current === undefined &&
    level === undefined &&
    !gone &&
    stops.length > 0 &&
    descriptor.disabledReason !== 'models-loading'
  const cycle = (): void => {
    if (off || busy) {
      return
    }
    const next = nextEffortSliderLevel(stops, current ?? level)
    if (next !== undefined && next !== current) {
      onSet(next)
    }
  }
  const slider = (
    <NativeChatSessionOptionWriteGroup busy={busy} className="flex min-w-0 flex-1">
      <NativeChatEffortSlider
        stops={
          gone
            ? []
            : stops.map((choice) => ({
                value: choice.value,
                label: nativeChatSessionChoiceShortLabel(choice, say, descriptor.id),
                name: nativeChatSessionChoiceLabel(choice, say, descriptor.id)
              }))
        }
        value={level}
        onValueChange={onSet}
        onCycle={cycle}
        ariaLabel={nativeChatSessionOptionLabel(descriptor, say)}
        emptyReason={reason ?? noEffortReason()}
        labelSizers={effortLabelSizers()}
        unsetLabel={
          unsetChoice
            ? nativeChatSessionChoiceLabel(unsetChoice, say, descriptor.id)
            : agentDefault
              ? undefined
              : stops.length && !gone
                ? say('notSet')
                : undefined
        }
        unsetText={agentDefault ? thinkingDefault() : undefined}
        disabled={off}
        busy={busy}
      />
    </NativeChatSessionOptionWriteGroup>
  )
  const cycleSlot =
    stops.length > 1 ? (
      <NativeChatSessionOptionWriteGroup busy={busy}>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={t('components.native-chat.composer.cycleThinking', 'Cycle thinking level')}
          title={t('components.native-chat.composer.cycleThinking', 'Cycle thinking level')}
          disabled={off || busy}
          onClick={cycle}
        >
          <RotateCw className={cn('size-3', busy && 'animate-spin')} />
        </Button>
      </NativeChatSessionOptionWriteGroup>
    ) : null
  return part === 'slider' ? slider : cycleSlot
}
