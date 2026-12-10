import axios from 'axios'

export const TOKEN_KEY = 'stockpilot_token'
export const USER_KEY = 'stockpilot_user'

const api = axios.create({
  baseURL: `${import.meta.env.BASE_URL}api`,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status
    const url = error.config?.url || ''
    const isAuthRequest = url.startsWith('/auth/login') || url.startsWith('/auth/register')
    if (status === 401 && !isAuthRequest) {
      localStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem(USER_KEY)
      const loginPath = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/login`
      if (window.location.pathname !== loginPath) {
        window.location.href = loginPath
      }
    }
    const normalized = new Error(
      error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        'Ocurrió un error. Intenta de nuevo.',
    )
    normalized.status = status
    normalized.fieldErrors = error.response?.data?.fieldErrors || null
    return Promise.reject(normalized)
  },
)

export default api
