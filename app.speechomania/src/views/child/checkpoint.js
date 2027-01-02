export function checkpointOf(pages, at, answers, scored) {
  return {
    order: pages.map(({ step, index, group, side, set, sets }) => ({
      step,
      index,
      group,
      side,
      set,
      sets
    })),
    answers,
    scored: [...scored],
    at: Math.min(at + 1, pages.length - 1)
  }
}

export function restoreLesson(order, learning, player, data, intro) {
  return order.map((page, position) => {
    if (position < learning.length) return learning[position]
    if (page.step === 'break') return page
    return {
      ...page,
      player,
      ...data(page.index),
      intro: position === learning.length ? intro : undefined
    }
  })
}
