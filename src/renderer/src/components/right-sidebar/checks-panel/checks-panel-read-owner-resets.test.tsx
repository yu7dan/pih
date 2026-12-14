// @vitest-environment happy-dom

import { act, useEffect, useReducer, useRef, type SetStateAction } from 'react'
import { createRoot } from 'react-dom/client'
import { fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ChecksDetailPollingPolicy } from '../../../../../shared/github/checks/checks-detail-polling-policy'
import { useChecksDetailTimer } from './refresh/use-checks-detail-timer'
import { useChecksPanelReviewData } from './review-data/use-checks-panel-review-data'
import { ChecksList } from './presentation/checks-list'
import { PRCommentsList } from './comments/comments-list'
import { TooltipProvider } from '@/components/ui/tooltip'
import type { PRComment } from '../../../../../shared/github/comments/comment-types'
import type { ChecksPanelPollingInput } from './refresh/use-checks-panel-polling'


Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

type FixtureFields<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends object
    ? { [Key in keyof T]?: FixtureFields<T[Key]> }
    : T

function testDouble<T>(value: FixtureFields<T>): T {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: each double supplies every field the hook or helper under test reads; the rest of the panel model is unused here.
  return value as T
}
const isCurrentAsyncResult = (): boolean => true
const fetchPRCheckDetails = vi.fn()
const gitLabProjectRefRef = { current: null }

let container: HTMLDivElement
let root: ReturnType<typeof createRoot>

