import { WebExtAction } from './base'
import { ConvertGifMessage } from './convertGif'
import { RevokeObjectUrlMessage } from './revokeObjectUrl'

describe('ConvertGifMessage', () => {
  it('serializes and validates a valid message', () => {
    const message = new ConvertGifMessage({
      sourceUrl: 'https://video.twimg.com/tweet_video/abc.mp4',
    })
    const serialized = message.toObject()

    expect(serialized).toEqual({
      action: WebExtAction.ConvertGif,
      payload: { sourceUrl: 'https://video.twimg.com/tweet_video/abc.mp4' },
    })

    const validated = ConvertGifMessage.validate(serialized)
    expect(validated.error).toBeUndefined()
    expect(validated.value?.payload).toEqual(message.payload)
  })

  it.each([
    {
      name: 'wrong action',
      input: { action: 'other', payload: { sourceUrl: 'https://a.com/x.mp4' } },
    },
    {
      name: 'invalid uri',
      input: {
        action: WebExtAction.ConvertGif,
        payload: { sourceUrl: 'not-a-url' },
      },
    },
    { name: 'missing payload', input: { action: WebExtAction.ConvertGif } },
  ])('rejects invalid input: $name', ({ input }) => {
    const result = ConvertGifMessage.validate(input)
    expect(result.error).toBeDefined()
  })

  it('builds ok and error responses', () => {
    const message = new ConvertGifMessage({
      sourceUrl: 'https://video.twimg.com/tweet_video/abc.mp4',
    })

    expect(message.makeResponse(true, { url: 'blob:gif-url' })).toEqual({
      status: 'ok',
      payload: { url: 'blob:gif-url' },
    })
    expect(message.makeResponse(false, 'failed')).toEqual({
      status: 'error',
      reason: 'failed',
    })
  })
})

describe('RevokeObjectUrlMessage', () => {
  it('serializes and validates a valid message', () => {
    const message = new RevokeObjectUrlMessage({ url: 'blob:gif-url' })
    const serialized = message.toObject()

    expect(serialized).toEqual({
      action: WebExtAction.RevokeObjectUrl,
      payload: { url: 'blob:gif-url' },
    })

    const validated = RevokeObjectUrlMessage.validate(serialized)
    expect(validated.error).toBeUndefined()
    expect(validated.value?.payload).toEqual(message.payload)
  })

  it.each([
    {
      name: 'wrong action',
      input: { action: 'other', payload: { url: 'blob:1' } },
    },
    {
      name: 'empty url',
      input: { action: WebExtAction.RevokeObjectUrl, payload: { url: '' } },
    },
    {
      name: 'missing payload',
      input: { action: WebExtAction.RevokeObjectUrl },
    },
  ])('rejects invalid input: $name', ({ input }) => {
    const result = RevokeObjectUrlMessage.validate(input)
    expect(result.error).toBeDefined()
  })
})
