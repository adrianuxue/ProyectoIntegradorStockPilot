import api from './api.js'

export function getAll({ productId, type, dateFrom, dateTo } = {}) {
  const params = {}
  if (productId) params.productId = productId
  if (type) params.type = type
  if (dateFrom) params.dateFrom = dateFrom
  if (dateTo) params.dateTo = dateTo
  return api.get('/movimientos', { params })
}

export function getById(id) {
  return api.get(`/movimientos/${id}`)
}

export function create(payload) {
  return api.post('/movimientos', payload)
}
