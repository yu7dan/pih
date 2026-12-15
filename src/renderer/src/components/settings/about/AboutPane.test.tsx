// @vitest-environment happy-dom

import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { AboutPane } from './AboutPane'

afterEach(() => {
  cleanup()
})

it('shows the Pih version, tagline, combined license, and required upstream attributions', async () => {
  const getVersion = vi.fn().mockResolvedValue('0.0.1')
  Object.defineProperty(window, 'api', {
    value: { updater: { getVersion } },
    configurable: true
  })

  render(<AboutPane />)

  await waitFor(() => expect(screen.getByText('v0.0.1')).toBeTruthy())
  expect(screen.getByText("Pi 的原生桌面端 / Pi's native desktop")).toBeTruthy()
  expect(screen.getByText('Combined work license: GPL-3.0-only')).toBeTruthy()
  expect(screen.getByText(/Built on Orca \(MIT\)/)).toBeTruthy()
  expect(screen.getByText(/Obsidian Prism \(GPL-3.0-only\) by RMvdesi/)).toBeTruthy()
  expect(screen.getByText(/not an official Obsidian Prism release/)).toBeTruthy()
  expect(screen.getByText(/https:\/\/github.com\/earendil-works\/pi/)).toBeTruthy()
  expect(screen.getByText('LICENSE')).toBeTruthy()
  expect(screen.getByText('NOTICE')).toBeTruthy()
  expect(screen.getByText('THIRD_PARTY_NOTICES.md')).toBeTruthy()
  expect(screen.getAllByText(/https:\/\/github.com\/yu7dan\/pih/).length).toBeGreaterThan(0)
})
