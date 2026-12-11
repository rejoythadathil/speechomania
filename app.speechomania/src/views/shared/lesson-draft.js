const sorted = (value) =>
  Array.isArray(value)
    ? value.map(sorted)
    : value && typeof value === 'object'
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .map((key) => [key, sorted(value[key])])
        )
      : value

const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b))

export const withKeys = (steps, keys = []) =>
  steps.map((step, index) => ({ key: keys[index] ?? crypto.randomUUID(), ...step }))

export const draftChanged = (lesson, { title, rounds, steps }) =>
  title !== lesson.title ||
  (rounds ?? null) !== (lesson.content.rounds ?? null) ||
  !same(
    steps.map(({ key: _key, ...step }) => step),
    lesson.content.steps
  )

export function playOptions(player, pool, pairsPerBoard) {
  if (player === 'match') {
    const boards = Math.floor(pool / pairsPerBoard)
    return {
      limit: boards,
      options: [
        ...Array.from({ length: Math.max(boards - 2, 0) }, (_, index) => index + 2).map(
          (count) => ({ id: String(count), label: `${count * pairsPerBoard} pairs each play` })
        ),
        { id: 'all', label: `All ${boards * pairsPerBoard} pairs each play` }
      ]
    }
  }
  return {
    limit: pool,
    options: [
      ...[5, 10, 15, 20, 25, 30, 40]
        .filter((count) => count < pool)
        .map((count) => ({ id: String(count), label: `${count} each play` })),
      { id: 'all', label: `All ${pool} each play` }
    ]
  }
}
