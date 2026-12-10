import api from './api.js'

export function getAll() {
  return api.get('/categorias')
}

export function getById(id) {
  return api.get(`/categorias/${id}`)
}

export function create(payload) {
  return api.post('/categorias', payload)
}

export function update(id, payload) {
  return api.put(`/categorias/${id}`, payload)
}

export function remove(id) {
  return api.delete(`/categorias/${id}`)
}
