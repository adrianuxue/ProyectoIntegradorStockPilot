import { IconHamburger } from './icons.jsx'

export default function Topbar({ title, onToggleSidebar }) {
  const user = JSON.parse(localStorage.getItem('stockpilot_user') || 'null')

  return (
    <header className="topbar">
      <button type="button" className="hamburger" aria-label="Alternar navegación" onClick={onToggleSidebar}>
        <IconHamburger />
      </button>
      <h1 className="topbar-title">{title}</h1>
      <div className="topbar-right">
        <span className="status-chip">
          <span className="status-dot" aria-hidden="true" />
          Operativo
        </span>
        <span className="avatar-initials avatar-topbar" title={user?.name || 'Usuario'}>
          {user?.name
            ? user.name
                .split(' ')
                .slice(0, 2)
                .map((part) => part.charAt(0).toUpperCase())
                .join('')
            : 'U'}
        </span>
      </div>
    </header>
  )
}
