const SET_SIZE = 5

export function inSets(pages) {
  const sets = Math.max(1, Math.floor(pages.length / SET_SIZE))
  const setOf = (index) => Math.min(Math.floor(index / SET_SIZE), sets - 1) + 1
  return pages.flatMap((page, index) => {
    const set = setOf(index)
    const tagged = { ...page, set, sets }
    return set < sets && setOf(index + 1) > set ? [tagged, { step: 'break', set, sets }] : [tagged]
  })
}

export function upcoming(pages, at) {
  const ahead = []
  let breaks = 0
  for (const page of pages.slice(at)) {
    if (page.step === 'break') {
      breaks += 1
      if (breaks === 2) break
    } else ahead.push(page)
  }
  return ahead
}
