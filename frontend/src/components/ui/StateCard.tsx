import type { ReactNode } from 'react';
import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';
import { Button } from './Button';

interface StateCardProps {
  variant: 'empty' | 'error';
  title: string;
  description: string;
  onRetry?: () => void;
  retryLabel?: string;
  icon?: ReactNode;
}

export function StateCard({
  variant,
  title,
  description,
  onRetry,
  retryLabel = 'Reintentar',
  icon,
}: StateCardProps) {
  const defaultIcon =
    variant === 'error' ? <AlertTriangle size={20} aria-hidden="true" /> : <Inbox size={20} aria-hidden="true" />;

  return (
    <div
      className={`state-card ${variant === 'error' ? 'state-card-error' : ''}`}
      role={variant === 'error' ? 'alert' : 'status'}
    >
      <span className="state-card-icon">{icon ?? defaultIcon}</span>
      <p className="state-card-title">{title}</p>
      <p className="state-card-description">{description}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          <RefreshCw size={14} aria-hidden="true" />
          {retryLabel}
        </Button>
      )}
    </div>
  );
}
