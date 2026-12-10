import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import {
  IconBox,
  IconDashboard,
  IconExchange,
  IconLogout,
  IconTag,
  IconUsers,
  LogoMark,
} from './icons.jsx'
import { ROLE_LABELS } from '../utils/labels.js'

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: <IconDashboard />, end: true, superAdminOnly: false },
  { to: '/productos', label: 'Productos', icon: <IconBox />, end: false, superAdminOnly: false },
  { to: '/categorias', label: 'Categorías', icon: <IconTag />, end: false, superAdminOnly: false },
  { to: '/movimientos', label: 'Movimientos', icon: <IconExchange />, end: false, superAdminOnly: false },
  { to: '/usuarios', label: 'Usuarios', icon: <IconUsers />, end: false, superAdminOnly: true },
]

export function roleBadgeClass(role) {
  if (role === 'SUPERADMIN') return 'badge badge-role-superadmin'
  if (role === 'ADMIN') return 'badge badge-role-admin'
  return 'badge badge-role-user'
}

export default function Sidebar({ open, onClose }) {
  const { user, logout } = useAuth()

  const handleLogout = () => {
    logout()
    onClose()
  }

  const visibleItems = NAV_ITEMS.filter((item) => !item.superAdminOnly || user?.role === 'SUPERADMIN')

  return (
    <>
      {open && <div className="sidebar-backdrop" onClick={onClose} />}
      <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
        <div className="sidebar-brand">
          <LogoMark size={30} />
          <span className="brand-name">StockPilot</span>
        </div>
        <nav className="sidebar-nav">
          <span className="sidebar-section-label">Control</span>
          {visibleItems.map((item, index) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
              onClick={onClose}
            >
              <span className="sidebar-index">{String(index + 1).padStart(2, '0')}</span>
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-user">
            <span className="avatar-initials">{user?.name?.charAt(0).toUpperCase() || 'U'}</span>
            <div className="sidebar-user-info">
              <span className="sidebar-user-name" title={user?.name}>{user?.name || 'Usuario'}</span>
              <span className={roleBadgeClass(user?.role || 'USER')}>
                {ROLE_LABELS[user?.role || 'USER'] || user?.role || 'USER'}
              </span>
            </div>
          </div>
          <button type="button" className="sidebar-logout" onClick={handleLogout}>
            <IconLogout />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>
    </>
  )
}
