import { Tweet } from '#domain/valueObjects/tweet'
import { TweetMedia } from '#domain/valueObjects/tweetMedia'
import { generateTweetUser } from '#utils/test/tweetUser'
import {
  SelectableMediaType,
  filterTweetMediaFilesBySelection,
  tweetToSelectableMedias,
} from './tweetToSelectableMedias'
import { tweetToAvailableTweetMediaFiles } from './tweetToTweetMediaFiles'

describe('tweetToSelectableMedias', () => {
  const user = generateTweetUser()

  const makeMixedTweet = () =>
    new Tweet({
      id: '999',
      content: 'mixed media',
      createdAt: new Date(2026, 0, 1),
      hashtags: [],
      user,
      images: [
        TweetMedia.create({
          index: 0,
          type: 'photo',
          url: 'https://pbs.twimg.com/media/photo0.jpg',
          altText: 'first photo',
        }),
        TweetMedia.create({
          index: 1,
          type: 'thumbnail',
          url: 'https://pbs.twimg.com/tweet_video_thumb/gif1.jpg',
          altText: 'a gif',
        }),
        TweetMedia.create({
          index: 2,
          type: 'thumbnail',
          url: 'https://pbs.twimg.com/ext_tw_video_thumb/vid2.jpg',
        }),
        TweetMedia.create({
          index: 3,
          type: 'photo',
          url: 'https://pbs.twimg.com/media/photo3.png',
          available: false,
        }),
      ],
      videos: [
        TweetMedia.create({
          index: 0,
          type: 'gif',
          url: 'https://video.twimg.com/tweet_video/gif1.mp4',
          altText: 'a gif',
        }),
        TweetMedia.create({
          index: 1,
          type: 'video',
          url: 'https://video.twimg.com/ext_tw_video/vid2.mp4',
        }),
      ],
    })

  it('extracts available photo, gif, and video items in tweet order with preview thumbnails', () => {
    const tweet = makeMixedTweet()
    const items = tweetToSelectableMedias(tweet)

    expect(items).toEqual([
      {
        id: 'photo:0',
        type: SelectableMediaType.Photo,
        thumbnailUrl:
          'https://pbs.twimg.com/media/photo0?format=jpg&name=small',
        mediaIndex: 0,
        altText: 'first photo',
      },
      {
        id: 'gif:0',
        type: SelectableMediaType.Gif,
        thumbnailUrl: 'https://pbs.twimg.com/tweet_video_thumb/gif1.jpg:small',
        mediaIndex: 0,
        thumbnailIndex: 1,
        altText: 'a gif',
      },
      {
        id: 'video:1',
        type: SelectableMediaType.Video,
        thumbnailUrl: 'https://pbs.twimg.com/ext_tw_video_thumb/vid2.jpg:small',
        mediaIndex: 1,
        thumbnailIndex: 2,
      },
    ])
  })

  it.each([
    {
      name: 'undefined selection returns all media files unchanged',
      selectedIds: undefined,
      expectedHashes: ['photo0', 'gif1', 'vid2', 'gif1', 'vid2'],
    },
    {
      name: 'selecting only photo keeps photo only',
      selectedIds: ['photo:0'],
      expectedHashes: ['photo0'],
    },
    {
      name: 'selecting gif keeps gif and its paired thumbnail',
      selectedIds: ['gif:0'],
      expectedHashes: ['gif1', 'gif1'],
    },
    {
      name: 'selecting photo and video keeps photo, video, and video thumbnail',
      selectedIds: ['photo:0', 'video:1'],
      expectedHashes: ['photo0', 'vid2', 'vid2'],
    },
    {
      name: 'empty selection returns empty list',
      selectedIds: [],
      expectedHashes: [],
    },
  ])(
    'filterTweetMediaFilesBySelection: $name',
    ({ selectedIds, expectedHashes }) => {
      const tweet = makeMixedTweet()
      const allFiles = tweetToAvailableTweetMediaFiles(tweet)

      const filtered = filterTweetMediaFilesBySelection(
        tweet,
        allFiles,
        selectedIds
      )

      expect(filtered.map(f => f.mapBy(props => props.hash))).toEqual(
        expectedHashes
      )
    }
  )
})
