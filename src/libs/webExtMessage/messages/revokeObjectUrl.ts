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
  WebExtMessageResponse,
} from './base'
import Joi from 'joi'

type RevokeObjectUrlMessagePayload = {
  url: string
}

const payloadSchema: Joi.ObjectSchema<
  WebExtMessagePayloadObject<
    WebExtAction.RevokeObjectUrl,
    RevokeObjectUrlMessagePayload
  >
> = Joi.object({
  action: Joi.valid(WebExtAction.RevokeObjectUrl).required(),
  payload: Joi.object<RevokeObjectUrlMessagePayload>({
    url: Joi.string().required(),
  }).required(),
})

export class RevokeObjectUrlMessage implements WebExtMessage<
  WebExtAction.RevokeObjectUrl,
  RevokeObjectUrlMessagePayload
> {
  constructor(readonly payload: RevokeObjectUrlMessagePayload) {}

  makeResponse(isOk: true): WebExtMessageResponse
  makeResponse(isOk: false, reason: string): WebExtMessageErrorResponse
  makeResponse(
    ...args: [true] | [false, string]
  ): WebExtMessageResponse | WebExtMessageErrorResponse {
    const [isOk, reason] = args
    return isOk ? { status: 'ok' } : { status: 'error', reason }
  }

  static validate(message: unknown): Result<RevokeObjectUrlMessage> {
    const { value, error } = payloadSchema.validate(message)

    return error
      ? toErrorResult(error)
      : toSuccessResult(new RevokeObjectUrlMessage(value.payload))
  }

  toObject(): WebExtMessagePayloadObject<
    WebExtAction.RevokeObjectUrl,
    RevokeObjectUrlMessagePayload
  > {
    return {
      action: WebExtAction.RevokeObjectUrl,
      payload: this.payload,
    }
  }
}
