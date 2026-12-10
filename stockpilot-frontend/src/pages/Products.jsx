import { useCallback, useEffect, useState } from 'react'
import * as productService from '../services/productService.js'
import * as categoryService from '../services/categoryService.js'
import { useAuth } from '../context/AuthContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import Modal from '../components/Modal.jsx'
import { Spinner } from '../components/Spinner.jsx'
import { IconEdit, IconPlus, IconTrash } from '../components/icons.jsx'

const EMPTY_FORM = {
  name: '',
  description: '',
  price: '',
  currentStock: '',
  minimumStock: '',
  categoryId: '',
}

function formatPrice(value) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value ?? 0)
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString('es', { month: 'short', day: 'numeric', year: 'numeric' })
}

export default function Products() {
  const { isAdmin } = useAuth()
  const toast = useToast()
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [categoryIdFilter, setCategoryIdFilter] = useState('')
  const [lowStockOnly, setLowStockOnly] = useState(false)
  const [loading, setLoading] = useState(true)
  const [formModal, setFormModal] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [actionBusy, setActionBusy] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchInput.trim()), 400)
    return () => clearTimeout(timer)
  }, [searchInput])

  const load = useCallback(
    async (showErrors = true) => {
      try {
        const { data } = await productService.getAll({
          search: debouncedSearch,
          categoryId: categoryIdFilter,
          lowStock: lowStockOnly,
        })
        setProducts(data)
      } catch (error) {
        if (showErrors) {
          toast.error(error.message || 'No se pudo cargar la lista de productos.')
        }
      } finally {
        setLoading(false)
      }
    },
    [debouncedSearch, categoryIdFilter, lowStockOnly, toast],
  )

  useEffect(() => {
    const loadCategories = async () => {
      try {
        const { data } = await categoryService.getAll()
        setCategories(data)
      } catch {
        toast.error('No se pudieron cargar las categorías para el filtro.')
      }
    }
    loadCategories()
  }, [toast])

  useEffect(() => {
    load()
  }, [load])

  const handleDelete = async () => {
    setActionBusy(true)
    try {
      await productService.remove(deleting.id)
      toast.success('Producto eliminado.')
      setDeleting(null)
      await load()
    } catch (error) {
      toast.error(error.message || 'No se pudo eliminar el producto.')
    } finally {
      setActionBusy(false)
    }
  }

  return (
    <div className="page-stack">
      <div className="toolbar">
        <input
          type="search"
          className="toolbar-search"
          placeholder="Buscar por nombre..."
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          aria-label="Buscar productos"
        />
        <select
          className="toolbar-select"
          value={categoryIdFilter}
          onChange={(event) => setCategoryIdFilter(event.target.value)}
          aria-label="Filtrar por categoría"
        >
          <option value="">Todas las categorías</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        <label className="toolbar-checkbox">
          <input
            type="checkbox"
            checked={lowStockOnly}
            onChange={(event) => setLowStockOnly(event.target.checked)}
          />
          <span>Solo stock bajo</span>
        </label>
        {isAdmin && (
          <button type="button" className="button button-primary" onClick={() => setFormModal({ mode: 'create' })}>
            <IconPlus /> Nuevo producto
          </button>
        )}
      </div>

      <div className="card">
        {loading ? (
          <div className="loading-state">
            <Spinner />
          </div>
        ) : products.length === 0 ? (
          <p className="empty-state">Ningún producto coincide con los filtros.</p>
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Descripción</th>
                  <th className="numeric">Precio</th>
                  <th className="numeric">Stock actual</th>
                  <th className="numeric">Stock mínimo</th>
                  <th>Categoría</th>
                  <th>Creado</th>
                  <th>Actualizado</th>
                  {isAdmin && <th>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {products.map((product) => {
                  const isLow = product.currentStock <= product.minimumStock
                  return (
                    <tr key={product.id} className={isLow ? 'row-low' : ''}>
                      <td className="cell-strong">{product.name}</td>
                      <td className="muted cell-description" title={product.description}>
                        {product.description || '—'}
                      </td>
                      <td className="numeric">{formatPrice(product.price)}</td>
                      <td className="numeric">
                        <span className={`badge ${isLow ? 'badge-low' : 'badge-ok'}`}>{product.currentStock}</span>
                      </td>
                      <td className="numeric">{product.minimumStock}</td>
                      <td>{product.categoryName || '—'}</td>
                      <td className="muted">{formatDate(product.createdAt)}</td>
                      <td className="muted">{product.updatedAt ? formatDate(product.updatedAt) : '—'}</td>
                      {isAdmin && (
                        <td>
                          <div className="actions-row">
                            <button
                              type="button"
                              className="icon-button"
                              aria-label={`Editar ${product.name}`}
                              title="Editar"
                              onClick={() => setFormModal({ mode: 'edit', product })}
                            >
                              <IconEdit />
                            </button>
                            <button
                              type="button"
                              className="icon-button icon-button-danger"
                              aria-label={`Eliminar ${product.name}`}
                              title="Eliminar"
                              onClick={() => setDeleting(product)}
                            >
                              <IconTrash />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {formModal && (
        <ProductFormModal
          mode={formModal.mode}
          product={formModal.product}
          categories={categories}
          onClose={() => setFormModal(null)}
          onSaved={async (message) => {
            toast.success(message)
            setFormModal(null)
            await load()
          }}
        />
      )}

      {deleting && (
        <Modal title="¿Eliminar producto?" onClose={() => setDeleting(null)}>
          <p className="confirm-text">
            ¿Seguro que deseas eliminar <strong>{deleting.name}</strong>? Esta acción no se puede deshacer.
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

function ProductFormModal({ mode, product, categories, onClose, onSaved }) {
  const toast = useToast()
  const [form, setForm] = useState(
    mode === 'edit'
      ? {
          name: product.name,
          description: product.description || '',
          price: String(product.price),
          currentStock: String(product.currentStock),
          minimumStock: String(product.minimumStock),
          categoryId: String(product.categoryId ?? ''),
        }
      : { ...EMPTY_FORM },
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
    if (form.price === '' || Number(form.price) < 0 || Number.isNaN(Number(form.price))) {
      nextErrors.price = 'El precio debe ser mayor o igual a 0.'
    }
    if (!Number.isInteger(Number(form.currentStock)) || Number(form.currentStock) < 0) {
      nextErrors.currentStock = 'El stock actual debe ser un entero no negativo.'
    }
    if (!Number.isInteger(Number(form.minimumStock)) || Number(form.minimumStock) < 0) {
      nextErrors.minimumStock = 'El stock mínimo debe ser un entero no negativo.'
    }
    if (!form.categoryId) {
      nextErrors.categoryId = 'Selecciona una categoría.'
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
      price: Number(form.price),
      currentStock: Number(form.currentStock),
      minimumStock: Number(form.minimumStock),
      categoryId: Number(form.categoryId),
    }
    try {
      if (mode === 'edit') {
        await productService.update(product.id, payload)
        onSaved('Producto actualizado.')
      } else {
        await productService.create(payload)
        onSaved('Producto creado.')
      }
    } catch (error) {
      if (error.fieldErrors && Object.keys(error.fieldErrors).length > 0) {
        setErrors(error.fieldErrors)
      }
      toast.error(error.message || 'No se pudo guardar el producto.')
      setSaving(false)
    }
  }

  return (
    <Modal title={mode === 'edit' ? 'Editar producto' : 'Nuevo producto'} onClose={onClose}>
      <form className="form-stack" onSubmit={handleSubmit} noValidate>
        <div className="form-field">
          <label htmlFor="product-name">Nombre</label>
          <input
            id="product-name"
            value={form.name}
            onChange={(event) => setField('name', event.target.value)}
            className={errors.name ? 'input-invalid' : ''}
            placeholder="Nombre del producto"
          />
          {errors.name && <span className="field-error">{errors.name}</span>}
        </div>
        <div className="form-field">
          <label htmlFor="product-description">Descripción</label>
          <textarea
            id="product-description"
            rows={2}
            value={form.description}
            onChange={(event) => setField('description', event.target.value)}
            placeholder="Descripción opcional"
          />
        </div>
        <div className="form-grid-2">
          <div className="form-field">
            <label htmlFor="product-price">Precio (USD)</label>
            <input
              id="product-price"
              type="number"
              min="0"
              step="0.01"
              value={form.price}
              onChange={(event) => setField('price', event.target.value)}
              className={errors.price ? 'input-invalid' : ''}
              placeholder="0.00"
            />
            {errors.price && <span className="field-error">{errors.price}</span>}
          </div>
          <div className="form-field">
            <label htmlFor="product-category">Categoría</label>
            <select
              id="product-category"
              value={form.categoryId}
              onChange={(event) => setField('categoryId', event.target.value)}
              className={errors.categoryId ? 'input-invalid' : ''}
            >
              <option value="">Selecciona una categoría</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
            {errors.categoryId && <span className="field-error">{errors.categoryId}</span>}
          </div>
          <div className="form-field">
            <label htmlFor="product-current-stock">Stock actual</label>
            <input
              id="product-current-stock"
              type="number"
              min="0"
              step="1"
              value={form.currentStock}
              onChange={(event) => setField('currentStock', event.target.value)}
              className={errors.currentStock ? 'input-invalid' : ''}
              placeholder="0"
            />
            {errors.currentStock && <span className="field-error">{errors.currentStock}</span>}
          </div>
          <div className="form-field">
            <label htmlFor="product-minimum-stock">Stock mínimo</label>
            <input
              id="product-minimum-stock"
              type="number"
              min="0"
              step="1"
              value={form.minimumStock}
              onChange={(event) => setField('minimumStock', event.target.value)}
              className={errors.minimumStock ? 'input-invalid' : ''}
              placeholder="0"
            />
            {errors.minimumStock && <span className="field-error">{errors.minimumStock}</span>}
          </div>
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
              'Crear producto'
            )}
          </button>
        </div>
      </form>
    </Modal>
  )
}
