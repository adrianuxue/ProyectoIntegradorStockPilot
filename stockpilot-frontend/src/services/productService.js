import api from './api.js'

export function getAll({ search, categoryId, lowStock } = {}) {
  const params = {}
  if (search) params.search = search
  if (categoryId) params.categoryId = categoryId
  if (lowStock) params.lowStock = true
  return api.get('/productos', { params })
}

export function getById(id) {
  return api.get(`/productos/${id}`)
}

export function create(payload) {
  return api.post('/productos', payload)
}

export function update(id, payload) {
  return api.put(`/productos/${id}`, payload)
}

export function remove(id) {
  return api.delete(`/productos/${id}`)
}
