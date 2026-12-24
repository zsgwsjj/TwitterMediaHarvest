/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import {
  type SelectableMedia,
  SelectableMediaType,
} from '#domain/factories/tweetToSelectableMedias'
import { getText as i18n } from '#libs/i18n'

const enum PickerClass {
  Overlay = 'mh-picker-overlay',
  Light = 'mh-picker-light',
  Dialog = 'mh-picker-dialog',
  Header = 'mh-picker-header',
  Title = 'mh-picker-title',
  CloseBtn = 'mh-picker-close',
  Toolbar = 'mh-picker-toolbar',
  ToggleAllBtn = 'mh-picker-toggle-all',
  Count = 'mh-picker-count',
  Grid = 'mh-picker-grid',
  Card = 'mh-picker-card',
  CardSelected = 'mh-picker-card-selected',
  ThumbWrap = 'mh-picker-thumb-wrap',
  Thumb = 'mh-picker-thumb',
  Check = 'mh-picker-check',
  Badge = 'mh-picker-badge',
  BadgeGif = 'mh-picker-badge-gif',
  BadgeVideo = 'mh-picker-badge-video',
  BadgePhoto = 'mh-picker-badge-photo',
  Index = 'mh-picker-index',
  Footer = 'mh-picker-footer',
  CancelBtn = 'mh-picker-btn-cancel',
  ConfirmBtn = 'mh-picker-btn-confirm',
}

let activeClose: (() => void) | undefined

const isLightBackground = (): boolean => {
  try {
    const bg = window.getComputedStyle(document.body).backgroundColor
    const match = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
    if (!match) return false
    const [r, g, b] = [Number(match[1]), Number(match[2]), Number(match[3])]
    return r * 0.299 + g * 0.587 + b * 0.114 > 180
  } catch {
    return false
  }
}

const getBadgeLabel = (type: SelectableMediaType): string => {
  switch (type) {
    case SelectableMediaType.Gif:
      return 'GIF'
    case SelectableMediaType.Video:
      return 'VIDEO'
    case SelectableMediaType.Photo:
      return 'IMG'
  }
}

const getBadgeClass = (type: SelectableMediaType): PickerClass => {
  switch (type) {
    case SelectableMediaType.Gif:
      return PickerClass.BadgeGif
    case SelectableMediaType.Video:
      return PickerClass.BadgeVideo
    case SelectableMediaType.Photo:
      return PickerClass.BadgePhoto
  }
}

