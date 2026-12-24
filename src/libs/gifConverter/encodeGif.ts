/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { GIFEncoder, applyPalette, quantize } from 'gifenc'

export type GifFrame = {
  data: Uint8ClampedArray | Uint8Array
  width: number
  height: number
  delayMs: number
}

export type EncodeGifOptions = {
  maxColors?: number
  /**
   * 0 means loop forever, -1 means play once.
   */
  repeat?: number
}

const DEFAULT_MAX_COLORS = 256
const DEFAULT_REPEAT = 0

export const encodeFramesToGif = (
  frames: GifFrame[],
  options: EncodeGifOptions = {}
): Uint8Array => {
  if (frames.length === 0) {
    throw new Error('Cannot encode GIF with zero frames.')
  }

  const maxColors = options.maxColors ?? DEFAULT_MAX_COLORS
  const repeat = options.repeat ?? DEFAULT_REPEAT
  const gif = GIFEncoder()

  frames.forEach((frame, frameIndex) => {
    const palette = quantize(frame.data, maxColors, { format: 'rgb565' })
    const indexedPixels = applyPalette(frame.data, palette, 'rgb565')

    gif.writeFrame(indexedPixels, frame.width, frame.height, {
      palette,
      delay: frame.delayMs,
      repeat: frameIndex === 0 ? repeat : undefined,
    })
  })

  gif.finish()
  return gif.bytes()
}
