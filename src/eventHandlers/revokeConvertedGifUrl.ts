/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import type { DomainEventHandler } from '#domain/eventPublisher'
import type { IDownloadRecordRepository } from '#domain/repositories/downloadRecord'
import type { ConvertGifUseCase } from '#domain/useCases/convertGif'

export const revokeConvertedGifUrl =
  (
    downloadRecordRepo: IDownloadRecordRepository,
    gifConverter: Pick<ConvertGifUseCase, 'revoke'>
  ): DomainEventHandler<DownloadEvent> =>
  async event => {
    const { value: record } = await downloadRecordRepo.getById(event.downloadId)
    if (!record) return

    const url = record.mapBy(props =>
      props.downloadConfig.mapBy(config => config.url)
    )
    if (url.startsWith('blob:')) {
      await gifConverter.revoke(url)
    }
  }

export const revokeFailedConvertedGifUrl =
  (
    gifConverter: Pick<ConvertGifUseCase, 'revoke'>
  ): DomainEventHandler<BrowserDownloadFailedEvent> =>
  async event => {
    const url = event.downloadConfig.mapBy(config => config.url)
    if (url.startsWith('blob:')) {
      await gifConverter.revoke(url)
    }
  }
