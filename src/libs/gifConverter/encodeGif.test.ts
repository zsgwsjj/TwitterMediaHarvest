import { type GifFrame, encodeFramesToGif } from './encodeGif'

const makeSolidFrame = (
  width: number,
  height: number,
  rgba: [number, number, number, number],
  delayMs = 67
): GifFrame => {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < data.length; i += 4) {
    data[i] = rgba[0]
    data[i + 1] = rgba[1]
    data[i + 2] = rgba[2]
    data[i + 3] = rgba[3]
  }
  return { data, width, height, delayMs }
}

describe('encodeFramesToGif', () => {
  it('throws when given zero frames', () => {
    expect(() => encodeFramesToGif([])).toThrow(
      'Cannot encode GIF with zero frames.'
    )
  })

  it.each([
    {
      name: 'single frame',
      frames: [makeSolidFrame(4, 4, [255, 0, 0, 255])],
    },
    {
      name: 'multiple frames',
      frames: [
        makeSolidFrame(4, 4, [255, 0, 0, 255], 67),
        makeSolidFrame(4, 4, [0, 255, 0, 255], 67),
        makeSolidFrame(4, 4, [0, 0, 255, 255], 67),
      ],
    },
  ])('produces a valid GIF89a binary for $name', ({ frames }) => {
    const bytes = encodeFramesToGif(frames)

    const header = String.fromCharCode(...bytes.slice(0, 6))
    const trailer = bytes[bytes.length - 1]

    expect(header).toBe('GIF89a')
    expect(trailer).toBe(0x3b)
    expect(bytes.byteLength).toBeGreaterThan(20)
  })
})
