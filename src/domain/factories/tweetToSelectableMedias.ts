/**
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import type { Tweet } from '#domain/valueObjects/tweet'
import type { TweetMedia } from '#domain/valueObjects/tweetMedia'
import type { TweetMediaFile } from '#domain/valueObjects/tweetMediaFile'

export const enum SelectableMediaType {
  Photo = 'photo',
  Video = 'video',
  Gif = 'gif',
}

export type SelectableMedia = {
  id: string
  type: SelectableMediaType
  thumbnailUrl: string
  mediaIndex: number
  thumbnailIndex?: number
  altText?: string
}

export const makeSelectableMediaId = (
  type: SelectableMediaType,
  mediaIndex: number
): string => `${type}:${mediaIndex}`

/**
 * Extracts available downloadable primary media items (photos, videos, GIFs)
 * in the exact visual order they appear on the tweet, paired with preview thumbnails.
 */
export const tweetToSelectableMedias = (tweet: Tweet): SelectableMedia[] => {
  const items: SelectableMedia[] = []
  let videoCursor = 0

  for (const image of tweet.images) {
    const {
      index: imageIndex,
      type,
      altText: imageAltText,
    } = image.mapBy(props => ({
      index: props.index,
      type: props.type,
      altText: props.altText,
    }))

    if (type === 'photo') {
      if (!image.isAvailable) continue
      items.push({
        id: makeSelectableMediaId(SelectableMediaType.Photo, imageIndex),
        type: SelectableMediaType.Photo,
        thumbnailUrl: image.getVariantUrl('small'),
        mediaIndex: imageIndex,
        ...(imageAltText ? { altText: imageAltText } : {}),
      })
      continue
    }

    if (type === 'thumbnail') {
      const video: TweetMedia | undefined = tweet.videos[videoCursor]
      videoCursor += 1
      if (!video || !video.isAvailable) continue

      const mediaType = video.isGif
        ? SelectableMediaType.Gif
        : SelectableMediaType.Video
      const { index: videoIndex, altText: videoAltText } = video.mapBy(
        props => ({
          index: props.index,
          altText: props.altText,
        })
      )
      const resolvedAlt = videoAltText ?? imageAltText

      items.push({
        id: makeSelectableMediaId(mediaType, videoIndex),
        type: mediaType,
        thumbnailUrl: image.getVariantUrl('small'),
        mediaIndex: videoIndex,
        thumbnailIndex: imageIndex,
        ...(resolvedAlt ? { altText: resolvedAlt } : {}),
      })
    }
  }

  return items
}

/**
 * Filters `TweetMediaFile` entries according to user-selected media IDs.
 * When `selectedIds` is undefined, all files are returned unchanged.
 * Video/GIF thumbnails are kept only when their parent video/GIF is selected.
 */
export const filterTweetMediaFilesBySelection = (
  tweet: Tweet,
  mediaFiles: TweetMediaFile[],
  selectedIds?: string[]
): TweetMediaFile[] => {
  if (selectedIds === undefined) return mediaFiles

  const selectedSet = new Set(selectedIds)
  const selectableItems = tweetToSelectableMedias(tweet)
  const selectedThumbnailIndices = new Set<number>()

  for (const item of selectableItems) {
    if (selectedSet.has(item.id) && item.thumbnailIndex !== undefined) {
      selectedThumbnailIndices.add(item.thumbnailIndex)
    }
  }

  return mediaFiles.filter(mediaFile => {
    const { type, serial } = mediaFile.mapBy(props => ({
      type: props.type,
      serial: props.serial,
    }))
    const mediaIndex = serial - 1

    switch (type) {
      case 'image':
        return selectedSet.has(
          makeSelectableMediaId(SelectableMediaType.Photo, mediaIndex)
        )
      case 'video':
        return selectedSet.has(
          makeSelectableMediaId(SelectableMediaType.Video, mediaIndex)
        )
      case 'gif':
        return selectedSet.has(
          makeSelectableMediaId(SelectableMediaType.Gif, mediaIndex)
        )
      case 'thumbnail':
        return selectedThumbnailIndices.has(mediaIndex)
    }
  })
}
