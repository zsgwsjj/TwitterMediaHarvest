/**
 * @jest-environment jsdom
 */
import {
  type SelectableMedia,
  SelectableMediaType,
} from '#domain/factories/tweetToSelectableMedias'
import { openMediaPicker } from './mediaPicker'

describe('openMediaPicker', () => {
  const sampleItems: SelectableMedia[] = [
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
    {
      id: 'video:1',
      type: SelectableMediaType.Video,
      thumbnailUrl: 'https://pbs.twimg.com/ext_tw_video_thumb/c.jpg:small',
      mediaIndex: 1,
      thumbnailIndex: 2,
    },
  ]

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('selects all items by default and returns remaining items after toggling one off', async () => {
    const pickerPromise = openMediaPicker(sampleItems)

    const gifCard = document.querySelector<HTMLButtonElement>(
      '[data-testid="mh-picker-item-gif:0"]'
    )
    const confirmBtn = document.querySelector<HTMLButtonElement>(
      '[data-testid="mh-picker-confirm"]'
    )
    const count = document.querySelector('[data-testid="mh-picker-count"]')

    expect(count?.textContent).toBe('3 / 3')

    gifCard?.click()
    expect(count?.textContent).toBe('2 / 3')

    confirmBtn?.click()
    await expect(pickerPromise).resolves.toEqual(['photo:0', 'video:1'])
    expect(document.querySelector('[data-testid="mh-media-picker"]')).toBeNull()
  })

  it('toggles all items off and disables confirm button until at least one is selected', async () => {
    const pickerPromise = openMediaPicker(sampleItems)

    const toggleAllBtn = document.querySelector<HTMLButtonElement>(
      '[data-testid="mh-picker-toggle-all"]'
    )
    const confirmBtn = document.querySelector<HTMLButtonElement>(
      '[data-testid="mh-picker-confirm"]'
    )
    const photoCard = document.querySelector<HTMLButtonElement>(
      '[data-testid="mh-picker-item-photo:0"]'
    )

    toggleAllBtn?.click()
    expect(confirmBtn?.disabled).toBe(true)

    photoCard?.click()
    expect(confirmBtn?.disabled).toBe(false)

    confirmBtn?.click()
    await expect(pickerPromise).resolves.toEqual(['photo:0'])
  })

  it.each([
    {
      name: 'cancel button click',
      cancel: () =>
        document
          .querySelector<HTMLButtonElement>('[data-testid="mh-picker-cancel"]')
          ?.click(),
    },
    {
      name: 'overlay backdrop click',
      cancel: () =>
        document
          .querySelector<HTMLElement>('[data-testid="mh-media-picker"]')
          ?.click(),
    },
    {
      name: 'Escape key press',
      cancel: () =>
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })),
    },
  ])('resolves null on $name', async ({ cancel }) => {
    const pickerPromise = openMediaPicker(sampleItems)
    cancel()
    await expect(pickerPromise).resolves.toBeNull()
    expect(document.querySelector('[data-testid="mh-media-picker"]')).toBeNull()
  })
})
