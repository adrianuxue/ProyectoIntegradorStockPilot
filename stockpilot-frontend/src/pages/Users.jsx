import { useCallback, useEffect, useState } from 'react'
import * as userService from '../services/userService.js'
import { useToast } from '../context/ToastContext.jsx'
import Modal from '../components/Modal.jsx'
import { Spinner } from '../components/Spinner.jsx'
import { IconEdit, IconPlus, IconTrash } from '../components/icons.jsx'
import { roleBadgeClass } from '../components/Sidebar.jsx'
import { ROLE_LABELS } from '../utils/labels.js'

const ROLES = ['SUPERADMIN', 'ADMIN', 'USER']

function formatDate(iso) {
  return new Date(iso).toLocaleDateString('es', { month: 'short', day: 'numeric', year: 'numeric' })
}

export default function Users() {
  const toast = useToast()
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [formModal, setFormModal] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [actionBusy, setActionBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const { data } = await userService.getAll()
      setUsers(data)
    } catch (error) {
      toast.error(error.message || 'No se pudo cargar la lista de usuarios.')
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    load()
  }, [load])

  const handleDelete = async () => {
    setActionBusy(true)
    try {
      await userService.remove(deleting.id)
      toast.success('Usuario eliminado.')
      setDeleting(null)
      await load()
    } catch (error) {
      toast.error(error.message || 'No se pudo eliminar el usuario.')
      setDeleting(null)
      await load()
    } finally {
      setActionBusy(false)
    }
  }

  return (
    <div className="page-stack">
      <div className="toolbar toolbar-end">
        <button type="button" className="button button-primary" onClick={() => setFormModal({ mode: 'create' })}>
          <IconPlus /> Nuevo usuario
        </button>
      </div>

      <div className="card">
        {loading ? (
          <div className="loading-state">
            <Spinner />
          </div>
        ) : users.length === 0 ? (
          <p className="empty-state">Aún no hay usuarios registrados.</p>
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Correo electrónico</th>
                  <th>Rol</th>
                  <th>Creado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td className="cell-strong">{user.name}</td>
                    <td className="muted">{user.email}</td>
                    <td>
                      <span className={roleBadgeClass(user.role)}>{ROLE_LABELS[user.role] || user.role}</span>
                    </td>
                    <td className="muted">{formatDate(user.createdAt)}</td>
                    <td>
                      <div className="actions-row">
                        <button
                          type="button"
                          className="icon-button"
                          aria-label={`Editar ${user.name}`}
                          title="Editar"
                          onClick={() => setFormModal({ mode: 'edit', user })}
                        >
                          <IconEdit />
                        </button>
                        <button
                          type="button"
                          className="icon-button icon-button-danger"
                          aria-label={`Eliminar ${user.name}`}
                          title="Eliminar"
                          onClick={() => setDeleting(user)}
                        >
                          <IconTrash />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {formModal && (
        <UserFormModal
          mode={formModal.mode}
          user={formModal.user}
          onClose={() => setFormModal(null)}
          onSaved={async (message) => {
            toast.success(message)
            setFormModal(null)
            await load()
          }}
        />
      )}

      {deleting && (
        <Modal title="¿Eliminar usuario?" onClose={() => setDeleting(null)}>
          <p className="confirm-text">
            ¿Seguro que deseas eliminar a <strong>{deleting.name}</strong>? Los usuarios con movimientos registrados no
            se pueden eliminar.
          </p>
          <div className="modal-actions">
            <button type="button" className="button" onClick={() => setDeleting(null)} disabled={actionBusy}>
              Cancelar
            </button>
            <button type="button" className="button button-danger" onClick={handleDelete} disabled={actionBusy}>
              {actionBusy ? <Spinner size={16} /> : 'Eliminar'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

function UserFormModal({ mode, user, onClose, onSaved }) {
  const toast = useToast()
  const [form, setForm] = useState(
    mode === 'edit'
      ? { name: user.name, email: user.email, role: user.role, password: '' }
      : { name: '', email: '', role: 'USER', password: '' },
  )
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const setField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }))
  }

  const validate = () => {
    const nextErrors = {}
    if (!form.name.trim()) {
      nextErrors.name = 'El nombre es obligatorio.'
    }
    if (!form.email.trim()) {
      nextErrors.email = 'El correo es obligatorio.'
    }
    if (mode === 'create' && !form.password) {
      nextErrors.password = 'La contraseña es obligatoria.'
    }
    return nextErrors
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const validationErrors = validate()
    setErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) {
      return
    }
    setSaving(true)
    setErrors({})
    try {
      if (mode === 'edit') {
        const payload = {
          name: form.name.trim(),
          email: form.email.trim(),
          role: form.role,
        }
        if (form.password) {
          payload.password = form.password
        }
        await userService.update(user.id, payload)
        onSaved('Usuario actualizado.')
      } else {
        await userService.create({
          name: form.name.trim(),
          email: form.email.trim(),
          role: form.role,
          password: form.password,
        })
        onSaved('Usuario creado.')
      }
    } catch (error) {
      if (error.fieldErrors && Object.keys(error.fieldErrors).length > 0) {
        setErrors(error.fieldErrors)
      }
      toast.error(error.message || 'No se pudo guardar el usuario.')
      setSaving(false)
    }
  }

  return (
    <Modal title={mode === 'edit' ? 'Editar usuario' : 'Nuevo usuario'} onClose={onClose}>
      <form className="form-stack" onSubmit={handleSubmit} noValidate>
        <div className="form-field">
          <label htmlFor="user-name">Nombre</label>
          <input
            id="user-name"
            value={form.name}
            onChange={(event) => setField('name', event.target.value)}
            className={errors.name ? 'input-invalid' : ''}
            placeholder="Nombre completo"
          />
          {errors.name && <span className="field-error">{errors.name}</span>}
        </div>
        <div className="form-field">
          <label htmlFor="user-email">Correo electrónico</label>
          <input
            id="user-email"
            type="email"
            autoComplete="off"
            value={form.email}
            onChange={(event) => setField('email', event.target.value)}
            className={errors.email ? 'input-invalid' : ''}
            placeholder="tu@empresa.com"
          />
          {errors.email && <span className="field-error">{errors.email}</span>}
        </div>
        <div className="form-field">
          <label htmlFor="user-role">Rol</label>
          <select
            id="user-role"
            value={form.role}
            onChange={(event) => setField('role', event.target.value)}
          >
            {ROLES.map((role) => (
              <option key={role} value={role}>
                {ROLE_LABELS[role] || role}
              </option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="user-password">Contraseña</label>
          <input
            id="user-password"
            type="password"
            autoComplete="new-password"
            value={form.password}
            onChange={(event) => setField('password', event.target.value)}
            className={errors.password ? 'input-invalid' : ''}
            placeholder={mode === 'edit' ? 'Deja vacío para conservar la contraseña actual' : 'Contraseña'}
          />
          {mode === 'edit' && <span className="field-hint">Deja vacío para conservar la contraseña actual.</span>}
          {errors.password && <span className="field-error">{errors.password}</span>}
        </div>
        <div className="modal-actions">
          <button type="button" className="button" onClick={onClose} disabled={saving}>
            Cancelar
          </button>
          <button type="submit" className="button button-primary" disabled={saving}>
            {saving ? (
              <>
                <Spinner size={16} /> Guardando...
              </>
            ) : mode === 'edit' ? (
              'Guardar cambios'
            ) : (
              'Crear usuario'
            )}
          </button>
        </div>
      </form>
    </Modal>
  )
}
