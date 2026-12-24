/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { type GifFrame, encodeFramesToGif } from './encodeGif'

export type ConvertVideoToGifOptions = {
  fps?: number
  maxDurationSec?: number
  maxDimension?: number
  maxColors?: number
}

const DEFAULT_FPS = 15
const DEFAULT_MAX_DURATION_SEC = 60
const DEFAULT_MAX_DIMENSION = 1280
const SEEK_TOLERANCE_SEC = 0.001

export const computeTargetDimensions = (
  videoWidth: number,
  videoHeight: number,
  maxDimension: number = DEFAULT_MAX_DIMENSION
): { width: number; height: number } => {
  const longestSide = Math.max(videoWidth, videoHeight)
  const scale = longestSide > maxDimension ? maxDimension / longestSide : 1
  return {
    width: Math.max(1, Math.round(videoWidth * scale)),
    height: Math.max(1, Math.round(videoHeight * scale)),
  }
}

const waitForVideoEvent = (
  video: HTMLVideoElement,
  eventName: 'loadeddata' | 'seeked'
): Promise<void> =>
  new Promise((resolve, reject) => {
    const cleanup = () => {
      video.removeEventListener(eventName, onEvent)
      video.removeEventListener('error', onError)
    }

    const onEvent = () => {
      cleanup()
      resolve()
    }

    const onError = () => {
      cleanup()
      reject(new Error('Failed to decode video for GIF conversion.'))
    }

    video.addEventListener(eventName, onEvent, { once: true })
    video.addEventListener('error', onError, { once: true })
  })

export const convertVideoToGif = async (
  sourceUrl: string,
  options: ConvertVideoToGifOptions = {}
): Promise<Blob> => {
  const fps = options.fps ?? DEFAULT_FPS
  const maxDurationSec = options.maxDurationSec ?? DEFAULT_MAX_DURATION_SEC
  const maxDimension = options.maxDimension ?? DEFAULT_MAX_DIMENSION

  const response = await fetch(sourceUrl)
  if (!response.ok) {
    throw new Error(`Failed to fetch source video (status ${response.status}).`)
  }

  const videoBlob = await response.blob()
  const videoObjectUrl = URL.createObjectURL(videoBlob)
  const video = document.createElement('video')

  try {
    video.muted = true
    video.playsInline = true
    video.preload = 'auto'

    const loadedPromise = waitForVideoEvent(video, 'loadeddata')
    video.src = videoObjectUrl
    video.load()
    await loadedPromise

    if (video.videoWidth <= 0 || video.videoHeight <= 0) {
      throw new Error('Video has invalid dimensions.')
    }

    const rawDuration =
      Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0
    const duration = Math.min(rawDuration, maxDurationSec)
    const { width, height } = computeTargetDimensions(
      video.videoWidth,
      video.videoHeight,
      maxDimension
    )

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) {
      throw new Error('Failed to acquire 2D canvas context.')
    }

    const frameCount = Math.max(1, Math.round(duration * fps))
    const delayMs = Math.round(1000 / fps)
    const frames: GifFrame[] = []

    for (let i = 0; i < frameCount; i++) {
      const targetTime =
        duration > 0 ? Math.min(i / fps, Math.max(0, duration - 0.001)) : 0

      if (Math.abs(video.currentTime - targetTime) > SEEK_TOLERANCE_SEC) {
        const seekedPromise = waitForVideoEvent(video, 'seeked')
        video.currentTime = targetTime
        await seekedPromise
      }

      ctx.drawImage(video, 0, 0, width, height)
      const imageData = ctx.getImageData(0, 0, width, height)
      frames.push({
        data: imageData.data,
        width,
        height,
        delayMs,
      })
    }

    const gifBytes = encodeFramesToGif(frames, { maxColors: options.maxColors })
    return new Blob([new Uint8Array(gifBytes)], { type: 'image/gif' })
  } finally {
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(videoObjectUrl)
  }
}
