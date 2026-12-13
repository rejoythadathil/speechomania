export const alertError = (error, errors) => (error && !Object.keys(errors).length ? error : null)

export const listFilters = (filters) =>
  Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== 'all' && value !== '' && value != null)
  )
