import TweetApiFailed from '#domain/events/TweetApiFailed'
import TweetParsingFailed from '#domain/events/TweetParsingFailed'
import {
  InsufficientQuota,
  NoValidSolutionToken,
  TweetIsNotFound,
  TweetProcessingError,
} from '#domain/useCases/fetchTweetSolution'
import { FilenameSetting } from '#domain/valueObjects/filenameSetting'
import { Tweet } from '#domain/valueObjects/tweet'
import { TweetInfo } from '#domain/valueObjects/tweetInfo'
import { TweetMedia } from '#domain/valueObjects/tweetMedia'
import { TweetUser } from '#domain/valueObjects/tweetUser'
import AggregationToken from '#enums/AggregationToken'
import PatternToken from '#enums/patternToken'
import { MockTweetResponseCache } from '#mocks/caches/tweetResponseCache'
import { MockEventPublisher } from '#mocks/eventPublisher'
import { MockDownloadHistoryRepository } from '#mocks/repositories/downloadHistory'
import { MockDownloadSettingsRepository } from '#mocks/repositories/downloadSettings'
import { MockFeatureSettingsRepository } from '#mocks/repositories/fetureSettings'
import { MockFilenameSettingRepository } from '#mocks/repositories/filenameSetting'
import { MockDownloadMediaFile } from '#mocks/useCases/downloadMediaFile'
import { MockFetchTweetSolution } from '#mocks/useCases/fetchTweetSolution'
import { toErrorResult, toSuccessResult } from '#utils/result'
import { generateDownloadSettings } from '#utils/test/downloadSettings'
import { generateTweet } from '#utils/test/tweet'
import { DownloadTweetMedia } from './downloadTweetMedia'
import type { DownloaderBuilderMap } from './downloadTweetMedia'

