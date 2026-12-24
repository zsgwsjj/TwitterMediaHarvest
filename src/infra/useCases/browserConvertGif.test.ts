import { WebExtAction } from '#libs/webExtMessage'
import { BrowserConvertGif } from './browserConvertGif'

describe('BrowserConvertGif', () => {
  const sourceUrl = 'https://video.twimg.com/tweet_video/sample.mp4'

  describe('via Chromium offscreen document', () => {
    it('creates offscreen document, converts GIF, and closes after revoking last URL', async () => {
      let documentOpen = false
      const createDocument = jest.fn(async () => {
        documentOpen = true
      })
      const closeDocument = jest.fn(async () => {
        documentOpen = false
      })
      const hasDocument = jest.fn(async () => documentOpen)
      const sendRuntimeMessage = jest.fn(async message => {
        const obj = message.toObject()
        if (obj.action === WebExtAction.ConvertGif) {
          return {
            status: 'ok' as const,
            payload: { url: 'blob:chrome-extension://id/1' },
          }
        }
        return { status: 'ok' as const }
      })

      const converter = new BrowserConvertGif({
        getOffscreenApi: () => ({ createDocument, closeDocument, hasDocument }),
        sendRuntimeMessage: sendRuntimeMessage as never,
      })

      const result = await converter.process({ sourceUrl })

      expect(result.error).toBeUndefined()
      expect(result.value).toEqual({ url: 'blob:chrome-extension://id/1' })
      expect(createDocument).toHaveBeenCalledTimes(1)
      expect(closeDocument).not.toHaveBeenCalled()

      await converter.revoke('blob:chrome-extension://id/1')

      expect(sendRuntimeMessage).toHaveBeenCalledTimes(2)
      expect(closeDocument).toHaveBeenCalledTimes(1)
    })

    it('returns error result and closes offscreen document on conversion error', async () => {
      const createDocument = jest.fn(async () => undefined)
      const closeDocument = jest.fn(async () => undefined)
      const sendRuntimeMessage = jest.fn(async () => ({
        status: 'error' as const,
        reason: 'encode failed',
      }))

      const converter = new BrowserConvertGif({
        getOffscreenApi: () => ({
          createDocument,
          closeDocument,
          hasDocument: async () => false,
        }),
        sendRuntimeMessage: sendRuntimeMessage as never,
      })

      const result = await converter.process({ sourceUrl })

      expect(result.error?.message).toBe('encode failed')
      expect(closeDocument).toHaveBeenCalledTimes(1)
    })
  })

  describe('via direct DOM (Firefox background page)', () => {
    it('converts directly and revokes object URL', async () => {
      const gifBlob = new Blob(['GIF89a'], { type: 'image/gif' })
      const convertDirect = jest.fn(async () => gifBlob)
      const createObjectURL = jest.fn(() => 'blob:moz-extension://id/1')
      const revokeObjectURL = jest.fn()

      const converter = new BrowserConvertGif({
        getOffscreenApi: () => undefined,
        hasDom: () => true,
        convertDirect,
        createObjectURL,
        revokeObjectURL,
      })

      const result = await converter.process({ sourceUrl })

      expect(result.error).toBeUndefined()
      expect(result.value).toEqual({ url: 'blob:moz-extension://id/1' })
      expect(convertDirect).toHaveBeenCalledWith(sourceUrl)
      expect(createObjectURL).toHaveBeenCalledWith(gifBlob)

      await converter.revoke('blob:moz-extension://id/1')
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:moz-extension://id/1')
    })

    it('ignores revoke for untracked URLs', async () => {
      const revokeObjectURL = jest.fn()
      const converter = new BrowserConvertGif({
        getOffscreenApi: () => undefined,
        hasDom: () => true,
        revokeObjectURL,
      })

      await converter.revoke('https://video.twimg.com/tweet_video/sample.mp4')
      expect(revokeObjectURL).not.toHaveBeenCalled()
    })
  })

  it('returns error when neither offscreen nor DOM is available', async () => {
    const converter = new BrowserConvertGif({
      getOffscreenApi: () => undefined,
      hasDom: () => false,
    })

    const result = await converter.process({ sourceUrl })
    expect(result.error?.message).toMatch(/not supported/i)
  })
})
