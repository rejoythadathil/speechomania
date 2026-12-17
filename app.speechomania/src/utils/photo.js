const SIDE = 512
const QUALITY = 0.85

export async function squarePhoto(file) {
  const bitmap = await createImageBitmap(file)
  const side = Math.min(bitmap.width, bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = SIDE
  canvas.height = SIDE
  canvas
    .getContext('2d')
    .drawImage(
      bitmap,
      (bitmap.width - side) / 2,
      (bitmap.height - side) / 2,
      side,
      side,
      0,
      0,
      SIDE,
      SIDE
    )
  bitmap.close()
  return canvas.toDataURL('image/jpeg', QUALITY).split(',')[1]
}
