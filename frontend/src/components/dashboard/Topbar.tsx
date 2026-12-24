import { Landmark, LogOut } from 'lucide-react';
import type { BackendHealthStatus } from '../../hooks/useBackendHealth';
import type { UserResponse } from '../../types/api';
import { BackendStatusPill } from '../BackendStatusBanner';
import { Button } from '../ui/Button';

interface TopbarProps {
  user: UserResponse;
  healthStatus: BackendHealthStatus;
  onLogout: () => void;
}

export function Topbar({ user, healthStatus, onLogout }: TopbarProps) {
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand">
          <span className="brand-mark">
            <Landmark size={19} aria-hidden="true" />
          </span>
          <span>Meridian Bank</span>
        </div>

        <div className="topbar-right">
          <BackendStatusPill status={healthStatus} />
          <div className="user-chip">
            <strong>{user.fullName}</strong>
            <span>{user.email}</span>
          </div>
          <Button variant="ghost" size="sm" onClick={onLogout}>
            <LogOut size={15} aria-hidden="true" />
            Cerrar sesión
          </Button>
        </div>
      </div>
    </header>
  );
}
