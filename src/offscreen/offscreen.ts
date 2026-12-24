/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { convertVideoToGif } from '#libs/gifConverter'
import {
  ConvertGifMessage,
  RevokeObjectUrlMessage,
  WebExtAction,
  makeErrorResponse,
} from '#libs/webExtMessage'
import { ensureError } from '#utils/error'
import Browser from 'webextension-polyfill'

type OffscreenDeps = {
  convert: (sourceUrl: string) => Promise<Blob>
  createObjectURL: (blob: Blob) => string
  revokeObjectURL: (url: string) => void
}

const defaultDeps: OffscreenDeps = {
  convert: convertVideoToGif,
  createObjectURL: blob => URL.createObjectURL(blob),
  revokeObjectURL: url => URL.revokeObjectURL(url),
}

export const createOffscreenMessageHandler =
  (deps: OffscreenDeps = defaultDeps) =>
  (message: unknown): Promise<unknown> | undefined => {
    if (
      typeof message !== 'object' ||
      message === null ||
      !('action' in message)
    ) {
      return undefined
    }

    const { action } = message as { action: unknown }

    if (action === WebExtAction.ConvertGif) {
      return (async () => {
        const { value, error } = ConvertGifMessage.validate(message)
        if (error) return makeErrorResponse(error.message)

        try {
          const gifBlob = await deps.convert(value.payload.sourceUrl)
          const url = deps.createObjectURL(gifBlob)
          return value.makeResponse(true, { url })
        } catch (err) {
          return value.makeResponse(false, ensureError(err).message)
        }
      })()
    }

    if (action === WebExtAction.RevokeObjectUrl) {
      return (async () => {
        const { value, error } = RevokeObjectUrlMessage.validate(message)
        if (error) return makeErrorResponse(error.message)

        deps.revokeObjectURL(value.payload.url)
        return value.makeResponse(true)
      })()
    }

    return undefined
  }

if (typeof Browser?.runtime?.onMessage?.addListener === 'function') {
  Browser.runtime.onMessage.addListener(createOffscreenMessageHandler())
}
