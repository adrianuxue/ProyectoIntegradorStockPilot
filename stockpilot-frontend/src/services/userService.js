import api from './api.js'

export function getAll() {
  return api.get('/usuarios')
}

export function getById(id) {
  return api.get(`/usuarios/${id}`)
}

export function create(payload) {
  return api.post('/usuarios', payload)
}

export function update(id, payload) {
  return api.put(`/usuarios/${id}`, payload)
}

export function remove(id) {
  return api.delete(`/usuarios/${id}`)
}
