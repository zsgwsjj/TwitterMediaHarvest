/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import type { SelectableMedia } from '#domain/factories/tweetToSelectableMedias'
import { toErrorResult, toSuccessResult } from '#utils/result'
import {
  WebExtAction,
  WebExtMessage,
  WebExtMessageErrorResponse,
  WebExtMessagePayloadObject,
  WebExtMessagePayloadResponse,
} from './base'
import Joi from 'joi'

type GetTweetMediaMessagePayload = {
  tweetId: string
  screenName: string
}

export type GetTweetMediaResponsePayload = {
  shouldPrompt: boolean
  items: SelectableMedia[]
}

const payloadSchema: Joi.ObjectSchema<
  WebExtMessagePayloadObject<
    WebExtAction.GetTweetMedia,
    GetTweetMediaMessagePayload
  >
> = Joi.object({
  action: Joi.valid(WebExtAction.GetTweetMedia).required(),
  payload: Joi.object<GetTweetMediaMessagePayload>({
    tweetId: Joi.string().required(),
    screenName: Joi.string().required(),
  }).required(),
})

export class GetTweetMediaMessage implements WebExtMessage<
  WebExtAction.GetTweetMedia,
  GetTweetMediaMessagePayload,
  GetTweetMediaResponsePayload
> {
  constructor(readonly payload: GetTweetMediaMessagePayload) {}

  makeResponse(
    isOk: true,
    payload: GetTweetMediaResponsePayload
  ): WebExtMessagePayloadResponse<GetTweetMediaResponsePayload>
  makeResponse(isOk: false, reason: string): WebExtMessageErrorResponse
  makeResponse(
    ...args: [true, GetTweetMediaResponsePayload] | [false, string]
  ):
    | WebExtMessagePayloadResponse<GetTweetMediaResponsePayload>
    | WebExtMessageErrorResponse {
    const [isOk, payloadOrReason] = args
    return isOk
      ? { status: 'ok', payload: payloadOrReason }
      : { status: 'error', reason: payloadOrReason }
  }

  static validate(message: unknown): Result<GetTweetMediaMessage> {
    const { value, error } = payloadSchema.validate(message)

    return error
      ? toErrorResult(error)
      : toSuccessResult(new GetTweetMediaMessage(value.payload))
  }

  toObject(): WebExtMessagePayloadObject<
    WebExtAction.GetTweetMedia,
    GetTweetMediaMessagePayload
  > {
    return {
      action: WebExtAction.GetTweetMedia,
      payload: this.payload,
    }
  }
}
