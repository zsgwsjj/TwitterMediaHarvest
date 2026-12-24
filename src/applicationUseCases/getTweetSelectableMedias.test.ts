import { TweetIsNotFound } from '#domain/useCases/fetchTweetSolution'
import { Tweet } from '#domain/valueObjects/tweet'
import { TweetInfo } from '#domain/valueObjects/tweetInfo'
import { TweetMedia } from '#domain/valueObjects/tweetMedia'
import { TweetUser } from '#domain/valueObjects/tweetUser'
import { MockTweetResponseCache } from '#mocks/caches/tweetResponseCache'
import { MockFeatureSettingsRepository } from '#mocks/repositories/fetureSettings'
import { MockFetchTweetSolution } from '#mocks/useCases/fetchTweetSolution'
import { toErrorResult, toSuccessResult } from '#utils/result'
import { GetTweetSelectableMedias } from './getTweetSelectableMedias'

describe('GetTweetSelectableMedias', () => {
  const user = new TweetUser({
    userId: '1',
    displayName: 'Alice',
    screenName: 'alice',
    isProtected: false,
  })
  const tweetInfo = new TweetInfo({ screenName: 'alice', tweetId: '100' })

  const makeTweetWithPhotos = (count: number) =>
    new Tweet({
      id: '100',
      content: 'test',
      createdAt: new Date(2026, 0, 1),
      hashtags: [],
      user,
      images: Array.from({ length: count }, (_, index) =>
        TweetMedia.create({
          index,
          type: 'photo',
          url: `https://pbs.twimg.com/media/img${index}.jpg`,
        })
      ),
      videos: [],
    })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it.each([
    {
      name: 'prompts when setting is enabled and tweet has multiple media items',
      selectMediaToDownload: true,
      photoCount: 3,
      expectedShouldPrompt: true,
      expectedItemCount: 3,
    },
    {
      name: 'does not prompt when tweet has only a single media item',
      selectMediaToDownload: true,
      photoCount: 1,
      expectedShouldPrompt: false,
      expectedItemCount: 1,
    },
    {
      name: 'does not prompt when selectMediaToDownload is disabled',
      selectMediaToDownload: false,
      photoCount: 3,
      expectedShouldPrompt: false,
      expectedItemCount: 0,
    },
  ])(
    '$name',
    async ({
      selectMediaToDownload,
      photoCount,
      expectedShouldPrompt,
      expectedItemCount,
    }) => {
      const featureSettingsRepo = new MockFeatureSettingsRepository()
      const tweetCacheRepo = new MockTweetResponseCache()
      const solution = new MockFetchTweetSolution()

      jest.spyOn(featureSettingsRepo, 'get').mockResolvedValueOnce({
        autoRevealNsfw: false,
        includeVideoThumbnail: false,
        keyboardShortcut: true,
        convertGif: false,
        selectMediaToDownload,
      })
      jest
        .spyOn(tweetCacheRepo, 'get')
        .mockResolvedValueOnce(toSuccessResult(makeTweetWithPhotos(photoCount)))

      const useCase = new GetTweetSelectableMedias({
        featureSettingsRepo,
        tweetCacheRepo,
        solutionProvider: () => solution,
      })

      const result = await useCase.process({ tweetInfo })

      expect(result.shouldPrompt).toBe(expectedShouldPrompt)
      expect(result.items).toHaveLength(expectedItemCount)
    }
  )

  it('fetches via solution and caches tweet on cache miss', async () => {
    const featureSettingsRepo = new MockFeatureSettingsRepository()
    const tweetCacheRepo = new MockTweetResponseCache()
    const solution = new MockFetchTweetSolution()
    const tweet = makeTweetWithPhotos(2)

    jest.spyOn(featureSettingsRepo, 'get').mockResolvedValueOnce({
      autoRevealNsfw: false,
      includeVideoThumbnail: false,
      keyboardShortcut: true,
      convertGif: false,
      selectMediaToDownload: true,
    })
    jest
      .spyOn(tweetCacheRepo, 'get')
      .mockResolvedValueOnce(toSuccessResult(undefined))
    const saveSpy = jest.spyOn(tweetCacheRepo, 'save').mockResolvedValueOnce()
    jest
      .spyOn(solution, 'process')
      .mockResolvedValueOnce(toSuccessResult(tweet))

    const useCase = new GetTweetSelectableMedias({
      featureSettingsRepo,
      tweetCacheRepo,
      solutionProvider: () => solution,
    })

    const result = await useCase.process({ tweetInfo })

    expect(result.shouldPrompt).toBe(true)
    expect(result.items).toHaveLength(2)
    expect(saveSpy).toHaveBeenCalledWith(tweet)
  })

  it('returns shouldPrompt false when fetch fails on cache miss', async () => {
    const featureSettingsRepo = new MockFeatureSettingsRepository()
    const tweetCacheRepo = new MockTweetResponseCache()
    const solution = new MockFetchTweetSolution()

    jest.spyOn(featureSettingsRepo, 'get').mockResolvedValueOnce({
      autoRevealNsfw: false,
      includeVideoThumbnail: false,
      keyboardShortcut: true,
      convertGif: false,
      selectMediaToDownload: true,
    })
    jest
      .spyOn(tweetCacheRepo, 'get')
      .mockResolvedValueOnce(toSuccessResult(undefined))
    jest
      .spyOn(solution, 'process')
      .mockResolvedValueOnce(toErrorResult(new TweetIsNotFound('not found')))

    const useCase = new GetTweetSelectableMedias({
      featureSettingsRepo,
      tweetCacheRepo,
      solutionProvider: () => solution,
    })

    const result = await useCase.process({ tweetInfo })

    expect(result).toEqual({ shouldPrompt: false, items: [] })
  })
})
