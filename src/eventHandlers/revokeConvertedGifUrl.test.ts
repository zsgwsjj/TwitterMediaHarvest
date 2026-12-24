import BrowserDownloadIsFailed from '#domain/events/BrowserDownloadFailed'
import DownloadCompleted from '#domain/events/DownloadCompleted'
import { DownloadConfig } from '#domain/valueObjects/downloadConfig'
import { DownloadRecord } from '#domain/valueObjects/downloadRecord'
import { TweetInfo } from '#domain/valueObjects/tweetInfo'
import ConflictAction from '#enums/ConflictAction'
import { MockEventPublisher } from '#mocks/eventPublisher'
import { MockDownloadRecordRepo } from '#mocks/repositories/downloadRecord'
import { toSuccessResult } from '#utils/result'
import {
  revokeConvertedGifUrl,
  revokeFailedConvertedGifUrl,
} from './revokeConvertedGifUrl'

describe('revokeConvertedGifUrl', () => {
  const tweetInfo = new TweetInfo({ screenName: 'alice', tweetId: '1' })
  const publisher = new MockEventPublisher()
  const makeConfig = (url: string) =>
    new DownloadConfig({
      url,
      filename: 'alice-1-01.gif',
      conflictAction: ConflictAction.Overwrite,
      saveAs: false,
    })

  it.each([
    {
      name: 'revokes blob URL for completed download',
      url: 'blob:chrome-extension://id/gif-1',
      shouldRevoke: true,
    },
    {
      name: 'ignores non-blob HTTP URL',
      url: 'https://video.twimg.com/tweet_video/abc.mp4',
      shouldRevoke: false,
    },
  ])('$name', async ({ url, shouldRevoke }) => {
    const repo = new MockDownloadRecordRepo()
    const record = new DownloadRecord({
      downloadId: 42,
      tweetInfo,
      downloadConfig: makeConfig(url),
      recordedAt: new Date(),
    })
    jest.spyOn(repo, 'getById').mockResolvedValueOnce(toSuccessResult(record))
    const revoke = jest.fn().mockResolvedValue(undefined)

    await revokeConvertedGifUrl(repo, { revoke })(
      new DownloadCompleted(42),
      publisher
    )

    if (shouldRevoke) {
      expect(revoke).toHaveBeenCalledWith(url)
    } else {
      expect(revoke).not.toHaveBeenCalled()
    }
  })

  it.each([
    {
      name: 'revokes blob URL when browser download fails to start',
      url: 'blob:chrome-extension://id/gif-2',
      shouldRevoke: true,
    },
    {
      name: 'ignores HTTP URL when browser download fails to start',
      url: 'https://video.twimg.com/tweet_video/abc.mp4',
      shouldRevoke: false,
    },
  ])('$name', async ({ url, shouldRevoke }) => {
    const revoke = jest.fn().mockResolvedValue(undefined)
    const event = new BrowserDownloadIsFailed({
      reason: 'failed',
      tweetInfo,
      config: makeConfig(url),
    })

    await revokeFailedConvertedGifUrl({ revoke })(event, publisher)

    if (shouldRevoke) {
      expect(revoke).toHaveBeenCalledWith(url)
    } else {
      expect(revoke).not.toHaveBeenCalled()
    }
  })
})
