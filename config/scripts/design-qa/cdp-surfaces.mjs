// Page-side surface automation for the hidden CDP screenshot matrix. Kept separate from the
// process lifecycle in cdp-hidden-screenshots.mjs.
import path from 'node:path'

export function createSurfaceRunner({ page, outDir, onlyIds, log, repoPath, createPiStubBin }) {
  async function setTheme(theme) {
    await page.evaluate(async (nextTheme) => {
      await window.__store.getState().updateSettings({ theme: nextTheme })
    }, theme)
    await page.waitForFunction(
      (expected) => document.documentElement.classList.contains('dark') === (expected === 'dark'),
      theme,
      { timeout: 15_000 }
    )
    await page.waitForTimeout(250)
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
    const piItem = page.getByRole('menuitem', { name: /^Pi(?:\s|$)/i }).first()
    await piItem.waitFor({ state: 'visible', timeout: 20_000 })
    await piItem.click({ force: true })
    const chat = page.locator('[data-native-chat-root="true"]').last()
    await chat.waitFor({ state: 'visible', timeout: 30_000 })
    await chat.getByRole('textbox').last().waitFor({ state: 'visible', timeout: 30_000 })
    await page.waitForTimeout(800)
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

  async function openSettingsPane(label) {
    await page.evaluate(() => {
      window.__store.getState().openSettingsPage()
    })
    const navButton = page
      .locator('[data-settings-sidebar] button')
      .filter({ hasText: label })
      .first()
    await navButton.waitFor({ state: 'visible', timeout: 20_000 })
    await navButton.click({ force: true })
    await page.waitForTimeout(500)
  }

  async function openBotsSettings() {
    const navButton = page
      .locator('[data-settings-sidebar] button')
      .filter({ hasText: /^Bots$/ })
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
    await page.waitForTimeout(250)

    if (manifest.seeded) {
      await shot('workspace-shell', theme, manifest)
      const chat = page.locator('[data-native-chat-root="true"]').last()
      if (await chat.isVisible().catch(() => false)) {
        await chat.scrollIntoViewIfNeeded().catch(() => {})
        await page.waitForTimeout(200)
        await shot('pi-chat', theme, manifest)
        await captureTree(theme, manifest)
      }
      await openCommandPalette()
      await shot('command-palette', theme, manifest)
      await closeOverlays()

      await openSettingsPane('Pi Ecosystem')
      await shot('settings-pi-ecosystem', theme, manifest)
      await openBotsSettings()
      await shot('settings-bots', theme, manifest)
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
  }

  return {
    seedWorkspaceAndPiChat,
    openPiChat,
    sendPiPrompt,
    captureTheme,
    captureHome,
    closeOverlays
  }
}
