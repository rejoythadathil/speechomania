export const alertError = (error, errors) => (error && !Object.keys(errors).length ? error : null)
