import {
  ConvertGifMessage,
  RevokeObjectUrlMessage,
  WebExtAction,
} from '#libs/webExtMessage'
import { createOffscreenMessageHandler } from './offscreen'

describe('createOffscreenMessageHandler', () => {
  const convert = jest.fn()
  const createObjectURL = jest.fn()
  const revokeObjectURL = jest.fn()
  const handler = createOffscreenMessageHandler({
    convert,
    createObjectURL,
    revokeObjectURL,
  })

  afterEach(() => {
    jest.resetAllMocks()
  })

  it.each([
    {
      name: 'unrelated action',
      message: { action: WebExtAction.DownloadMedia },
    },
    { name: 'null message', message: null },
    { name: 'primitive message', message: 'ping' },
  ])('ignores $name by returning undefined', ({ message }) => {
    expect(handler(message)).toBeUndefined()
  })

  it('converts video to GIF and returns object URL', async () => {
    const blob = new Blob(['GIF89a'], { type: 'image/gif' })
    convert.mockResolvedValueOnce(blob)
    createObjectURL.mockReturnValueOnce('blob:chrome-extension://id/gif-1')

    const msg = new ConvertGifMessage({
      sourceUrl: 'https://video.twimg.com/tweet_video/abc.mp4',
    })
    const response = await handler(msg.toObject())

    expect(convert).toHaveBeenCalledWith(
      'https://video.twimg.com/tweet_video/abc.mp4'
    )
    expect(createObjectURL).toHaveBeenCalledWith(blob)
    expect(response).toEqual({
      status: 'ok',
      payload: { url: 'blob:chrome-extension://id/gif-1' },
    })
  })

  it('returns error response when conversion throws', async () => {
    convert.mockRejectedValueOnce(new Error('decode failed'))

    const msg = new ConvertGifMessage({
      sourceUrl: 'https://video.twimg.com/tweet_video/bad.mp4',
    })
    const response = await handler(msg.toObject())

    expect(response).toEqual({
      status: 'error',
      reason: 'decode failed',
    })
  })

  it('revokes object URL on RevokeObjectUrlMessage', async () => {
    const msg = new RevokeObjectUrlMessage({
      url: 'blob:chrome-extension://id/gif-1',
    })
    const response = await handler(msg.toObject())

    expect(revokeObjectURL).toHaveBeenCalledWith(
      'blob:chrome-extension://id/gif-1'
    )
    expect(response).toEqual({ status: 'ok' })
  })
})
