import { translate } from '@/i18n/i18n'

export const stepCopy = {
  welcome: {
    get title() {
      return translate('components.onboarding.flow.welcome.title', "Pi's native desktop")
    },
    get subtitle() {
      return translate(
        'components.onboarding.flow.welcome.subtitle',
        'Pih starts with one main Pi conversation. Your workspace, artifacts, and shell commands stay beside it — no agent picker, no Chat-vs-Terminal fork.'
      )
    }
  },
  agent_surface: {
    get title() {
      return translate('components.onboarding.flow.agentSurface.title', 'Start with Pi')
    },
    get subtitle() {
      return translate(
        'components.onboarding.flow.agentSurface.pickWhereAgentsOpen',
        'Pi is the default engine. A real terminal stays available on demand.'
      )
    }
  },
  agent_chat: {
    get title() {
      return translate('components.onboarding.flow.agentChat.title', 'Start with Pi')
    },
    get subtitle() {
      return translate(
        'components.onboarding.flow.agentChat.subtitle',
        'Pi opens in one main conversation. A real terminal stays available on demand.'
      )
    }
  },
  agent: {
    get title() {
      return translate('components.onboarding.flow.agentTerminal.title', 'Start with Pi')
    },
    get subtitle() {
      return translate(
        'components.onboarding.flow.agentTerminal.subtitle',
        'Pih runs Pi as your coding engine. Pi opens in every new workspace.'
      )
    }
  },
  theme: {
    get title() {
      return translate(
        'auto.components.onboarding.OnboardingFlow.f396db9f20',
        'Make it feel like home'
      )
    },
    get subtitle() {
      return translate('components.onboarding.theme.changeAnyTime', 'Change any time in Settings.')
    }
  },
  notifications: {
    get title() {
      return translate(
        'auto.components.onboarding.OnboardingFlow.b054332836',
        'Set up notifications'
      )
    },
    get subtitle() {
      return translate(
        'components.onboarding.flow.notifications.subtitle',
        'Pih will notify you when Pi is done or needs your input.'
      )
    }
  },
  integrations: {
    get title() {
      return translate(
        'auto.components.onboarding.OnboardingFlow.ae3b00ca82',
        'Set up GitHub tasks'
      )
    },
    get subtitle() {
      return translate(
        'auto.components.onboarding.OnboardingFlow.97c42cda00',
        'Install the GitHub CLI to:'
      )
    }
  },
  windows_terminal: {
    get title() {
      return translate(
        'auto.components.onboarding.OnboardingFlow.windowsTerminalTitle',
        'Set Windows terminal defaults'
      )
    },
    get subtitle() {
      return translate(
        'auto.components.onboarding.OnboardingFlow.windowsTerminalSubtitle',
        'Choose the DEFAULT Shell for new panes and how right-click behaves in the terminal.'
      )
    }
  }
} as const

export const stepTooltipLabels = {
  welcome: {
    get value() {
      return translate('components.onboarding.flow.stepTooltip.welcome', 'Welcome')
    }
  },
  agent_surface: {
    get value() {
      return translate('components.onboarding.flow.stepTooltip.agentSurface', 'Start with Pi')
    }
  },
  agent: {
    get value() {
      return translate('components.onboarding.flow.stepTooltip.agent', 'Pi')
    }
  },
  theme: {
    get value() {
      return translate('components.onboarding.flow.stepTooltip.theme', 'Appearance')
    }
  },
  windows_terminal: {
    get value() {
      return translate('components.onboarding.flow.stepTooltip.windowsTerminal', 'Windows Terminal')
    }
  },
  notifications: {
    get value() {
      return translate('components.onboarding.flow.stepTooltip.notifications', 'Notifications')
    }
  },
  integrations: {
    get value() {
      return translate('components.onboarding.flow.stepTooltip.integrations', 'Integrations')
    }
  }
} as const
