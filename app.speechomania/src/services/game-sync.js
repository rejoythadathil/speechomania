import { api } from './api.js'
import { auth } from './firebase.js'
import { progressQueue } from './progress.js'

export const progress = progressQueue({
  owner: () => auth.currentUser?.uid,
  online: () => navigator.onLine !== false,
  patch: (id, body) => api(`/learning/attempts/${id}`, { method: 'PATCH', body })
})
