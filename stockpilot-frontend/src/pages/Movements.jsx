import { useCallback, useEffect, useState } from 'react'
import * as movementService from '../services/movementService.js'
import * as productService from '../services/productService.js'
import { useAuth } from '../context/AuthContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import Modal from '../components/Modal.jsx'
import { Spinner } from '../components/Spinner.jsx'
import { IconArrowDown, IconArrowUp } from '../components/icons.jsx'
import { MOVEMENT_TYPE_LABELS } from '../utils/labels.js'

function formatDate(iso) {
  const date = new Date(iso)
  return date.toLocaleDateString('es', { month: 'short', day: 'numeric', year: 'numeric' }) +
    ' ' + date.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', hour12: false })
}

export default function Movements() {
  const toast = useToast()
  const { isAdmin } = useAuth()
  // Business rule (matches backend): only ADMIN/SUPERADMIN register inbound stock (IN).
  const canRegisterIn = isAdmin
  const defaultType = canRegisterIn ? 'IN' : 'OUT'
  const [products, setProducts] = useState([])
  const [movements, setMovements] = useState([])
  const [productIdFilter, setProductIdFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [dateFromFilter, setDateFromFilter] = useState('')
  const [dateToFilter, setDateToFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({ productId: '', type: canRegisterIn ? 'IN' : 'OUT', quantity: '', description: '' })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [confirmed, setConfirmed] = useState(null)

  const loadHistory = useCallback(async (showErrors = true) => {
    try {
      const { data } = await movementService.getAll({
        productId: productIdFilter,
        type: typeFilter,
        dateFrom: dateFromFilter,
        dateTo: dateToFilter,
      })
      setMovements(data)
    } catch (error) {
      if (showErrors) {
        toast.error(error.message || 'No se pudo cargar el historial de movimientos.')
      }
    } finally {
      setLoading(false)
    }
  }, [productIdFilter, typeFilter, dateFromFilter, dateToFilter, toast])

  useEffect(() => {
    const loadProducts = async () => {
      try {
        const { data } = await productService.getAll()
        setProducts(data)
      } catch {
        toast.error('No se pudo cargar la lista de productos.')
      }
    }
    loadProducts()
  }, [toast])

  useEffect(() => {
    loadHistory()
  }, [loadHistory])

  useEffect(() => {
    setLoading(true)
    setMovements([])
  }, [productIdFilter, typeFilter, dateFromFilter, dateToFilter])

  const selectedProduct = products.find((product) => String(product.id) === String(form.productId))
  const exceedsStock =
    form.type === 'OUT' && selectedProduct && Number(form.quantity) > selectedProduct.currentStock
  const overStockWarning = exceedsStock
    ? `El stock actual es ${selectedProduct.currentStock}. El servidor puede rechazar este movimiento si excede el stock disponible.`
    : ''

  const handleTypeChange = (type) => {
    if (type === 'IN' && !canRegisterIn) return
    setForm((current) => ({ ...current, type }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const nextErrors = {}
    if (!form.productId) {
      nextErrors.productId = 'Selecciona un producto.'
    }
    if (!form.quantity || Number(form.quantity) <= 0 || !Number.isInteger(Number(form.quantity))) {
      nextErrors.quantity = 'La cantidad debe ser mayor a 0.'
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      return
    }
    setConfirmed({ ...form, quantity: Number(form.quantity) })
  }

  const handleConfirm = async () => {
    setSaving(true)
    try {
      await movementService.create({
        productId: Number(confirmed.productId),
        type: confirmed.type,
        quantity: confirmed.quantity,
        description: confirmed.description.trim(),
      })
      toast.success('Movimiento registrado.')
      setForm({ productId: '', type: defaultType, quantity: '', description: '' })
      setErrors({})
      setConfirmed(null)
      await Promise.all([
        loadHistory(false),
        productService.getAll().then(({ data }) => setProducts(data)).catch(() => {}),
      ])
    } catch (error) {
      toast.error(error.message || 'No se pudo registrar el movimiento.')
      setConfirmed(null)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page-stack">
      <div className="card movement-form-card">
        <h2 className="card-title">Registrar movimiento</h2>
        <form className="movement-form" onSubmit={handleSubmit} noValidate>
          <div className="form-field">
            <label htmlFor="movement-product">Producto</label>
            <select
              id="movement-product"
              value={form.productId}
              onChange={(event) => setForm((current) => ({ ...current, productId: event.target.value }))}
              className={errors.productId ? 'input-invalid' : ''}
            >
              <option value="">Selecciona un producto</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} — stock: {product.currentStock}
                </option>
              ))}
            </select>
            {errors.productId && <span className="field-error">{errors.productId}</span>}
          </div>
          <div className="form-field">
            <span className="field-label">Tipo</span>
            <div className="segmented" role="group" aria-label="Tipo de movimiento">
              {canRegisterIn && (
                <button
                  type="button"
                  className={`segment segment-in ${form.type === 'IN' ? 'segment-active' : ''}`}
                  onClick={() => handleTypeChange('IN')}
                >
                  <IconArrowDown /> {MOVEMENT_TYPE_LABELS.IN}
                </button>
              )}
              <button
                type="button"
                className={`segment segment-out ${form.type === 'OUT' ? 'segment-active' : ''}`}
                onClick={() => handleTypeChange('OUT')}
              >
                <IconArrowUp /> {MOVEMENT_TYPE_LABELS.OUT}
              </button>
            </div>
          </div>
          <div className="form-field">
            <label htmlFor="movement-quantity">Cantidad</label>
            <input
              id="movement-quantity"
              type="number"
              min="1"
              step="1"
              value={form.quantity}
              onChange={(event) => setForm((current) => ({ ...current, quantity: event.target.value }))}
              className={errors.quantity ? 'input-invalid' : ''}
              placeholder="0"
            />
            {errors.quantity && <span className="field-error">{errors.quantity}</span>}
            {overStockWarning && <span className="field-warning">{overStockWarning}</span>}
          </div>
          <div className="form-field form-field-wide">
            <label htmlFor="movement-description">Descripción (opcional)</label>
            <input
              id="movement-description"
              value={form.description}
              onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
              placeholder="Motivo o nota para este movimiento"
            />
          </div>
          <div className="form-field form-submit">
            <button type="submit" className="button button-primary">
              Registrar
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <div className="card-head-row">
          <h2 className="card-title">Historial</h2>
        </div>
        <div className="history-filters">
          <select
            className="toolbar-select"
            value={productIdFilter}
            onChange={(event) => setProductIdFilter(event.target.value)}
            aria-label="Filtrar historial por producto"
          >
            <option value="">Todos los productos</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name}
              </option>
            ))}
          </select>
          <select
            className="toolbar-select"
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
            aria-label="Filtrar historial por tipo"
          >
            <option value="">Todos</option>
            <option value="IN">{MOVEMENT_TYPE_LABELS.IN}</option>
            <option value="OUT">{MOVEMENT_TYPE_LABELS.OUT}</option>
          </select>
          <input
            type="date"
            className="toolbar-date"
            value={dateFromFilter}
            onChange={(event) => setDateFromFilter(event.target.value)}
            aria-label="Filtrar historial desde"
          />
          <input
            type="date"
            className="toolbar-date"
            value={dateToFilter}
            onChange={(event) => setDateToFilter(event.target.value)}
            aria-label="Filtrar historial hasta"
          />
        </div>
        {loading ? (
          <div className="loading-state">
            <Spinner />
          </div>
        ) : movements.length === 0 ? (
          <p className="empty-state">Aún no hay movimientos registrados.</p>
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Tipo</th>
                  <th>Producto</th>
                  <th className="numeric">Cantidad</th>
                  <th>Usuario</th>
                  <th>Descripción</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((movement) => (
                  <tr key={movement.id}>
                    <td className="muted">{formatDate(movement.createdAt)}</td>
                    <td>
                      <span className={`badge ${movement.type === 'IN' ? 'badge-in' : 'badge-out'}`}>
                        {MOVEMENT_TYPE_LABELS[movement.type] || movement.type}
                      </span>
                    </td>
                    <td className="cell-strong">{movement.productName}</td>
                    <td className="numeric">{movement.quantity}</td>
                    <td>{movement.username}</td>
                    <td className="muted">{movement.description || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {confirmed && (
        <Modal title="Confirmar movimiento" onClose={() => setConfirmed(null)}>
          <p className="confirm-text">
            ¿Registrar <strong>{confirmed.type === 'IN' ? 'entrada' : 'salida'}</strong> de{' '}
            <strong>{confirmed.quantity}</strong> unidades para <strong>{selectedProduct?.name || 'el producto seleccionado'}</strong>?
          </p>
          <div className="modal-actions">
            <button type="button" className="button" onClick={() => setConfirmed(null)} disabled={saving}>
              Cancelar
            </button>
            <button type="button" className="button button-primary" onClick={handleConfirm} disabled={saving}>
              {saving ? (
                <>
                  <Spinner size={16} /> Guardando...
                </>
              ) : (
                'Confirmar'
              )}
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
