import { useCallback, useEffect, useState } from 'react'
import * as categoryService from '../services/categoryService.js'
import { useAuth } from '../context/AuthContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import Modal from '../components/Modal.jsx'
import { Spinner } from '../components/Spinner.jsx'
import { IconEdit, IconPlus, IconTrash } from '../components/icons.jsx'

export default function Categories() {
  const { isAdmin } = useAuth()
  const toast = useToast()
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [formModal, setFormModal] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [actionBusy, setActionBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const { data } = await categoryService.getAll()
      setCategories(data)
    } catch (error) {
      toast.error(error.message || 'No se pudieron cargar las categorías.')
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
      await categoryService.remove(deleting.id)
      toast.success('Categoría eliminada.')
      setDeleting(null)
      await load()
    } catch (error) {
      toast.error(error.message || 'No se pudo eliminar la categoría.')
      setDeleting(null)
      await load()
    } finally {
      setActionBusy(false)
    }
  }

  return (
    <div className="page-stack">
      <div className="toolbar toolbar-end">
        {isAdmin && (
          <button type="button" className="button button-primary" onClick={() => setFormModal({ mode: 'create' })}>
            <IconPlus /> Nueva categoría
          </button>
        )}
      </div>

      <div className="card">
        {loading ? (
          <div className="loading-state">
            <Spinner />
          </div>
        ) : categories.length === 0 ? (
          <p className="empty-state">Aún no hay categorías registradas.</p>
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Descripción</th>
                  <th className="numeric">Productos</th>
                  {isAdmin && <th>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {categories.map((category) => (
                  <tr key={category.id}>
                    <td className="cell-strong">{category.name}</td>
                    <td className="muted">{category.description || '—'}</td>
                    <td className="numeric">{category.productCount}</td>
                    {isAdmin && (
                      <td>
                        <div className="actions-row">
                          <button
                            type="button"
                            className="icon-button"
                            aria-label={`Editar ${category.name}`}
                            title="Editar"
                            onClick={() => setFormModal({ mode: 'edit', category })}
                          >
                            <IconEdit />
                          </button>
                          <button
                            type="button"
                            className="icon-button icon-button-danger"
                            aria-label={`Eliminar ${category.name}`}
                            title="Eliminar"
                            onClick={() => setDeleting(category)}
                          >
                            <IconTrash />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {formModal && (
        <CategoryFormModal
          mode={formModal.mode}
          category={formModal.category}
          onClose={() => setFormModal(null)}
          onSaved={async (message) => {
            toast.success(message)
            setFormModal(null)
            await load()
          }}
        />
      )}

      {deleting && (
        <Modal title="¿Eliminar categoría?" onClose={() => setDeleting(null)}>
          <p className="confirm-text">
            ¿Seguro que deseas eliminar <strong>{deleting.name}</strong>? Las categorías con productos no se pueden
            eliminar.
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

function CategoryFormModal({ mode, category, onClose, onSaved }) {
  const toast = useToast()
  const [form, setForm] = useState(
    mode === 'edit'
      ? { name: category.name, description: category.description || '' }
      : { name: '', description: '' },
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
    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
    }
    try {
      if (mode === 'edit') {
        await categoryService.update(category.id, payload)
        onSaved('Categoría actualizada.')
      } else {
        await categoryService.create(payload)
        onSaved('Categoría creada.')
      }
    } catch (error) {
      if (error.fieldErrors && Object.keys(error.fieldErrors).length > 0) {
        setErrors(error.fieldErrors)
      }
      toast.error(error.message || 'No se pudo guardar la categoría.')
      setSaving(false)
    }
  }

  return (
    <Modal title={mode === 'edit' ? 'Editar categoría' : 'Nueva categoría'} onClose={onClose}>
      <form className="form-stack" onSubmit={handleSubmit} noValidate>
        <div className="form-field">
          <label htmlFor="category-name">Nombre</label>
          <input
            id="category-name"
            value={form.name}
            onChange={(event) => setField('name', event.target.value)}
            className={errors.name ? 'input-invalid' : ''}
            placeholder="Nombre de la categoría"
          />
          {errors.name && <span className="field-error">{errors.name}</span>}
        </div>
        <div className="form-field">
          <label htmlFor="category-description">Descripción</label>
          <textarea
            id="category-description"
            rows={2}
            value={form.description}
            onChange={(event) => setField('description', event.target.value)}
            placeholder="Descripción opcional"
          />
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
              'Crear categoría'
            )}
          </button>
        </div>
      </form>
    </Modal>
  )
}