describe('DownloadTweetMedia', () => {
  const mockDownloadHistoryRepo = new MockDownloadHistoryRepository()
  const mockFilenameSettingRepo = new MockFilenameSettingRepository()
  const mockDownloadSettingsRepo = new MockDownloadSettingsRepository()
  const mockFeatureSettingsRepo = new MockFeatureSettingsRepository()
  const mockDownloadMediaFile = new MockDownloadMediaFile()
  const mockTweetResponseCache = new MockTweetResponseCache()
  const mockDownloaderBuilder: DownloaderBuilderMap = {
    aria2: () => mockDownloadMediaFile,
    browser: () => mockDownloadMediaFile,
  }
  const mockEventPublisher = new MockEventPublisher()
  const mockNativeFetchTweetSolution = new MockFetchTweetSolution()
  const mockXTransactionIdProvider = async () => toSuccessResult('')

  const downloadTweetMedia = new DownloadTweetMedia({
    downloadHistoryRepo: mockDownloadHistoryRepo,
    filenameSettingRepo: mockFilenameSettingRepo,
    downloadSettingsRepo: mockDownloadSettingsRepo,
    featureSettingsRepo: mockFeatureSettingsRepo,
    downloaderBuilder: mockDownloaderBuilder,
    eventPublisher: mockEventPublisher,
    tweetCacheRepo: mockTweetResponseCache,
    solutionProvider: () => mockNativeFetchTweetSolution,
  })

  const mockTweetUser = new TweetUser({
    userId: 'user123',
    displayName: 'Test User',
    screenName: 'testuser',
    isProtected: false,
  })

  const mockTweet = new Tweet({
    content: '',
    id: '123',
    createdAt: new Date(),
    hashtags: ['test'],
    user: mockTweetUser,
    images: [],
    videos: [],
  })

  const mockTweetInfo = new TweetInfo({
    screenName: 'testuser',
    tweetId: '123',
  })

  const _mockFilenameSetting = new FilenameSetting({
    directory: 'downloads',
    groupBy: AggregationToken.Account,
    fileAggregation: true,
    noSubDirectory: false,
    filenamePattern: [
      PatternToken.Account,
      PatternToken.TweetId,
      PatternToken.Serial,
    ],
  })

  afterEach(() => {
    jest.resetAllMocks()
    jest.restoreAllMocks()
  })

  describe('process', () => {
    it('should successfully download tweet using browser downloader', async () => {
      jest
        .spyOn(mockNativeFetchTweetSolution, 'process')
        .mockResolvedValueOnce(toSuccessResult(mockTweet))

      const mockhistorySave = jest
        .spyOn(mockDownloadHistoryRepo, 'save')
        .mockResolvedValueOnce()

      const browserDownloaderBuilder = jest.spyOn(
        mockDownloaderBuilder,
        'browser'
      )
      const mockPublishAll = jest.spyOn(mockEventPublisher, 'publishAll')

      // Act
      const result = await downloadTweetMedia.process({
        tweetInfo: mockTweetInfo,
        xTransactionIdProvider: mockXTransactionIdProvider,
      })

      // Assert
      expect(result).toBe(true)
      expect(mockhistorySave).toHaveBeenCalled()
      expect(mockPublishAll).toHaveBeenCalled()
      expect(browserDownloaderBuilder).toHaveBeenCalled()

      browserDownloaderBuilder.mockRestore()
      browserDownloaderBuilder.mockReset()
    })

    it('should successfully download tweet using aria2 downloader', async () => {
      // Arrange
      jest.spyOn(mockDownloadSettingsRepo, 'get').mockResolvedValueOnce({
        ...generateDownloadSettings(),
        enableAria2: true,
        askWhereToSave: true,
      })

      jest.spyOn(mockDownloadHistoryRepo, 'save').mockResolvedValueOnce()

      const mockAria2DownloadBuilder = jest.spyOn(
        mockDownloaderBuilder,
        'aria2'
      )

      jest
        .spyOn(mockNativeFetchTweetSolution, 'process')
        .mockResolvedValueOnce(toSuccessResult(mockTweet))

      // Act
      const result = await downloadTweetMedia.process({
        tweetInfo: mockTweetInfo,
        xTransactionIdProvider: mockXTransactionIdProvider,
      })

      // Assert
      expect(result).toBe(true)
      expect(mockAria2DownloadBuilder).toHaveBeenCalled()
    })

    it('should handle tweet not found error', async () => {
      // Arrange
      const mockPublish = jest.spyOn(mockEventPublisher, 'publish')
      jest
        .spyOn(mockNativeFetchTweetSolution, 'process')
        .mockResolvedValueOnce(
          toErrorResult(new TweetIsNotFound('Tweet not found'))
        )

      // Act
      const result = await downloadTweetMedia.process({
        tweetInfo: mockTweetInfo,
        xTransactionIdProvider: mockXTransactionIdProvider,
      })

      // Assert
      expect(result).toBe(false)
      expect(mockPublish).toHaveBeenCalledWith(expect.any(TweetApiFailed))
    })

    it('should handle invalid token error', async () => {
      // Arrange
      const mockPublish = jest.spyOn(mockEventPublisher, 'publish')
      jest
        .spyOn(mockNativeFetchTweetSolution, 'process')
        .mockResolvedValueOnce(
          toErrorResult(new NoValidSolutionToken('Invalid token'))
        )

      // Act
      const result = await downloadTweetMedia.process({
        tweetInfo: mockTweetInfo,
        xTransactionIdProvider: mockXTransactionIdProvider,
      })

      // Assert
      expect(result).toBe(false)
      expect(mockPublish).toHaveBeenCalledWith(expect.any(TweetApiFailed))
    })

    it('should handle insufficient quota error', async () => {
      // Arrange
      const mockPublish = jest.spyOn(mockEventPublisher, 'publish')
      jest
        .spyOn(mockNativeFetchTweetSolution, 'process')
        .mockResolvedValueOnce(
          toErrorResult(new InsufficientQuota('Rate limit exceeded'))
        )

      // Act
      const result = await downloadTweetMedia.process({
        tweetInfo: mockTweetInfo,
        xTransactionIdProvider: mockXTransactionIdProvider,
      })

      // Assert
      expect(result).toBe(false)
      expect(mockPublish).toHaveBeenCalledWith(expect.any(TweetApiFailed))
    })

    it('should handle tweet processing error', async () => {
      // Arrange
      const mockPublish = jest.spyOn(mockEventPublisher, 'publish')
      jest
        .spyOn(mockNativeFetchTweetSolution, 'process')
        .mockResolvedValueOnce(
          toErrorResult(new TweetProcessingError('Failed to parse tweet'))
        )

      // Act
      const result = await downloadTweetMedia.process({
        tweetInfo: mockTweetInfo,
        xTransactionIdProvider: mockXTransactionIdProvider,
      })

      // Assert
      expect(result).toBe(false)
      expect(mockPublish).toHaveBeenCalledWith(expect.any(TweetParsingFailed))
    })

    it('should handle download history save error gracefully', async () => {
      // Arrange
      jest
        .spyOn(mockNativeFetchTweetSolution, 'process')
        .mockResolvedValueOnce(toSuccessResult(mockTweet))
      jest
        .spyOn(mockDownloadSettingsRepo, 'get')
        .mockResolvedValueOnce(generateDownloadSettings())

      jest
        .spyOn(mockDownloadHistoryRepo, 'save')
        .mockResolvedValueOnce(new Error('Save failed'))

      // Act
      const result = await downloadTweetMedia.process({
        tweetInfo: mockTweetInfo,
        xTransactionIdProvider: mockXTransactionIdProvider,
      })

      // Assert
      expect(result).toBe(true) // Should still succeed even if history save fails
    })

    it('should use tweet cache from cache repository', async () => {
      jest
        .spyOn(mockDownloadSettingsRepo, 'get')
        .mockResolvedValueOnce(generateDownloadSettings())

      jest.spyOn(mockDownloadMediaFile, 'process').mockResolvedValue()

      const mockCacheGet = jest
        .spyOn(mockTweetResponseCache, 'get')
        .mockResolvedValueOnce(toSuccessResult(generateTweet()))

      const mockSolutionProcess = jest.spyOn(
        mockNativeFetchTweetSolution,
        'process'
      )
      const mockhistorySave = jest
        .spyOn(mockDownloadHistoryRepo, 'save')
        .mockResolvedValueOnce()

      jest.spyOn(mockEventPublisher, 'publishAll')
      const result = await downloadTweetMedia.process({
        tweetInfo: mockTweetInfo,
        xTransactionIdProvider: mockXTransactionIdProvider,
      })

      expect(result).toBeTrue()
      expect(mockhistorySave).toHaveBeenCalledOnce()
      expect(mockSolutionProcess).not.toHaveBeenCalled()
      expect(mockCacheGet).toHaveBeenCalledOnce()
    })

    describe('GIF conversion', () => {
      const makeMediaTweet = (mediaType: 'gif' | 'video') =>
        new Tweet({
          content: '',
          id: '123',
          createdAt: new Date(2026, 0, 1),
          hashtags: [],
          user: mockTweetUser,
          images: [
            TweetMedia.create({
              index: 0,
              type: 'thumbnail',
              url: 'https://pbs.twimg.com/tweet_video_thumb/abc.jpg',
            }),
          ],
          videos: [
            TweetMedia.create({
              index: 0,
              type: mediaType,
              url: 'https://video.twimg.com/tweet_video/abc.mp4',
            }),
          ],
        })

      it.each([
        {
          name: 'converts GIF to .gif when convertGif is enabled with browser downloader',
          mediaType: 'gif' as const,
          convertGif: true,
          enableAria2: false,
          convertResult: toSuccessResult({
            url: 'blob:chrome-extension://id/converted-gif',
          }),
          expectConverterCalled: true,
          expectedUrl: 'blob:chrome-extension://id/converted-gif',
          expectedExt: '.gif',
        },
        {
          name: 'falls back to .mp4 when GIF conversion fails',
          mediaType: 'gif' as const,
          convertGif: true,
          enableAria2: false,
          convertResult: toErrorResult(new Error('decode failed')),
          expectConverterCalled: true,
          expectedUrl: 'https://video.twimg.com/tweet_video/abc.mp4',
          expectedExt: '.mp4',
        },
        {
          name: 'downloads .mp4 directly when convertGif is disabled',
          mediaType: 'gif' as const,
          convertGif: false,
          enableAria2: false,
          convertResult: toSuccessResult({
            url: 'blob:chrome-extension://id/unused',
          }),
          expectConverterCalled: false,
          expectedUrl: 'https://video.twimg.com/tweet_video/abc.mp4',
          expectedExt: '.mp4',
        },
        {
          name: 'skips GIF conversion when Aria2 downloader is enabled',
          mediaType: 'gif' as const,
          convertGif: true,
          enableAria2: true,
          convertResult: toSuccessResult({
            url: 'blob:chrome-extension://id/unused',
          }),
          expectConverterCalled: false,
          expectedUrl: 'https://video.twimg.com/tweet_video/abc.mp4',
          expectedExt: '.mp4',
        },
        {
          name: 'does not convert regular videos when convertGif is enabled',
          mediaType: 'video' as const,
          convertGif: true,
          enableAria2: false,
          convertResult: toSuccessResult({
            url: 'blob:chrome-extension://id/unused',
          }),
          expectConverterCalled: false,
          expectedUrl: 'https://video.twimg.com/tweet_video/abc.mp4',
          expectedExt: '.mp4',
        },
      ])(
        '$name',
        async ({
          mediaType,
          convertGif,
          enableAria2,
          convertResult,
          expectConverterCalled,
          expectedUrl,
          expectedExt,
        }) => {
          const mockGifConverter = {
            process: jest.fn().mockResolvedValue(convertResult),
            revoke: jest.fn().mockResolvedValue(undefined),
          }
          const useCase = new DownloadTweetMedia({
            downloadHistoryRepo: mockDownloadHistoryRepo,
            filenameSettingRepo: mockFilenameSettingRepo,
            downloadSettingsRepo: mockDownloadSettingsRepo,
            featureSettingsRepo: mockFeatureSettingsRepo,
            downloaderBuilder: mockDownloaderBuilder,
            eventPublisher: mockEventPublisher,
            tweetCacheRepo: mockTweetResponseCache,
            solutionProvider: () => mockNativeFetchTweetSolution,
            gifConverter: mockGifConverter,
          })

          jest
            .spyOn(mockTweetResponseCache, 'get')
            .mockResolvedValueOnce(toSuccessResult(makeMediaTweet(mediaType)))
          jest.spyOn(mockDownloadHistoryRepo, 'save').mockResolvedValueOnce()
          jest.spyOn(mockDownloadSettingsRepo, 'get').mockResolvedValueOnce({
            ...generateDownloadSettings(),
            enableAria2,
            askWhereToSave: false,
          })
          jest.spyOn(mockFeatureSettingsRepo, 'get').mockResolvedValueOnce({
            autoRevealNsfw: false,
            includeVideoThumbnail: false,
            keyboardShortcut: true,
            convertGif,
            selectMediaToDownload: true,
          })
          jest
            .spyOn(mockFilenameSettingRepo, 'get')
            .mockResolvedValueOnce(_mockFilenameSetting)

          const downloadSpy = jest
            .spyOn(mockDownloadMediaFile, 'process')
            .mockResolvedValue()

          const result = await useCase.process({
            tweetInfo: mockTweetInfo,
            xTransactionIdProvider: mockXTransactionIdProvider,
          })

          expect(result).toBe(true)
          expect(mockGifConverter.process).toHaveBeenCalledTimes(
            expectConverterCalled ? 1 : 0
          )
          expect(downloadSpy).toHaveBeenCalledTimes(1)

          const command = downloadSpy.mock.calls[0][0]
          const targetProps = command.target.mapBy(props => ({
            url: props.url,
            filename: props.filename,
          }))
          expect(targetProps.url).toBe(expectedUrl)
          expect(targetProps.filename.endsWith(expectedExt)).toBe(true)
        }
      )

      it('downloads only media matching selectedMediaIds when specified', async () => {
        const multiTweet = new Tweet({
          content: '',
          id: '123',
          createdAt: new Date(2026, 0, 1),
          hashtags: [],
          user: mockTweetUser,
          images: [
            TweetMedia.create({
              index: 0,
              type: 'photo',
              url: 'https://pbs.twimg.com/media/first.jpg',
            }),
            TweetMedia.create({
              index: 1,
              type: 'photo',
              url: 'https://pbs.twimg.com/media/second.jpg',
            }),
          ],
          videos: [],
        })

        jest
          .spyOn(mockTweetResponseCache, 'get')
          .mockResolvedValueOnce(toSuccessResult(multiTweet))
        jest.spyOn(mockDownloadHistoryRepo, 'save').mockResolvedValueOnce()
        jest.spyOn(mockDownloadSettingsRepo, 'get').mockResolvedValueOnce({
          ...generateDownloadSettings(),
          enableAria2: false,
          askWhereToSave: false,
        })
        jest.spyOn(mockFeatureSettingsRepo, 'get').mockResolvedValueOnce({
          autoRevealNsfw: false,
          includeVideoThumbnail: false,
          keyboardShortcut: true,
          convertGif: false,
          selectMediaToDownload: true,
        })
        jest
          .spyOn(mockFilenameSettingRepo, 'get')
          .mockResolvedValueOnce(_mockFilenameSetting)

        const downloadSpy = jest
          .spyOn(mockDownloadMediaFile, 'process')
          .mockResolvedValue()

        const result = await downloadTweetMedia.process({
          tweetInfo: mockTweetInfo,
          selectedMediaIds: ['photo:1'],
        })

        expect(result).toBe(true)
        expect(downloadSpy).toHaveBeenCalledTimes(1)
        const downloadedUrl = downloadSpy.mock.calls[0][0].target.mapBy(
          props => props.url
        )
        expect(downloadedUrl).toContain('second')
      })
    })
  })
})
