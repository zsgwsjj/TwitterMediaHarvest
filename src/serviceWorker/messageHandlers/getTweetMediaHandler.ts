/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { TweetInfo } from '#domain/valueObjects/tweetInfo'
import { GetTweetMediaMessage, makeErrorResponse } from '#libs/webExtMessage'
import {
  GetTweetSelectableMedias,
  type GetTweetSelectableMediasInfra,
} from '../../applicationUseCases/getTweetSelectableMedias'
import type { MessageContextHandler } from '../messageRouter'

const getTweetMediaHandler = (
  infraProvider: GetTweetSelectableMediasInfra
): MessageContextHandler => {
  const getTweetSelectableMedias = new GetTweetSelectableMedias(infraProvider)

  return async ctx => {
    const { value: message, error } = GetTweetMediaMessage.validate(ctx.message)
    if (error) return ctx.response(makeErrorResponse(error.message))

    const result = await getTweetSelectableMedias.process({
      tweetInfo: new TweetInfo({
        tweetId: message.payload.tweetId,
        screenName: message.payload.screenName,
      }),
      xTransactionIdProvider: undefined,
    })

    return ctx.response(message.makeResponse(true, result))
  }
}

export default getTweetMediaHandler
