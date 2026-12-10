import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { TOKEN_KEY, USER_KEY } from '../services/api.js'
import * as authService from '../services/authService.js'

const AuthContext = createContext(null)

function restoreSession() {
  try {
    const storedUser = localStorage.getItem(USER_KEY)
    const storedToken = localStorage.getItem(TOKEN_KEY)
    if (storedUser && storedToken) {
      return { user: JSON.parse(storedUser), token: storedToken }
    }
  } catch {
    localStorage.removeItem(USER_KEY)
    localStorage.removeItem(TOKEN_KEY)
  }
  return { user: null, token: null }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(restoreSession)
  const { user, token } = session
  const loading = false

  const login = useCallback(async (credentials) => {
    const { data } = await authService.login(credentials)
    localStorage.setItem(TOKEN_KEY, data.token)
    localStorage.setItem(USER_KEY, JSON.stringify(data.user))
    setSession({ user: data.user, token: data.token })
    return data.user
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    setSession({ user: null, token: null })
  }, [])

  const value = useMemo(() => {
    const isAdmin = ['ADMIN', 'SUPERADMIN'].includes(user?.role)
    const isSuperAdmin = user?.role === 'SUPERADMIN'
    return { user, token, isAdmin, isSuperAdmin, loading, login, logout }
  }, [user, token, loading, login, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
