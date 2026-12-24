import { SelectableMediaType } from '#domain/factories/tweetToSelectableMedias'
import { WebExtAction } from './base'
import { DownloadTweetMediaMessage } from './downloadTweetMedia'
import { GetTweetMediaMessage } from './getTweetMedia'

describe('GetTweetMediaMessage', () => {
  it('serializes and validates valid payload', () => {
    const message = new GetTweetMediaMessage({
      tweetId: '12345',
      screenName: 'alice',
    })
    const raw = message.toObject()

    expect(raw).toEqual({
      action: WebExtAction.GetTweetMedia,
      payload: { tweetId: '12345', screenName: 'alice' },
    })

    const validated = GetTweetMediaMessage.validate(raw)
    expect(validated.error).toBeUndefined()
    expect(validated.value?.payload).toEqual(message.payload)
  })

  it.each([
    {
      name: 'wrong action',
      input: { action: 'other', payload: { tweetId: '1', screenName: 'a' } },
    },
    {
      name: 'missing tweetId',
      input: {
        action: WebExtAction.GetTweetMedia,
        payload: { screenName: 'a' },
      },
    },
    { name: 'missing payload', input: { action: WebExtAction.GetTweetMedia } },
  ])('rejects invalid input: $name', ({ input }) => {
    expect(GetTweetMediaMessage.validate(input).error).toBeDefined()
  })

  it('builds ok and error responses', () => {
    const message = new GetTweetMediaMessage({
      tweetId: '12345',
      screenName: 'alice',
    })
    const payload = {
      shouldPrompt: true,
      items: [
        {
          id: 'photo:0',
          type: SelectableMediaType.Photo,
          thumbnailUrl: 'https://pbs.twimg.com/media/a?format=jpg&name=small',
          mediaIndex: 0,
        },
      ],
    }

    expect(message.makeResponse(true, payload)).toEqual({
      status: 'ok',
      payload,
    })
    expect(message.makeResponse(false, 'failed')).toEqual({
      status: 'error',
      reason: 'failed',
    })
  })
})

describe('DownloadTweetMediaMessage selectedMediaIds', () => {
  it.each([
    { name: 'without selectedMediaIds', selectedMediaIds: undefined },
    { name: 'with selectedMediaIds', selectedMediaIds: ['photo:0', 'gif:0'] },
  ])('validates payload $name', ({ selectedMediaIds }) => {
    const msg = new DownloadTweetMediaMessage({
      tweetId: '123',
      screenName: 'alice',
      ...(selectedMediaIds ? { selectedMediaIds } : {}),
    })

    const validated = DownloadTweetMediaMessage.validate(msg.toObject())
    expect(validated.error).toBeUndefined()
    expect(validated.value?.payload.selectedMediaIds).toEqual(selectedMediaIds)
  })
})
