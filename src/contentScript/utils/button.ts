/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import {
  CheckDownloadHistoryMessage,
  DownloadTweetMediaMessage,
  GetTweetMediaMessage,
  sendMessage,
} from '#libs/webExtMessage'
import { openMediaPicker } from '../components/mediaPicker'
import { getTweetInfoFromArticleChildElement } from './article'

type ButtonElement = HTMLElement

export const enum ButtonStatus {
  Downloading = 'downloading',
  Success = 'success',
  Error = 'error',
  Downloaded = 'downloaded',
}

const cleanButtonStatus = (button: HTMLElement) => {
  button.classList.remove(
    ButtonStatus.Downloading,
    ButtonStatus.Success,
    ButtonStatus.Error,
    ButtonStatus.Downloaded
  )
  return button
}

const setButtonStatus = (status: ButtonStatus) => (button: ButtonElement) => {
  cleanButtonStatus(button)
  button.classList.add(status)
  return button
}

const restoreIdleStatus = (button: ButtonElement, wasDownloaded: boolean) => {
  if (wasDownloaded) return setButtonStatus(ButtonStatus.Downloaded)(button)
  return cleanButtonStatus(button)
}

const isDownloadingButton = (button: ButtonElement) =>
  button.classList.contains('downloading')

const buttonClickHandler = async (e: MouseEvent) => {
  e.stopImmediatePropagation()
  const target = e.target
  if (!(target instanceof Element)) return

  const button = target.closest<HTMLElement>('.harvester')
  if (!button) return
  if (isDownloadingButton(button)) return

  const wasDownloaded = button.classList.contains(ButtonStatus.Downloaded)
  setButtonStatus(ButtonStatus.Downloading)(button)
  const { value, error } = getTweetInfoFromArticleChildElement(button)
  if (error) {
    // eslint-disable-next-line no-console
    console.error(error)
    return setButtonStatus(ButtonStatus.Error)(button)
  }

  const tweetProps = value.mapBy(props => props)
  let selectedMediaIds: string[] | undefined

  try {
    const mediaResponse = await sendMessage(
      new GetTweetMediaMessage(tweetProps)
    )
    if (
      mediaResponse?.status === 'ok' &&
      mediaResponse.payload.shouldPrompt &&
      mediaResponse.payload.items.length > 1
    ) {
      restoreIdleStatus(button, wasDownloaded)
      const picked = await openMediaPicker(mediaResponse.payload.items)
      if (!picked || picked.length === 0) return
      selectedMediaIds = picked
      setButtonStatus(ButtonStatus.Downloading)(button)
    }

    const message = new DownloadTweetMediaMessage({
      ...tweetProps,
      ...(selectedMediaIds ? { selectedMediaIds } : {}),
    })
    const response = await sendMessage(message)
    setButtonStatus(
      response?.status === 'ok' ? ButtonStatus.Success : ButtonStatus.Error
    )(button)
  } catch {
    setButtonStatus(ButtonStatus.Error)(button)
  }
}

export const makeButtonListener = <T extends ButtonElement>(button: T): T => {
  button.addEventListener('click', buttonClickHandler)
  return button
}

export const checkButtonStatus = <T extends ButtonElement>(button: T): T => {
  const { value, error } = getTweetInfoFromArticleChildElement(button)
  if (error) return button

  const message = new CheckDownloadHistoryMessage({ tweetId: value.tweetId })
  sendMessage(message).then(resp => {
    if (resp.status === 'error') return button
    if (isDownloadingButton(button)) return button
    if (resp.payload.isExist)
      return setButtonStatus(ButtonStatus.Downloaded)(button)
    if (!resp.payload.isExist) return cleanButtonStatus(button)
    return button
  })

  return button
}
