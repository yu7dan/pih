import type {
  ArtifactCloudOperation,
  ArtifactCloudOptions,
  ArtifactListItem,
  ArtifactListOptions,
  ArtifactListPage,
  ArtifactPublishedLink,
  ArtifactPublishResult,
  ArtifactWriteRequest
} from '../../../shared/artifacts/artifacts'
import { SharingUnavailableOnHostError } from '../../../shared/remote-runtime/host-status/sharing-unavailable-on-host'

/** Cloud artifact publishing is removed in Pih; local artifacts remain intact. */
export class RuntimeArtifactController {
  hasService(): boolean {
    return false
  }

  list(_options: ArtifactListOptions): Promise<ArtifactCloudOperation<ArtifactListPage>> {
    return Promise.reject(new SharingUnavailableOnHostError())
  }

  getPublishedLink(
    _request: ArtifactCloudOptions & { sourceKey: string }
  ): Promise<ArtifactCloudOperation<ArtifactPublishedLink | null>> {
    return Promise.reject(new SharingUnavailableOnHostError())
  }

  share(_request: ArtifactWriteRequest): Promise<ArtifactCloudOperation<ArtifactListItem>> {
    return Promise.reject(new SharingUnavailableOnHostError())
  }

  publish(_request: ArtifactWriteRequest): Promise<ArtifactCloudOperation<ArtifactPublishResult>> {
    return Promise.reject(new SharingUnavailableOnHostError())
  }

  update(_request: ArtifactWriteRequest): Promise<ArtifactCloudOperation<ArtifactListItem>> {
    return Promise.reject(new SharingUnavailableOnHostError())
  }

  unshare(
    _request: ArtifactCloudOptions & { sourceKey: string }
  ): Promise<ArtifactCloudOperation<void>> {
    return Promise.reject(new SharingUnavailableOnHostError())
  }

  delete(_id: string, _options: ArtifactCloudOptions): Promise<ArtifactCloudOperation<void>> {
    return Promise.reject(new SharingUnavailableOnHostError())
  }
}
