export const childScope = (user) =>
  user.role === 'admin'
    ? {}
    : user.role === 'mentor'
      ? { mentor_id: user.id }
      : { parent_id: user.id }

export const requestScope = (user) => (user.role === 'admin' ? {} : { requested_by: user.id })
