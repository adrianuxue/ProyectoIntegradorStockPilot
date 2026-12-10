import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { LogoMark } from '../components/icons.jsx'
import { Spinner } from '../components/Spinner.jsx'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function Login() {
  const { user, loading, login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (!loading && user) {
    return <Navigate to="/" replace />
  }

  const validate = () => {
    const nextErrors = {}
    if (!email.trim()) {
      nextErrors.email = 'El correo es obligatorio.'
    } else if (!EMAIL_PATTERN.test(email.trim())) {
      nextErrors.email = 'Ingresa un correo válido.'
    }
    if (!password) {
      nextErrors.password = 'La contraseña es obligatoria.'
    }
    return nextErrors
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setServerError('')
    const validationErrors = validate()
    setErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) {
      return
    }
    setSubmitting(true)
    try {
      await login({ email: email.trim(), password })
      navigate('/', { replace: true })
    } catch (error) {
      setServerError(error.message || 'Credenciales inválidas.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="login-page">
      <aside className="login-panel">
        <div className="login-panel-head">
          <LogoMark size={40} />
          <span className="login-wordmark">StockPilot</span>
        </div>
        <div className="login-panel-body">
          <p className="login-value">
            Visibilidad de stock en tiempo real, control de movimientos e inventario auditable para
            operaciones empresariales.
          </p>
        </div>
        <span className="login-panel-foot">Panel de instrumentos / Control de inventario</span>
      </aside>
      <main className="login-form-side">
        <form className="login-card" onSubmit={handleSubmit} noValidate>
          <h1 className="login-heading">Iniciar sesión</h1>
          <p className="login-subtitle">Inicia sesión para gestionar tu inventario</p>
          {serverError && <div className="alert alert-error">{serverError}</div>}
          <div className="form-field">
            <label htmlFor="login-email">Correo electrónico</label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={errors.email ? 'input-invalid' : ''}
              placeholder="tu@empresa.com"
            />
            {errors.email && <span className="field-error">{errors.email}</span>}
          </div>
          <div className="form-field">
            <label htmlFor="login-password">Contraseña</label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={errors.password ? 'input-invalid' : ''}
              placeholder="Tu contraseña"
            />
            {errors.password && <span className="field-error">{errors.password}</span>}
          </div>
          <button type="submit" className="button button-primary button-block" disabled={submitting}>
            {submitting ? (
              <>
                <Spinner size={16} /> Iniciando sesión...
              </>
            ) : (
              'Iniciar sesión'
            )}
          </button>
          <p className="login-footer">Control de inventario para equipos empresariales</p>
        </form>
      </main>
    </div>
  )
}
