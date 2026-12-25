import { LogOut } from 'lucide-react';
import type { BackendHealthStatus } from '../../hooks/useBackendHealth';
import type { UserResponse } from '../../types/api';
import { BackendStatusPill } from '../BackendStatusBanner';
import { BrandMark } from '../ui/BrandMark';
import { Button } from '../ui/Button';

interface TopbarProps {
  user: UserResponse;
  healthStatus: BackendHealthStatus;
  onLogout: () => void;
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Topbar({ user, healthStatus, onLogout }: TopbarProps) {
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <BrandMark />

        <div className="topbar-right">
          <nav className="topbar-nav" aria-label="Navegación principal">
            <a href="#resumen">Resumen</a>
            <a href="#transferencias">Transferencias</a>
            <a href="#movimientos">Movimientos</a>
          </nav>

          <BackendStatusPill status={healthStatus} />

          <div className="topbar-user">
            <span className="avatar-circle" title={user.fullName} aria-hidden="true">
              {getInitials(user.fullName)}
            </span>
            <Button variant="ghost" size="sm" onClick={onLogout} aria-label="Cerrar sesión">
              <LogOut size={14} aria-hidden="true" />
              Cerrar sesión
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}
