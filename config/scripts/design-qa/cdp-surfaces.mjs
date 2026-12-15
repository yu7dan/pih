// Page-side surface automation for the hidden CDP screenshot matrix. Kept separate from the
// process lifecycle in cdp-hidden-screenshots.mjs.
import path from 'node:path'

export function createSurfaceRunner({ page, outDir, onlyIds, log, repoPath, createPiStubBin }) {
  let chatTabId = null
  const THEME_PRESETS = {
    light: { scheme: 'light', pih: 'monochrome' },
    dark: { scheme: 'dark', pih: 'monochrome' },
    'monochrome-light': { scheme: 'light', pih: 'monochrome' },
    'monochrome-dark': { scheme: 'dark', pih: 'monochrome' },
    'obsidian-dark': { scheme: 'dark', pih: 'obsidian-dark' },
    'warm-charcoal': { scheme: 'dark', pih: 'warm-charcoal' },
    'daylight-crystal': { scheme: 'light', pih: 'daylight-crystal' },
    'warm-alabaster': { scheme: 'light', pih: 'warm-alabaster' }
  }

  async function setTheme(theme) {
    const preset = THEME_PRESETS[theme] ?? THEME_PRESETS.light
    await page.evaluate(async ({ scheme, pih }) => {
      await window.__store.getState().updateSettings({ theme: scheme })
      try {
        window.localStorage.setItem('pih.appearance.theme', pih)
        window.dispatchEvent(
          new StorageEvent('storage', { key: 'pih.appearance.theme', newValue: pih })
        )
      } catch {}
    }, preset)
    await page.waitForFunction(
      (expected) => document.documentElement.classList.contains('dark') === (expected === 'dark'),
      preset.scheme,
      { timeout: 15_000 }
    )
    await page.waitForFunction(
      (expected) => document.documentElement.getAttribute('data-pih-theme') === expected,
      preset.pih,
      { timeout: 15_000 }
    )
    await page.waitForTimeout(300)
  }

  async function ensureTerminalView() {
    await page.evaluate(() => {
      const state = window.__store.getState()
      if (state.activeModal !== 'none') {
        state.closeModal()
      }
      if (state.activeView !== 'terminal') {
        state.setActiveView('terminal')
      }
    })
    await page.waitForTimeout(150)
  }

  async function seedWorkspaceAndPiChat() {
    const stub = createPiStubBin()
    const result = await page.evaluate(
      async ({ fixtureRepoPath, wrapperPath }) => {
        const store = window.__store
        if (!store) {
          throw new Error('window.__store unavailable')
        }
        const added = await window.api.repos.add({ path: fixtureRepoPath })
        if ('error' in added) {
          throw new Error(added.error)
        }
        const repoId = added.repo.id
        const state = store.getState()
        await state.fetchRepos({ runtimeEnvironmentId: null, throwOnError: true }).catch(() => {})
        await state.fetchWorktrees(repoId).catch(() => {})
        const current = store.getState()
        const repoWorktrees = current.worktreesByRepo[repoId] ?? []
        const primary = repoWorktrees.find((entry) => entry.isMainWorktree) ?? repoWorktrees[0]
        if (!primary) {
          throw new Error('Seeded fixture repo had no worktree')
        }
        current.setActiveWorktree(primary.id)
        await store.getState().updateSettings({
          nativeChatProviders: { pi: true },
          defaultTuiAgent: 'pi',
          agentCmdOverrides: { pi: `"${wrapperPath}"` },
          experimentalAppRail: false
        })
        const ui = store.getState()
        ui.markWorktreeCardsIntroNoticeSeen?.()
        ui.markWorktreeCardsV2IntroNoticeSeen?.()
        ui.markWorktreeCardsMinimalDisplayIntroSeen?.()
        ui.setWorktreeCardsMinimalDisplayIntroOpen?.(false)
        ui.dismissSetupScriptPrompt?.(`local\u0000${repoId}`)
        return { repoId, worktreeId: primary.id }
      },
      { fixtureRepoPath: repoPath, wrapperPath: stub.wrapperPath }
    )
    log(`seeded workspace ${result.worktreeId}`)
    await ensureTerminalView()
    return result
  }

  async function openPiChat() {
    // Use the real New tab menu so the Pi chat picks up the workspace's native-chat provider.
    const newTab = page.getByRole('button', { name: 'New tab', exact: true }).last()
    await newTab.click({ force: true })
    const createRowPi = page.locator('[data-create-row-item="pi-chat"]').first()
    const hasCreateRow = await createRowPi
      .waitFor({ state: 'visible', timeout: 8_000 })
      .then(() => true)
      .catch(() => false)
    if (hasCreateRow) {
      await createRowPi.click({ force: true })
    } else {
      const piItem = page.getByRole('menuitem', { name: /^(?:New Pi chat|Pi)(?:\s|$)/i }).first()
      await piItem.waitFor({ state: 'visible', timeout: 20_000 })
      await piItem.click({ force: true })
    }
    const chat = page.locator('[data-native-chat-root="true"]').last()
    await chat.waitFor({ state: 'visible', timeout: 30_000 })
    await chat.getByRole('textbox').last().waitFor({ state: 'visible', timeout: 30_000 })
    chatTabId = await page.evaluate(() => {
      const state = window.__store.getState()
      const tabs = state.unifiedTabsByWorktree[state.activeWorktreeId] ?? []
      const tab =
        tabs.find((candidate) => candidate.contentType === 'agent-session') ??
        tabs.find((candidate) => candidate.id === state.activeTabIdByGroup?.[state.activeGroupId])
      return tab?.id ?? null
    })
    await page.waitForTimeout(800)
  }

  async function focusPiChat() {
    if (!chatTabId) {
      return
    }
    await page.evaluate((tabId) => {
      const state = window.__store.getState()
      state.closeModal?.()
      state.closeSettingsPage?.()
      state.activateTab(tabId, { worktreeId: state.activeWorktreeId })
      state.setActiveView('terminal')
    }, chatTabId)
    await page
      .locator('[data-native-chat-root="true"]')
      .last()
      .waitFor({ state: 'visible', timeout: 15_000 })
      .catch(() => {})
    await page.waitForTimeout(400)
  }

  /** Makes a bot over runtime RPC and opens its Home chat from the sidebar; returns once its composer shows. */
  async function openProbeBotChat() {
    const created = await page.evaluate(async () => {
      const result = await window.api.runtime.call({
        method: 'bots.create',
        params: { name: 'Stream Probe' }
      })
      return result
    })
    log(`bot create: ${JSON.stringify(created).slice(0, 200)}`)
    const row = page.getByText('Stream Probe', { exact: true }).first()
    await row.waitFor({ state: 'visible', timeout: 30_000 })
    await row.click({ force: true })
    const chat = page.locator('[data-native-chat-root="true"]').last()
    await chat.waitFor({ state: 'visible', timeout: 30_000 })
    await chat.getByRole('textbox').last().waitFor({ state: 'visible', timeout: 30_000 })
    // Let the bot's first turn (if any) settle before probing.
    await page.waitForTimeout(4_000)
  }

  async function sendPromptText(text) {
    const chat = page.locator('[data-native-chat-root="true"]').last()
    const composer = chat.getByRole('textbox').last()
    await composer.click({ force: true })
    await page.keyboard.type(text)
    await page.keyboard.press('Enter')
  }

  async function sendPiPrompt() {
    const chat = page.locator('[data-native-chat-root="true"]').last()
    const composer = chat.getByRole('textbox').last()
    await composer.click({ force: true })
    await page.keyboard.type('Show the Pih design QA turn')
    const send = chat.getByRole('button', { name: 'Send', exact: true }).last()
    await send.click({ force: true })
    await chat
      .getByText('Pih shell surfaces look good in this pass.')
      .waitFor({ state: 'visible', timeout: 15_000 })
      .catch(() => {})
    await page.waitForTimeout(800)
  }

  async function openSettingsPane(label, paneId = label) {
    await page.evaluate(() => {
      window.__store.getState().openSettingsPage()
    })
    await page.locator('[data-settings-sidebar]').waitFor({ state: 'visible', timeout: 20_000 })
    const navButton = page
      .locator('[data-settings-sidebar] button')
      .filter({ hasText: label })
      .first()
    await navButton.waitFor({ state: 'visible', timeout: 20_000 })
    await navButton.click({ force: true })
    await page
      .locator(`[data-settings-section="${paneId}"]`)
      .first()
      .waitFor({ state: 'visible', timeout: 20_000 })
    await page.waitForTimeout(500)
  }

  async function openBotsSettings() {
    const navButton = page
      .locator('[data-settings-sidebar] button')
      .filter({ hasText: /^(Bots|Assistants)$/ })
      .first()
    const canClickNav = await navButton.isVisible().catch(() => false)
    await (canClickNav
      ? navButton.click({ force: true })
      : page.evaluate(() => {
          const state = window.__store.getState()
          state.openSettingsPage()
          state.openSettingsTarget({ pane: 'bots', repoId: null })
        }))
    await page.locator('[data-settings-section="bots"]').first().waitFor({
      state: 'visible',
      timeout: 20_000
    })
    await page.waitForTimeout(400)
  }

  async function openCommandPalette() {
    await page.evaluate(() => {
      window.__store.getState().openModal('worktree-palette')
    })
    await page.waitForSelector('[cmdk-input], [role="dialog"] input', { timeout: 20_000 })
    await page.waitForTimeout(500)
  }

  async function closeOverlays() {
    await page.evaluate(() => {
      const state = window.__store.getState()
      if (state.activeModal !== 'none') {
        state.closeModal()
      }
      if (state.activeView === 'settings') {
        state.closeSettingsPage()
      }
    })
    await page.waitForTimeout(150)
  }

  async function shot(id, theme, manifest) {
    if (onlyIds && !onlyIds.has(id)) {
      return
    }
    const filePath = path.join(outDir, `${id}.${theme}.png`)
    try {
      await page.screenshot({ path: filePath, animations: 'disabled', caret: 'hide' })
      manifest.shots.push({ id, theme, path: filePath })
      log(`shot ${id}.${theme}.png`)
    } catch (error) {
      const message = error instanceof Error ? error.message.split('\n')[0] : String(error)
      manifest.failures.push({ id, theme, error: message })
      log(`FAILED shot ${id}.${theme}: ${message}`)
    }
  }

  async function sendShellCommand() {
    const chat = page.locator('[data-native-chat-root="true"]').last()
    const composer = chat.getByRole('textbox').last()
    await composer.click({ force: true })
    await page.keyboard.type(`!printf 'Pih shell card\\n'`)
    const send = chat.getByRole('button', { name: 'Send', exact: true }).last()
    await send.click({ force: true })
    await page
      .locator('[data-native-chat-shell-card]')
      .first()
      .waitFor({ state: 'visible', timeout: 20_000 })
    await page.waitForTimeout(800)
  }

  async function captureOnboarding(theme, manifest) {
    await closeOverlays()
    await page.evaluate(async () => {
      const next = await window.api.onboarding.update({
        closedAt: null,
        outcome: null,
        lastCompletedStep: -1,
        checklist: { dismissed: false }
      })
      window.dispatchEvent(new CustomEvent('orca:onboarding-reopened', { detail: next }))
    })
    await page.locator('[data-onboarding-modal]').waitFor({ state: 'visible', timeout: 20_000 })
    await page.waitForTimeout(500)
    await shot('onboarding-welcome', theme, manifest)
    const continueButton = page
      .locator('[data-onboarding-modal] button')
      .filter({ hasText: /^Continue/ })
      .last()
    if (await continueButton.isVisible().catch(() => false)) {
      await continueButton.click({ force: true })
      await page.waitForTimeout(700)
      await shot('onboarding-theme', theme, manifest)
    }
    await page.evaluate(async () => {
      const next = await window.api.onboarding.update({
        closedAt: Date.now(),
        outcome: 'completed',
        lastCompletedStep: 5
      })
      window.dispatchEvent(new CustomEvent('orca:onboarding-reopened', { detail: next }))
    })
    await page.waitForTimeout(400)
  }

  async function captureLanding(theme, manifest) {
    const landing = await page.evaluate(() => {
      const state = window.__store.getState()
      const worktreeId = state.activeWorktreeId
      const sourceGroupId = state.activeGroupIdByWorktree?.[worktreeId] ?? null
      if (!worktreeId || !sourceGroupId) {
        return null
      }
      const groupId = state.createEmptySplitGroup(worktreeId, sourceGroupId, 'right', {
        activate: true,
        landing: true
      })
      return { worktreeId, groupId }
    })
    if (!landing) {
      return
    }
    await page
      .locator('.split-pane-landing')
      .first()
      .waitFor({ state: 'visible', timeout: 15_000 })
      .catch(() => {})
    await page.waitForTimeout(500)
    await shot('landing', theme, manifest)
    await page.evaluate(({ worktreeId, groupId }) => {
      window.__store.getState().closeEmptyGroup(worktreeId, groupId)
    }, landing)
    await page.waitForTimeout(250)
    await focusPiChat()
  }

  async function captureTree(theme, manifest) {
    const chat = page.locator('[data-native-chat-root="true"]').last()
    const treeToggle = chat.locator('[data-session-tree-toggle]').first()
    if (!(await treeToggle.isVisible().catch(() => false))) {
      return
    }
    await treeToggle.click({ force: true })
    await page.locator('[data-session-tree-host]').first().waitFor({
      state: 'visible',
      timeout: 15_000
    })
    await page
      .locator('[data-session-tree-row]')
      .first()
      .waitFor({ state: 'visible', timeout: 15_000 })
      .catch(() => {})
    await page.waitForTimeout(400)
    await shot('session-tree', theme, manifest)
    await treeToggle.click({ force: true })
    await page.waitForTimeout(150)
  }

  async function captureReducedMotion(theme, manifest) {
    await page.emulateMedia({ reducedMotion: 'reduce' }).catch(async () => {
      const cdp = await page.context().newCDPSession(page)
      await cdp
        .send('Emulation.setEmulatedMedia', {
          features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
        })
        .catch(() => {})
    })
    await page.waitForTimeout(300)
    await shot('reduced-motion', theme, manifest)
    await page.emulateMedia({ reducedMotion: 'no-preference' }).catch(async () => {
      const cdp = await page.context().newCDPSession(page)
      await cdp
        .send('Emulation.setEmulatedMedia', {
          features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }]
        })
        .catch(() => {})
    })
  }

  async function captureTheme(theme, manifest) {
    await setTheme(theme)
    await closeOverlays()
    await ensureTerminalView()
    await focusPiChat()
    await page.waitForTimeout(250)

    if (manifest.seeded) {
      await shot('workspace-shell', theme, manifest)
      const chat = page.locator('[data-native-chat-root="true"]').last()
      if (await chat.isVisible().catch(() => false)) {
        await chat.scrollIntoViewIfNeeded().catch(() => {})
        const hasShellCard = await page
          .locator('[data-native-chat-shell-card]')
          .first()
          .isVisible()
          .catch(() => false)
        if (!hasShellCard) {
          await sendShellCommand().catch(() => {})
        }
        await page.waitForTimeout(200)
        await shot('pi-chat', theme, manifest)
        const optionsTrigger = chat
          .getByRole('button', { name: /Auto-compaction|Thinking|Default/i })
          .last()
        if (await optionsTrigger.isVisible().catch(() => false)) {
          await optionsTrigger.click({ force: true })
          await page.waitForTimeout(500)
          await shot('pi-chat-options', theme, manifest)
          await page.keyboard.press('Escape')
          await page.waitForTimeout(200)
        }
        await captureLanding(theme, manifest)
        await captureTree(theme, manifest)
      }
      await openCommandPalette()
      await shot('command-palette', theme, manifest)
      const paletteInput = page.locator('[cmdk-input]').first()
      if (await paletteInput.isVisible().catch(() => false)) {
        await paletteInput.fill('open terminal')
        await page.waitForTimeout(500)
      }
      const openTerminal = page
        .locator('[cmdk-item]')
        .filter({ hasText: /^Open terminal/ })
        .first()
      if (await openTerminal.isVisible().catch(() => false)) {
        await openTerminal.click({ force: true })
        await page
          .locator('[data-terminal-tab-id]')
          .first()
          .waitFor({ state: 'visible', timeout: 20_000 })
          .catch(() => {})
        await page.waitForTimeout(700)
        await shot('terminal-on-demand', theme, manifest)
      } else {
        await closeOverlays()
      }
      await closeOverlays()
      await ensureTerminalView()
      await page.waitForTimeout(200)

      await openSettingsPane('Pi Ecosystem', 'pi-ecosystem')
      await shot('settings-pi-ecosystem', theme, manifest)
      await openSettingsPane('Appearance', 'appearance')
      await page
        .locator('[data-pih-theme-preview]')
        .first()
        .scrollIntoViewIfNeeded()
        .catch(() => {})
      await page.waitForTimeout(300)
      await shot('settings-appearance', theme, manifest)
      await openBotsSettings()
      await shot('settings-assistants', theme, manifest)
      await openSettingsPane('Multi-task collaboration', 'orchestration')
      await shot('settings-orchestration', theme, manifest)
      await openSettingsPane('Companions', 'companions')
      await shot('settings-companions', theme, manifest)
      await openSettingsPane('About', 'about')
      await shot('settings-about-legal', theme, manifest)
      await closeOverlays()
      await ensureTerminalView()
      await page.waitForTimeout(200)
    }

    await captureReducedMotion(theme, manifest)
  }

  async function captureHome(theme, manifest) {
    await setTheme(theme)
    await ensureTerminalView()
    await page.waitForTimeout(250)
    await shot('home-shell', theme, manifest)
    await captureOnboarding(theme, manifest)
  }

  return {
    sendPromptText,
    openProbeBotChat,
    setTheme,
    seedWorkspaceAndPiChat,
    openPiChat,
    sendPiPrompt,
    sendShellCommand,
    captureTheme,
    captureHome,
    closeOverlays
  }
}
