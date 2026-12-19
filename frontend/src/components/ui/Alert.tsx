import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, TriangleAlert } from 'lucide-react';

type AlertVariant = 'success' | 'error' | 'warning' | 'info';

interface AlertProps {
  variant: AlertVariant;
  title?: string;
  children: ReactNode;
  className?: string;
}

const styles: Record<AlertVariant, { box: string; icon: typeof Info }> = {
  success: {
    box: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    icon: CheckCircle2,
  },
  error: {
    box: 'bg-red-50 border-red-200 text-red-900',
    icon: AlertCircle,
  },
  warning: {
    box: 'bg-amber-50 border-amber-200 text-amber-900',
    icon: TriangleAlert,
  },
  info: {
    box: 'bg-sky-50 border-sky-200 text-sky-900',
    icon: Info,
  },
};

export function Alert({ variant, title, children, className = '' }: AlertProps) {
  const { box, icon: Icon } = styles[variant];

  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-xl border p-3.5 text-sm ${box} ${className}`}
    >
      <Icon className="h-5 w-5 shrink-0 mt-0.5" />
      <div className="space-y-1">
        {title && <p className="font-semibold">{title}</p>}
        <div className="leading-relaxed opacity-95">{children}</div>
      </div>
    </div>
  );
}
