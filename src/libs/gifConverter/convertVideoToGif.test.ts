/**
 * @jest-environment jsdom
 */
import { computeTargetDimensions, convertVideoToGif } from './convertVideoToGif'

describe('computeTargetDimensions', () => {
  it.each([
    {
      name: 'keeps original dimensions when within limit',
      videoWidth: 480,
      videoHeight: 320,
      maxDimension: 1280,
      expected: { width: 480, height: 320 },
    },
    {
      name: 'scales down landscape video exceeding max dimension',
      videoWidth: 2560,
      videoHeight: 1280,
      maxDimension: 1280,
      expected: { width: 1280, height: 640 },
    },
    {
      name: 'scales down portrait video exceeding max dimension',
      videoWidth: 800,
      videoHeight: 1600,
      maxDimension: 800,
      expected: { width: 400, height: 800 },
    },
  ])('$name', ({ videoWidth, videoHeight, maxDimension, expected }) => {
    expect(
      computeTargetDimensions(videoWidth, videoHeight, maxDimension)
    ).toEqual(expected)
  })
})

describe('convertVideoToGif', () => {
  const originalCreateObjectURL = URL.createObjectURL
  const originalRevokeObjectURL = URL.revokeObjectURL
  const originalFetch = global.fetch

  beforeEach(() => {
    URL.createObjectURL = jest.fn(() => 'blob:mock-video-url')
    URL.revokeObjectURL = jest.fn()
  })

  afterEach(() => {
    URL.createObjectURL = originalCreateObjectURL
    URL.revokeObjectURL = originalRevokeObjectURL
    global.fetch = originalFetch
    jest.restoreAllMocks()
  })

  const stubVideoAndCanvas = ({
    width,
    height,
    duration,
    shouldError = false,
  }: {
    width: number
    height: number
    duration: number
    shouldError?: boolean
  }) => {
    const drawImage = jest.fn()
    const getImageData = jest.fn(
      (_x: number, _y: number, w: number, h: number) => {
        const data = new Uint8ClampedArray(w * h * 4).fill(255)
        return { data, width: w, height: h } as ImageData
      }
    )

    const originalCreateElement = document.createElement.bind(document)
    jest
      .spyOn(document, 'createElement')
      .mockImplementation((tagName: string) => {
        const el = originalCreateElement(tagName)

        if (tagName === 'video') {
          const video = el as HTMLVideoElement
          let currentTimeValue = 0
          Object.defineProperties(video, {
            videoWidth: { value: width, configurable: true },
            videoHeight: { value: height, configurable: true },
            duration: { value: duration, configurable: true },
            currentTime: {
              get: () => currentTimeValue,
              set: (next: number) => {
                currentTimeValue = next
                queueMicrotask(() => video.dispatchEvent(new Event('seeked')))
              },
              configurable: true,
            },
          })
          video.load = jest.fn(() => {
            if (!video.getAttribute('src')) return
            queueMicrotask(() =>
              video.dispatchEvent(
                new Event(shouldError ? 'error' : 'loadeddata')
              )
            )
          })
          return video
        }

        if (tagName === 'canvas') {
          const canvas = el as HTMLCanvasElement
          canvas.getContext = jest.fn(
            () =>
              ({
                drawImage,
                getImageData,
              }) as unknown as CanvasRenderingContext2D
          ) as unknown as HTMLCanvasElement['getContext']
          return canvas
        }

        return el
      })

    return { drawImage, getImageData }
  }

  it('fetches MP4, extracts frames, encodes GIF blob, and revokes temp video URL', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      blob: async () => new Blob(['fake-mp4'], { type: 'video/mp4' }),
    })
    const { drawImage } = stubVideoAndCanvas({
      width: 8,
      height: 6,
      duration: 0.2,
    })

    const gifBlob = await convertVideoToGif(
      'https://video.twimg.com/tweet_video/sample.mp4',
      { fps: 10 }
    )

    expect(gifBlob).toBeInstanceOf(Blob)
    expect(gifBlob.type).toBe('image/gif')
    expect(gifBlob.size).toBeGreaterThan(20)
    expect(drawImage).toHaveBeenCalledTimes(2)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-video-url')
  })

  it('throws when fetching source video fails', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 404,
    })

    await expect(
      convertVideoToGif('https://video.twimg.com/tweet_video/missing.mp4')
    ).rejects.toThrow('Failed to fetch source video (status 404).')
  })

  it('revokes temporary video URL when video decoding fails', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      blob: async () => new Blob(['corrupt'], { type: 'video/mp4' }),
    })
    stubVideoAndCanvas({
      width: 8,
      height: 6,
      duration: 1,
      shouldError: true,
    })

    await expect(
      convertVideoToGif('https://video.twimg.com/tweet_video/corrupt.mp4')
    ).rejects.toThrow('Failed to decode video for GIF conversion.')

    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-video-url')
  })
})
