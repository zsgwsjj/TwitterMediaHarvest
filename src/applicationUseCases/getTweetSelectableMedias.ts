/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import {
  type SelectableMedia,
  tweetToSelectableMedias,
} from '#domain/factories/tweetToSelectableMedias'
import type { ICache } from '#domain/repositories/cache'
import type { ISettingsRepository } from '#domain/repositories/settings'
import type { AsyncUseCase } from '#domain/useCases/base'
import {
  type FetchTweetSolution,
  type TransactionIdProvider,
  isTransactionIdConsumer,
} from '#domain/useCases/fetchTweetSolution'
import type { Tweet } from '#domain/valueObjects/tweet'
import type { TweetInfo } from '#domain/valueObjects/tweetInfo'
import type { FeatureSettings } from '#schema'
import { isErrorResult } from '#utils/result'

export type GetTweetSelectableMediasCommand = {
  tweetInfo: TweetInfo
  xTransactionIdProvider?: TransactionIdProvider
}

export type GetTweetSelectableMediasOutput = {
  shouldPrompt: boolean
  items: SelectableMedia[]
}

export type GetTweetSelectableMediasInfra = {
  featureSettingsRepo: ISettingsRepository<FeatureSettings>
  tweetCacheRepo: ICache<Tweet>
  solutionProvider: () => FetchTweetSolution
}

export class GetTweetSelectableMedias implements AsyncUseCase<
  GetTweetSelectableMediasCommand,
  GetTweetSelectableMediasOutput
> {
  constructor(readonly infra: GetTweetSelectableMediasInfra) {}

  async process({
    tweetInfo,
    xTransactionIdProvider,
  }: GetTweetSelectableMediasCommand): Promise<GetTweetSelectableMediasOutput> {
    const { selectMediaToDownload } = await this.infra.featureSettingsRepo.get()
    if (!selectMediaToDownload) {
      return { shouldPrompt: false, items: [] }
    }

    const tweet = await this.resolveTweet(tweetInfo, xTransactionIdProvider)
    if (!tweet) {
      return { shouldPrompt: false, items: [] }
    }

    const items = tweetToSelectableMedias(tweet)
    return {
      shouldPrompt: items.length > 1,
      items,
    }
  }

  private async resolveTweet(
    tweetInfo: TweetInfo,
    xTransactionIdProvider?: TransactionIdProvider
  ): Promise<Tweet | undefined> {
    const cached = await this.infra.tweetCacheRepo.get(tweetInfo.tweetId)
    if (cached.value) return cached.value

    const solution = this.infra.solutionProvider()
    const fetched = isTransactionIdConsumer(solution)
      ? await solution.process({
          tweetId: tweetInfo.tweetId,
          transactionIdProvider: xTransactionIdProvider,
        })
      : await solution.process({ tweetId: tweetInfo.tweetId })

    if (isErrorResult(fetched)) return undefined

    await this.infra.tweetCacheRepo.save(fetched.value)
    return fetched.value
  }
}
