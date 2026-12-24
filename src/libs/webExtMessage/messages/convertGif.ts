/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { toErrorResult, toSuccessResult } from '#utils/result'
import {
  WebExtAction,
  WebExtMessage,
  WebExtMessageErrorResponse,
  WebExtMessagePayloadObject,
  WebExtMessagePayloadResponse,
} from './base'
import Joi from 'joi'

type ConvertGifMessagePayload = {
  sourceUrl: string
}

type ConvertGifMessageResponsePayload = {
  url: string
}

const payloadSchema: Joi.ObjectSchema<
  WebExtMessagePayloadObject<WebExtAction.ConvertGif, ConvertGifMessagePayload>
> = Joi.object({
  action: Joi.valid(WebExtAction.ConvertGif).required(),
  payload: Joi.object<ConvertGifMessagePayload>({
    sourceUrl: Joi.string().uri().required(),
  }).required(),
})

export class ConvertGifMessage implements WebExtMessage<
  WebExtAction.ConvertGif,
  ConvertGifMessagePayload,
  ConvertGifMessageResponsePayload
> {
  constructor(readonly payload: ConvertGifMessagePayload) {}

  makeResponse(
    isOk: true,
    payload: ConvertGifMessageResponsePayload
  ): WebExtMessagePayloadResponse<ConvertGifMessageResponsePayload>
  makeResponse(isOk: false, reason: string): WebExtMessageErrorResponse
  makeResponse(
    ...args: [true, ConvertGifMessageResponsePayload] | [false, string]
  ):
    | WebExtMessagePayloadResponse<ConvertGifMessageResponsePayload>
    | WebExtMessageErrorResponse {
    const [isOk, payloadOrReason] = args
    return isOk
      ? { status: 'ok', payload: payloadOrReason }
      : { status: 'error', reason: payloadOrReason }
  }

  static validate(message: unknown): Result<ConvertGifMessage> {
    const { value, error } = payloadSchema.validate(message)

    return error
      ? toErrorResult(error)
      : toSuccessResult(new ConvertGifMessage(value.payload))
  }

  toObject(): WebExtMessagePayloadObject<
    WebExtAction.ConvertGif,
    ConvertGifMessagePayload
  > {
    return {
      action: WebExtAction.ConvertGif,
      payload: this.payload,
    }
  }
}