beforeEach(() => {
  vi.useFakeTimers()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  vi.stubGlobal('api', {
    ...window.api,
    gh: { ...window.api?.gh, onWorkItemMutated: () => () => {} }
  })
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const repo = { id: 'repo-1', path: '/fixture/repo', executionHostId: null, connectionId: null }

function setters() {
  return {
    setChecks: vi.fn(),
    setChecksError: vi.fn(),
    setChecksLoading: vi.fn(),
    setComments: vi.fn(),
    setCommentsError: vi.fn(),
    setCommentsLoading: vi.fn()
  }
}

function TimerHost({
  model,
  requestIdentity,
  fetchChecks
}: {
  model: ChecksPanelPollingInput
  requestIdentity: string
  fetchChecks: () => Promise<void>
}): null {
  const modelRef = useRef(model)
  // Same order as the production polling hook: refresh the ref before the timer effect runs.
  useEffect(() => {
    modelRef.current = model
  })
  const policyRef = useRef(new ChecksDetailPollingPolicy())
  useChecksDetailTimer({
    model,
    modelRef,
    policyRef,
    requestIdentity,
    fetchChecks,
    fetchGitLabDetails: fetchChecks
  })
  return null
}

function timerModel(set: ReturnType<typeof setters>, gitLab: boolean): ChecksPanelPollingInput {
  return testDouble<ChecksPanelPollingInput>({
    ...set,
    activeGitLabReview: gitLab ? { number: 7, state: 'merged', status: 'success' } : null,
    pr: gitLab ? null : { number: 7, state: 'merged', checksStatus: 'success' },
    prNumber: gitLab ? null : 7,
    prCacheKey: 'cache',
    hostedReviewCacheKey: 'cache',
    repo,
    branch: 'feature',
    isPanelVisible: true,
    pollIntervalRef: { current: 60_000 },
    prevChecksRef: { current: '' }
  })
}

describe('checks timer resets', () => {
  it('keeps results and reads nothing more when its read identity is unchanged', async () => {
    const set = setters()
    const fetchChecks = vi.fn(async () => {})
    const model = timerModel(set, false)
    act(() =>
      root.render(<TimerHost model={model} requestIdentity="a" fetchChecks={fetchChecks} />)
    )
    await act(async () => vi.advanceTimersByTimeAsync(0))
    const reads = fetchChecks.mock.calls.length
    // A push-target-only change re-renders the panel without touching the checks read inputs.
    act(() =>
      root.render(<TimerHost model={{ ...model }} requestIdentity="a" fetchChecks={fetchChecks} />)
    )
    await act(async () => vi.advanceTimersByTimeAsync(1_000))
    expect(set.setChecks).not.toHaveBeenCalled()
    expect(set.setComments).not.toHaveBeenCalled()
    expect(fetchChecks).toHaveBeenCalledTimes(reads)
  })

  it('resets GitHub checks only, and reads them again, when the identity changes', async () => {
    const set = setters()
    const fetchChecks = vi.fn(async () => {})
    const model = timerModel(set, false)
    act(() =>
      root.render(<TimerHost model={model} requestIdentity="a" fetchChecks={fetchChecks} />)
    )
    await act(async () => vi.advanceTimersByTimeAsync(0))
    const reads = fetchChecks.mock.calls.length
    act(() =>
      root.render(<TimerHost model={model} requestIdentity="b" fetchChecks={fetchChecks} />)
    )
    await act(async () => vi.advanceTimersByTimeAsync(0))
    expect(set.setChecks).toHaveBeenCalledWith(null)
    // GitHub comments belong to their own read; a checks identity change must not strand them.
    expect(set.setComments).not.toHaveBeenCalled()
    expect(fetchChecks.mock.calls.length).toBeGreaterThan(reads)
  })

  it('resets GitLab comments with checks, since one read settles both', async () => {
    const set = setters()
    const fetchChecks = vi.fn(async () => {})
    const model = timerModel(set, true)
    act(() =>
      root.render(<TimerHost model={model} requestIdentity="a" fetchChecks={fetchChecks} />)
    )
    act(() =>
      root.render(<TimerHost model={model} requestIdentity="b" fetchChecks={fetchChecks} />)
    )
    expect(set.setChecks).toHaveBeenCalledWith(null)
    expect(set.setComments).toHaveBeenCalledWith(undefined)
  })
})

type ReviewDataModel = Parameters<typeof useChecksPanelReviewData>[0]

function ReviewDataHost({ model }: { model: ReviewDataModel }): null {
  useChecksPanelReviewData(model)
  return null
}

function reviewDataModel(
  set: ReturnType<typeof setters>,
  fetchPRComments: ReviewDataModel['fetchPRComments'],
  overrides: {
    headSha?: string
    prNumber?: number
    hostId?: NonNullable<ReviewDataModel['activeWorktree']>['hostId']
  } = {}
): ReviewDataModel {
  return testDouble<ReviewDataModel>({
    ...set,
    activeGitLabReview: null,
    branch: 'feature',
    fetchPRCheckDetails,
    fetchPRComments,
    gitLabProjectRefRef,
    isCurrentAsyncResult,
    isPanelVisible: true,
    pr: { number: overrides.prNumber ?? 7, headSha: overrides.headSha ?? 'sha-1' },
    prCacheKey: 'cache',
    prNumber: overrides.prNumber ?? 7,
    repo,
    activeWorktree: { id: 'wt', hostId: overrides.hostId ?? 'local' }
  })
}

describe('GitHub comments resets', () => {
  it('keeps comments, with no extra read, when only the worktree host representation changes', async () => {
    const set = setters()
    const fetchPRComments = vi.fn(async () => [])
    act(() => root.render(<ReviewDataHost model={reviewDataModel(set, fetchPRComments)} />))
    await act(async () => {})
    const reads = fetchPRComments.mock.calls.length
    set.setComments.mockClear()
    act(() =>
      root.render(
        <ReviewDataHost model={reviewDataModel(set, fetchPRComments, { hostId: 'ssh:fixture' })} />
      )
    )
    await act(async () => {})
    expect(set.setComments).not.toHaveBeenCalledWith(undefined)
    expect(fetchPRComments).toHaveBeenCalledTimes(reads)
  })

  it('resets and reads again when the comments read inputs change', async () => {
    const set = setters()
    const fetchPRComments = vi.fn(async () => [])
    act(() => root.render(<ReviewDataHost model={reviewDataModel(set, fetchPRComments)} />))
    await act(async () => {})
    const reads = fetchPRComments.mock.calls.length
    set.setComments.mockClear()
    act(() =>
      root.render(<ReviewDataHost model={reviewDataModel(set, fetchPRComments, { prNumber: 8 })} />)
    )
    await act(async () => {})
    expect(set.setComments).toHaveBeenNthCalledWith(1, undefined)
    expect(fetchPRComments).toHaveBeenCalledTimes(reads + 1)
  })
})

describe('comment draft owner', () => {
  it('keeps the text while comments reload and drops it for another pull request', () => {
    const comment = {
      id: 1,
      author: 'ann',
      authorAvatarUrl: '',
      body: 'Hi',
      createdAt: '',
      url: ''
    }
    const show = (selectionContextKey: string, comments: PRComment[]): void =>
      act(() =>
        root.render(
          <TooltipProvider>
            <PRCommentsList
              comments={comments}
              commentsError={null}
              commentsLoading={false}
              loadingSkeleton={comments.length === 0}
              selectionContextKey={selectionContextKey}
              onAddComment={async () => ({ ok: true })}
            />
          </TooltipProvider>
        )
      )
    const textarea = (): HTMLTextAreaElement | null => container.querySelector('textarea')

    show('cache::feature::acme/app::7::sha-1', [comment])
    act(() => container.querySelector<HTMLElement>('[aria-label="Add comment"]')!.click())
    act(() => {
      fireEvent.change(textarea()!, { target: { value: 'typed for 7' } })
    })
    show('cache::feature::acme/app::7::sha-2', [])
    expect(textarea()?.value).toBe('typed for 7')
    show('cache::feature::acme/app::7::sha-2', [comment])
    expect(textarea()?.value).toBe('typed for 7')
    show('cache::other::acme/app::8::sha-3', [])
    expect(textarea()).toBeNull()
  })

  it('keeps a typed reply when a push moves the pull request head', async () => {
    const fetchPRComments = vi.fn(async () => [
      { id: 1, author: 'ann', authorAvatarUrl: '', body: 'Hi', createdAt: '', url: '' }
    ])
    const set = setters()
    function Host({ headSha }: { headSha: string }): React.JSX.Element {
      const [comments, setComments] = useReducer(
        (
          current: PRComment[] | null | undefined,
          next: SetStateAction<PRComment[]> | null | undefined
        ) => (typeof next === 'function' ? next(current ?? []) : next),
        undefined
      )
      useChecksPanelReviewData({
        ...reviewDataModel(set, fetchPRComments, { headSha }),
        setComments
      })
      return (
        <TooltipProvider>
          <PRCommentsList
            comments={comments ?? []}
            commentsError={null}
            commentsLoading={false}
            loadingSkeleton={comments === undefined}
            selectionContextKey={`cache::feature::none::7::${headSha}`}
            onReply={async () => ({ ok: true })}
          />
        </TooltipProvider>
      )
    }
    const textarea = (): HTMLTextAreaElement | null => container.querySelector('textarea')

    act(() => root.render(<Host headSha="sha-1" />))
    await act(async () => {})
    act(() => fireEvent.click(screen.getByRole('button', { name: 'Reply' })))
    act(() => {
      fireEvent.change(textarea()!, { target: { value: 'typed reply' } })
    })
    act(() => root.render(<Host headSha="sha-2" />))
    await act(async () => {})
    expect(textarea()?.value).toBe('typed reply')
  })
})

describe('empty copy under a refresh banner', () => {
  function renderChecks(checksRead: boolean): void {
    act(() =>
      root.render(
        <ChecksList
          checks={[]}
          checksError={null}
          checksLoading={false}
          loadingSkeleton={false}
          checksRead={checksRead}
          checkDetailsContextKey="fixture"
          worktreeId="fixture-worktree"
        />
      )
    )
  }

  function renderComments(commentsRead: boolean): void {
    act(() =>
      root.render(
        <PRCommentsList
          comments={[]}
          commentsError={null}
          commentsLoading={false}
          loadingSkeleton={false}
          commentsRead={commentsRead}
        />
      )
    )
  }

  it('withholds "No checks configured" until a read confirms it', () => {
    renderChecks(false)
    expect(container.textContent).not.toContain('No checks configured')
    renderChecks(true)
    expect(container.textContent).toContain('No checks configured')
  })

  it('withholds "No comments" until a read confirms it', () => {
    renderComments(false)
    expect(container.textContent).not.toContain('No comments')
    renderComments(true)
    expect(container.textContent).toContain('No comments')
  })
})
