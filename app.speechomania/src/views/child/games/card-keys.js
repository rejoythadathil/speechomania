const bare = (word) => word.toLowerCase().replace(/[^a-z’']/g, '')

const sameWord = (word, key) => word === key || word === `${key}s` || word === `${key}es`

export function keyColours(text, keys = [], colours = []) {
  const words = text.split(/\s+/).map(bare)
  const marks = words.map(() => null)
  keys.forEach((key, keyIndex) => {
    const parts = key.toLowerCase().split(/\s+/).map(bare)
    words.forEach((_, start) => {
      if (parts.every((part, offset) => sameWord(words[start + offset] ?? '', part))) {
        parts.forEach((_, offset) => {
          marks[start + offset] ??= colours[keyIndex] ?? 'blue'
        })
      }
    })
  })
  return marks
}
