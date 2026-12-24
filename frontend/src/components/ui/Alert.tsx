import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

interface AlertProps {
  variant: 'error' | 'success' | 'info';
  children: ReactNode;
}

export function Alert({ variant, children }: AlertProps) {
  const Icon =
    variant === 'success' ? CheckCircle2 : variant === 'info' ? Info : AlertCircle;
  const role = variant === 'error' ? 'alert' : 'status';

  return (
    <div className={`alert alert-${variant}`} role={role} aria-live={variant === 'error' ? 'assertive' : 'polite'}>
      <Icon size={17} className="alert-icon" aria-hidden="true" />
      <div className="alert-body">{children}</div>
    </div>
  );
}
