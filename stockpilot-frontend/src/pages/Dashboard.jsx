import { useEffect, useState } from 'react'
import * as dashboardService from '../services/dashboardService.js'
import { useToast } from '../context/ToastContext.jsx'
import { IconArrowDown, IconArrowUp } from '../components/icons.jsx'
import { MOVEMENT_TYPE_LABELS } from '../utils/labels.js'

function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value ?? 0)
}

function formatDate(iso) {
  const date = new Date(iso)
  return date.toLocaleDateString('es', { month: 'short', day: 'numeric', year: 'numeric' }) +
    ' ' + date.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', hour12: false })
}

const EMPTY_SUMMARY = {
  totalProducts: 0,
  totalCategories: 0,
  lowStockCount: 0,
  inventoryValue: 0,
  inflowCount: 0,
  outflowCount: 0,
  inflowQuantity: 0,
  outflowQuantity: 0,
  recentMovements: [],
}

export default function Dashboard() {
  const toast = useToast()
  const [summary, setSummary] = useState(EMPTY_SUMMARY)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      try {
        const { data } = await dashboardService.getSummary()
        if (!cancelled) {
          setSummary({ ...EMPTY_SUMMARY, ...data })
        }
      } catch (error) {
        if (!cancelled) {
          toast.error(error.message || 'No se pudo cargar el dashboard.')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [toast])

  if (loading) {
    return (
      <div className="dashboard-skeleton">
        <div className="stat-grid">
          {[...Array(4)].map((_, index) => (
            <div key={index} className="card stat-card skeleton-card" />
          ))}
        </div>
        <div className="card skeleton-card skeleton-tall" />
      </div>
    )
  }

  const stats = [
    { label: 'Total de productos', value: summary.totalProducts, sub: 'En todas las categorías' },
    { label: 'Total de categorías', value: summary.totalCategories, sub: 'Grupos activos del catálogo' },
    { label: 'Stock bajo', value: summary.lowStockCount, sub: 'Requiere revisión de reposición', highlight: 'danger' },
    {
      label: 'Valor del inventario',
      value: formatCurrency(summary.inventoryValue),
      sub: `Entradas ${summary.inflowQuantity} · Salidas ${summary.outflowQuantity}`,
      highlight: 'primary',
    },
  ]

  return (
    <div className="dashboard">
      <div className="stat-grid">
        {stats.map((stat) => (
          <div key={stat.label} className={`card stat-card ${stat.highlight ? `stat-${stat.highlight}` : ''}`}>
            <span className="stat-label">{stat.label}</span>
            <span className="stat-value">{stat.value}</span>
            <span className="stat-sub">{stat.sub}</span>
          </div>
        ))}
      </div>
      <div className="flow-row">
        <div className="card flow-card flow-in">
          <IconArrowDown />
          <div>
            <span className="flow-title">Entradas</span>
            <span className="flow-value">
              {summary.inflowCount} movimientos &middot; {summary.inflowQuantity} unidades
            </span>
          </div>
        </div>
        <div className="card flow-card flow-out">
          <IconArrowUp />
          <div>
            <span className="flow-title">Salidas</span>
            <span className="flow-value">
              {summary.outflowCount} movimientos &middot; {summary.outflowQuantity} unidades
            </span>
          </div>
        </div>
      </div>
      <div className="card">
        <h2 className="card-title">Movimientos recientes</h2>
        {summary.recentMovements.length === 0 ? (
          <p className="empty-state">Aún no hay movimientos registrados.</p>
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tipo</th>
                  <th>Producto</th>
                  <th className="numeric">Cantidad</th>
                  <th>Usuario</th>
                  <th>Fecha</th>
                </tr>
              </thead>
              <tbody>
                {summary.recentMovements.map((movement) => (
                  <tr key={movement.id}>
                    <td>
                      <span className={`badge ${movement.type === 'IN' ? 'badge-in' : 'badge-out'}`}>
                        {MOVEMENT_TYPE_LABELS[movement.type] || movement.type}
                      </span>
                    </td>
                    <td>{movement.productName}</td>
                    <td className="numeric">{movement.quantity}</td>
                    <td>{movement.username}</td>
                    <td className="muted">{formatDate(movement.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
