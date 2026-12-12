export const deletedMark = (user, extra = {}, now = new Date()) => ({
  at: now.toISOString(),
  by: user.id,
  ...extra
})

export const withoutMark = (metadata) =>
  Object.fromEntries(Object.entries(metadata ?? {}).filter(([key]) => key !== 'deleted'))
