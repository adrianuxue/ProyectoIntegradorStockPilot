import api from './api.js'

export function getSummary() {
  return api.get('/dashboard/resumen')
}
