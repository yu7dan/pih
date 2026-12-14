import type { Store } from '../persistence/loading-store/store'

// Save the store before checkpointing on desktop and headless restarts.
export async function preserveStateBeforeUpdateRestart({
  store
}: {
  store: Pick<Store, 'flushPendingOrThrowAsync'>
}): Promise<void> {
  await store.flushPendingOrThrowAsync({ fullCheckpoint: true })
}
