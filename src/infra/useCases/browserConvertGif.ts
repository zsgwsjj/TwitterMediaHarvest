/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import type {
  ConvertGifCommand,
  ConvertGifOutput,
  ConvertGifUseCase,
} from '#domain/useCases/convertGif'
import { convertVideoToGif } from '#libs/gifConverter'
import {
  ConvertGifMessage,
  RevokeObjectUrlMessage,
  sendMessage,
} from '#libs/webExtMessage'
import { ensureError } from '#utils/error'
import { toErrorResult, toSuccessResult } from '#utils/result'

const OFFSCREEN_DOCUMENT_PATH = 'offscreen.html'
const OFFSCREEN_JUSTIFICATION =
  'Convert X animated GIF MP4 videos to GIF images and manage Blob URLs for download.'

type OffscreenApi = {
  createDocument: (params: chrome.offscreen.CreateParameters) => Promise<void>
  closeDocument: () => Promise<void>
  hasDocument?: () => Promise<boolean>
}

export type BrowserConvertGifDeps = {
  getOffscreenApi?: () => OffscreenApi | undefined
  sendRuntimeMessage?: typeof sendMessage
  convertDirect?: (sourceUrl: string) => Promise<Blob>
  createObjectURL?: (blob: Blob) => string
  revokeObjectURL?: (url: string) => void
  hasDom?: () => boolean
}

const defaultGetOffscreenApi = (): OffscreenApi | undefined => {
  const chromeGlobal = globalThis.chrome
  if (!chromeGlobal?.offscreen) return undefined

  return {
    createDocument: params => chromeGlobal.offscreen.createDocument(params),
    closeDocument: () => chromeGlobal.offscreen.closeDocument(),
    hasDocument: async () => {
      if (typeof chromeGlobal.runtime?.getContexts !== 'function') return false
      const contexts = await chromeGlobal.runtime.getContexts({
        contextTypes: [chromeGlobal.runtime.ContextType.OFFSCREEN_DOCUMENT],
      })
      return contexts.length > 0
    },
  }
}

export class BrowserConvertGif implements ConvertGifUseCase {
  private readonly activeUrls = new Set<string>()
  private inFlightCount = 0
  private creatingDocument: Promise<void> | undefined

  private readonly getOffscreenApi: () => OffscreenApi | undefined
  private readonly sendRuntimeMessage: typeof sendMessage
  private readonly convertDirect: (sourceUrl: string) => Promise<Blob>
  private readonly createObjectURL: (blob: Blob) => string
  private readonly revokeObjectURL: (url: string) => void
  private readonly hasDom: () => boolean

  constructor(deps: BrowserConvertGifDeps = {}) {
    this.getOffscreenApi = deps.getOffscreenApi ?? defaultGetOffscreenApi
    this.sendRuntimeMessage = deps.sendRuntimeMessage ?? sendMessage
    this.convertDirect = deps.convertDirect ?? convertVideoToGif
    this.createObjectURL =
      deps.createObjectURL ?? (blob => URL.createObjectURL(blob))
    this.revokeObjectURL =
      deps.revokeObjectURL ?? (url => URL.revokeObjectURL(url))
    this.hasDom = deps.hasDom ?? (() => typeof document !== 'undefined')
  }

  async process(command: ConvertGifCommand): AsyncResult<ConvertGifOutput> {
    const offscreen = this.getOffscreenApi()
    if (offscreen) {
      return this.convertViaOffscreen(offscreen, command.sourceUrl)
    }

    if (this.hasDom()) {
      return this.convertDirectly(command.sourceUrl)
    }

    return toErrorResult(
      new Error('GIF conversion is not supported in this environment.')
    )
  }

  async revoke(url: string): Promise<void> {
    if (!this.activeUrls.delete(url)) return

    const offscreen = this.getOffscreenApi()
    if (offscreen) {
      try {
        await this.sendRuntimeMessage(new RevokeObjectUrlMessage({ url }))
      } catch {
        // Offscreen document may already be closed, which revokes its blob URLs.
      }

      if (this.activeUrls.size === 0 && this.inFlightCount === 0) {
        try {
          await offscreen.closeDocument()
        } catch {
          // Ignore if already closed.
        }
      }
      return
    }

    this.revokeObjectURL(url)
  }

  private async ensureOffscreenDocument(
    offscreen: OffscreenApi
  ): Promise<void> {
    if (offscreen.hasDocument && (await offscreen.hasDocument())) return

    if (!this.creatingDocument) {
      this.creatingDocument = offscreen
        .createDocument({
          url: OFFSCREEN_DOCUMENT_PATH,
          reasons: ['BLOBS'],
          justification: OFFSCREEN_JUSTIFICATION,
        })
        .catch(error => {
          // Ignore race if an offscreen document was already created.
          if (
            error instanceof Error &&
            error.message.includes('single offscreen document')
          ) {
            return
          }
          throw error
        })
        .finally(() => {
          this.creatingDocument = undefined
        })
    }

    await this.creatingDocument
  }

  private async convertViaOffscreen(
    offscreen: OffscreenApi,
    sourceUrl: string
  ): AsyncResult<ConvertGifOutput> {
    this.inFlightCount += 1
    try {
      await this.ensureOffscreenDocument(offscreen)
      const response = await this.sendRuntimeMessage(
        new ConvertGifMessage({ sourceUrl })
      )

      if (response.status === 'error') {
        return toErrorResult(new Error(response.reason))
      }

      this.activeUrls.add(response.payload.url)
      return toSuccessResult({ url: response.payload.url })
    } catch (error) {
      return toErrorResult(ensureError(error))
    } finally {
      this.inFlightCount -= 1
      if (this.activeUrls.size === 0 && this.inFlightCount === 0) {
        try {
          await offscreen.closeDocument()
        } catch {
          // Ignore if already closed.
        }
      }
    }
  }

  private async convertDirectly(
    sourceUrl: string
  ): AsyncResult<ConvertGifOutput> {
    try {
      const gifBlob = await this.convertDirect(sourceUrl)
      const url = this.createObjectURL(gifBlob)
      this.activeUrls.add(url)
      return toSuccessResult({ url })
    } catch (error) {
      return toErrorResult(ensureError(error))
    }
  }
}
