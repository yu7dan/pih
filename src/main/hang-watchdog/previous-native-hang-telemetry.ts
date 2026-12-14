import type { NativeHangArtifact } from './native-hang-report'
import type { HangDetectionMarker } from './hang-detection-marker'
import {
  listNativeHangCaptures,
  nativeHangCaptureDirectory,
  readNativeHangCapture
} from './native-hang-capture-store'
import { reduceNativeHangSample } from './native-hang-capture'

export type NativeHangTelemetry = {
  native_top_frames?: string[]
  macos_build?: string
  menu_bar_icon?: boolean | null
  menu_bar_host?: NativeHangArtifact['menuBarHost']
}

export async function readPreviousNativeHangTelemetry(
  userDataPath: string,
  marker: HangDetectionMarker
): Promise<NativeHangTelemetry> {
  const directory = nativeHangCaptureDirectory(userDataPath)
  for (const file of await listNativeHangCaptures(directory)) {
    if (file.detectedAt !== marker.detectedAt) {
      continue
    }
    const capture = await readNativeHangCapture(directory, file.captureId)
    if (!capture || capture.artifact.pid !== marker.parentPid) {
      continue
    }
    const artifact = capture.artifact
    const macosBuild = /^OS Version:\s*(macOS \d+(?:\.\d+){0,3} \([A-Za-z0-9]+\))\s*$/m.exec(
      artifact.report
    )?.[1]
    return {
      native_top_frames: reduceNativeHangSample(artifact.report).stacks.flatMap((stack) =>
        stack.frames.map((frame) => `${frame.name} [${frame.module}]`)
      ),
      ...(macosBuild && macosBuild.length <= 64 ? { macos_build: macosBuild } : {}),
      menu_bar_icon: artifact.showMenuBarIcon,
      ...(artifact.menuBarHost ? { menu_bar_host: artifact.menuBarHost } : {})
    }
  }
  return {}
}
