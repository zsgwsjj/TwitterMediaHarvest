/**
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { ValueObject } from './base'
import type { TweetUser } from './tweetUser'

type TweetMediaFileProps = {
  type: 'image' | 'thumbnail' | 'video' | 'gif'
  tweetUser: TweetUser
  tweetId: string
  source: string
  createdAt: Date
  /**
   * Start from 1.
   */
  serial: number
  hash: string
  /**
   * Start with '.'
   * @example `.jpg`, `.png`, `.mp4`, `.gif`
   */
  ext: string
}

export class TweetMediaFile extends ValueObject<TweetMediaFileProps> {
  get isVideo(): boolean {
    return this.props.type === 'video'
  }

  get isGif(): boolean {
    return this.props.type === 'gif'
  }

  get isThumbnail(): boolean {
    return this.props.type === 'thumbnail'
  }

  withExt(ext: string): TweetMediaFile {
    return new TweetMediaFile({
      ...this.props,
      ext,
    })
  }

  static create(props: TweetMediaFileProps) {
    return new TweetMediaFile(props)
  }
}
