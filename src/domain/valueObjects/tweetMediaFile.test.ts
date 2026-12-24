import { generateTweetUser } from '#utils/test/tweetUser'
import { TweetMediaFile } from './tweetMediaFile'

describe('TweetMediaFile', () => {
  const baseProps = {
    tweetUser: generateTweetUser(),
    tweetId: '123456',
    source: 'https://video.twimg.com/tweet_video/sample.mp4',
    createdAt: new Date(2026, 0, 1),
    serial: 1,
    hash: 'sample',
    ext: '.mp4',
  }

  it.each([
    {
      type: 'image' as const,
      isVideo: false,
      isGif: false,
      isThumbnail: false,
    },
    {
      type: 'thumbnail' as const,
      isVideo: false,
      isGif: false,
      isThumbnail: true,
    },
    { type: 'video' as const, isVideo: true, isGif: false, isThumbnail: false },
    { type: 'gif' as const, isVideo: false, isGif: true, isThumbnail: false },
  ])(
    'identifies type flags for $type',
    ({ type, isVideo, isGif, isThumbnail }) => {
      const file = TweetMediaFile.create({ ...baseProps, type })

      expect(file.isVideo).toBe(isVideo)
      expect(file.isGif).toBe(isGif)
      expect(file.isThumbnail).toBe(isThumbnail)
    }
  )

  it('creates an immutable copy with an updated extension', () => {
    const original = TweetMediaFile.create({ ...baseProps, type: 'gif' })
    const converted = original.withExt('.gif')

    expect(original.mapBy(props => props.ext)).toBe('.mp4')
    expect(converted.mapBy(props => props.ext)).toBe('.gif')
    expect(converted.isGif).toBe(true)
  })
})