export const openMediaPicker = (
  items: SelectableMedia[]
): Promise<string[] | null> => {
  if (activeClose) activeClose()

  return new Promise(resolve => {
    const selected = new Set<string>(items.map(item => item.id))

    const overlay = document.createElement('div')
    overlay.className = isLightBackground()
      ? `${PickerClass.Overlay} ${PickerClass.Light}`
      : PickerClass.Overlay
    overlay.setAttribute('role', 'dialog')
    overlay.setAttribute('aria-modal', 'true')
    overlay.dataset.testid = 'mh-media-picker'

    const dialog = document.createElement('div')
    dialog.className = PickerClass.Dialog

    const header = document.createElement('div')
    header.className = PickerClass.Header

    const title = document.createElement('h2')
    title.className = PickerClass.Title
    title.textContent = i18n('Select media to download', 'mediaPicker')

    const closeBtn = document.createElement('button')
    closeBtn.type = 'button'
    closeBtn.className = PickerClass.CloseBtn
    closeBtn.setAttribute('aria-label', i18n('Cancel', 'mediaPicker'))
    closeBtn.textContent = '×'

    header.append(title, closeBtn)

    const toolbar = document.createElement('div')
    toolbar.className = PickerClass.Toolbar

    const toggleAllBtn = document.createElement('button')
    toggleAllBtn.type = 'button'
    toggleAllBtn.className = PickerClass.ToggleAllBtn
    toggleAllBtn.dataset.testid = 'mh-picker-toggle-all'

    const countEl = document.createElement('span')
    countEl.className = PickerClass.Count
    countEl.dataset.testid = 'mh-picker-count'

    toolbar.append(toggleAllBtn, countEl)

    const grid = document.createElement('div')
    grid.className = PickerClass.Grid

    const cardEntries: {
      id: string
      card: HTMLButtonElement
      check: HTMLSpanElement
    }[] = []

    items.forEach((item, idx) => {
      const card = document.createElement('button')
      card.type = 'button'
      card.className = `${PickerClass.Card} ${PickerClass.CardSelected}`
      card.dataset.testid = `mh-picker-item-${item.id}`
      card.setAttribute('aria-pressed', 'true')

      const thumbWrap = document.createElement('div')
      thumbWrap.className = PickerClass.ThumbWrap

      const img = document.createElement('img')
      img.className = PickerClass.Thumb
      img.src = item.thumbnailUrl
      img.alt = item.altText ?? ''
      img.loading = 'eager'
      img.referrerPolicy = 'no-referrer'

      const check = document.createElement('span')
      check.className = PickerClass.Check
      check.textContent = '✓'

      const indexBadge = document.createElement('span')
      indexBadge.className = PickerClass.Index
      indexBadge.textContent = `#${idx + 1}`

      const typeBadge = document.createElement('span')
      typeBadge.className = `${PickerClass.Badge} ${getBadgeClass(item.type)}`
      typeBadge.textContent = getBadgeLabel(item.type)

      thumbWrap.append(img, check, indexBadge, typeBadge)
      card.append(thumbWrap)

      card.addEventListener('click', e => {
        e.stopPropagation()
        if (selected.has(item.id)) {
          selected.delete(item.id)
        } else {
          selected.add(item.id)
        }
        syncState()
      })

      grid.append(card)
      cardEntries.push({ id: item.id, card, check })
    })

    const footer = document.createElement('div')
    footer.className = PickerClass.Footer

    const cancelBtn = document.createElement('button')
    cancelBtn.type = 'button'
    cancelBtn.className = PickerClass.CancelBtn
    cancelBtn.dataset.testid = 'mh-picker-cancel'
    cancelBtn.textContent = i18n('Cancel', 'mediaPicker')

    const confirmBtn = document.createElement('button')
    confirmBtn.type = 'button'
    confirmBtn.className = PickerClass.ConfirmBtn
    confirmBtn.dataset.testid = 'mh-picker-confirm'

    footer.append(cancelBtn, confirmBtn)
    dialog.append(header, toolbar, grid, footer)
    overlay.append(dialog)

    const syncState = () => {
      const allSelected = selected.size === items.length
      toggleAllBtn.textContent = allSelected
        ? i18n('Deselect all', 'mediaPicker')
        : i18n('Select all', 'mediaPicker')
      countEl.textContent = `${selected.size} / ${items.length}`

      const downloadLabel = i18n('Download', 'mediaPicker')
      confirmBtn.textContent =
        selected.size > 0
          ? `${downloadLabel} (${selected.size})`
          : downloadLabel
      confirmBtn.disabled = selected.size === 0

      for (const entry of cardEntries) {
        const isSelected = selected.has(entry.id)
        entry.card.classList.toggle(PickerClass.CardSelected, isSelected)
        entry.card.setAttribute('aria-pressed', String(isSelected))
      }
    }

    let settled = false
    const finish = (result: string[] | null) => {
      if (settled) return
      settled = true
      document.removeEventListener('keydown', onKeyDown, true)
      overlay.remove()
      if (activeClose === closeAsCancel) activeClose = undefined
      resolve(result)
    }

    const closeAsCancel = () => finish(null)
    activeClose = closeAsCancel

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        finish(null)
      }
    }

    dialog.addEventListener('click', e => e.stopPropagation())
    overlay.addEventListener('click', e => {
      e.stopPropagation()
      finish(null)
    })
    closeBtn.addEventListener('click', e => {
      e.stopPropagation()
      finish(null)
    })
    cancelBtn.addEventListener('click', e => {
      e.stopPropagation()
      finish(null)
    })
    toggleAllBtn.addEventListener('click', e => {
      e.stopPropagation()
      if (selected.size === items.length) {
        selected.clear()
      } else {
        for (const item of items) selected.add(item.id)
      }
      syncState()
    })
    confirmBtn.addEventListener('click', e => {
      e.stopPropagation()
      if (selected.size === 0) return
      const orderedSelection = items
        .map(item => item.id)
        .filter(id => selected.has(id))
      finish(orderedSelection)
    })

    syncState()
    document.addEventListener('keydown', onKeyDown, true)
    document.body.append(overlay)
  })
}
