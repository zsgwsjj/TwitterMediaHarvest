/**
 * @jest-environment jsdom
 */
import { SelectableMediaType } from '#domain/factories/tweetToSelectableMedias'
import { WebExtAction } from '#libs/webExtMessage'
import { ButtonStatus, makeButtonListener } from './button'
import { waitFor } from '@testing-library/dom'
import { runtime } from 'webextension-polyfill'

afterEach(() => {
  jest.restoreAllMocks()
  document.body.innerHTML = ''
})

const renderButton = () => {
  document.body.innerHTML = `
    <article data-harvest-article>
      <div data-testid="User-Name">
        <a href="/alice/status/123"><time></time></a>
      </div>
      <button class="harvester">Download</button>
    </article>
  `
  return makeButtonListener(document.querySelector('button')!)
}

const enum RejectReason {
  Disconnected = 'disconnected message channel',
  MissingResp = 'missing response',
}

it.each([RejectReason.Disconnected, RejectReason.MissingResp])(
  'allows another download after a %s',
  async failure => {
    const button = renderButton()
    const send = jest.spyOn(runtime, 'sendMessage').mockClear()
    if (failure === RejectReason.Disconnected) {
      send.mockRejectedValueOnce(new Error('The message port closed.'))
    } else {
      send.mockResolvedValueOnce({
        status: 'ok',
        payload: { shouldPrompt: false, items: [] },
      })
      send.mockResolvedValueOnce(undefined)
    }
    send.mockResolvedValueOnce({
      status: 'ok',
      payload: { shouldPrompt: false, items: [] },
    })
    send.mockResolvedValueOnce({ status: 'ok' })

    button.click()
    expect(button).toHaveClass(ButtonStatus.Downloading)
    await waitFor(() => expect(button).toHaveClass(ButtonStatus.Error))
    expect(button).not.toHaveClass(ButtonStatus.Downloading)

    button.click()
    await waitFor(() => expect(button).toHaveClass(ButtonStatus.Success))
  }
)

describe('multi-media picker flow', () => {
  const multiMediaResponse = {
    status: 'ok',
    payload: {
      shouldPrompt: true,
      items: [
        {
          id: 'photo:0',
          type: SelectableMediaType.Photo,
          thumbnailUrl: 'https://pbs.twimg.com/media/a?format=jpg&name=small',
          mediaIndex: 0,
        },
        {
          id: 'gif:0',
          type: SelectableMediaType.Gif,
          thumbnailUrl: 'https://pbs.twimg.com/tweet_video_thumb/b.jpg:small',
          mediaIndex: 0,
          thumbnailIndex: 1,
        },
      ],
    },
  }

  it('opens picker and downloads only selected media items', async () => {
    const button = renderButton()
    const send = jest
      .spyOn(runtime, 'sendMessage')
      .mockClear()
      .mockResolvedValueOnce(multiMediaResponse)
      .mockResolvedValueOnce({ status: 'ok' })

    button.click()

    await waitFor(() =>
      expect(
        document.querySelector('[data-testid="mh-media-picker"]')
      ).not.toBeNull()
    )

    document
      .querySelector<HTMLButtonElement>(
        '[data-testid="mh-picker-item-photo:0"]'
      )
      ?.click()
    document
      .querySelector<HTMLButtonElement>('[data-testid="mh-picker-confirm"]')
      ?.click()

    await waitFor(() => expect(button).toHaveClass(ButtonStatus.Success))
    expect(send).toHaveBeenNthCalledWith(2, {
      action: WebExtAction.DownloadMedia,
      payload: {
        tweetId: '123',
        screenName: 'alice',
        selectedMediaIds: ['gif:0'],
      },
    })
  })

  it('restores button state without downloading when picker is cancelled', async () => {
    const button = renderButton()
    button.classList.add(ButtonStatus.Downloaded)
    const send = jest
      .spyOn(runtime, 'sendMessage')
      .mockClear()
      .mockResolvedValueOnce(multiMediaResponse)

    button.click()

    await waitFor(() =>
      expect(
        document.querySelector('[data-testid="mh-media-picker"]')
      ).not.toBeNull()
    )

    document
      .querySelector<HTMLButtonElement>('[data-testid="mh-picker-cancel"]')
      ?.click()

    await waitFor(() =>
      expect(
        document.querySelector('[data-testid="mh-media-picker"]')
      ).toBeNull()
    )
    expect(send).toHaveBeenCalledTimes(1)
    expect(button).toHaveClass(ButtonStatus.Downloaded)
    expect(button).not.toHaveClass(ButtonStatus.Downloading)
  })
})
