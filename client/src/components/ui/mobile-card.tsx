import { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface MobileCardProps {
  children: ReactNode;
  className?: string;
  'data-testid'?: string;
}

interface MobileCardSectionProps {
  title: string;
  children: ReactNode;
  className?: string;
  'data-testid'?: string;
}

interface MobileCardItemProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  onClick?: () => void;
  className?: string;
  'data-testid'?: string;
}

export function MobileCard({ children, className, 'data-testid': testId }: MobileCardProps) {
  return (
    <div 
      className={cn(
        'p-3 border border-retro-gray rounded bg-retro-black/50',
        'transition-colors duration-200',
        className
      )}
      data-testid={testId}
    >
      {children}
    </div>
  );
}

export function MobileCardSection({ title, children, className, 'data-testid': testId }: MobileCardSectionProps) {
  return (
    <div className={cn('space-y-4', className)} data-testid={testId}>
      <h3 className="text-sm font-bold text-retro-green font-mono">{title}</h3>
      <div className="space-y-3">
        {children}
      </div>
    </div>
  );
}

export function MobileCardItem({ 
  icon, 
  title, 
  description, 
  action, 
  onClick,
  className,
  'data-testid': testId 
}: MobileCardItemProps) {
  const Component = onClick ? 'button' : 'div';
  
  return (
    <MobileCard 
      className={cn(
        'flex items-center justify-between',
        onClick && 'cursor-pointer hover:border-retro-green/50 touch-target',
        className
      )}
      data-testid={testId}
    >
      <Component
        className={cn(
          'flex items-center gap-3 flex-1',
          onClick && 'text-left w-full'
        )}
        onClick={onClick}
      >
        {icon && (
          <div className="flex-shrink-0">
            {icon}
          </div>
        )}
        <div className="flex-1">
          <div className="text-sm font-mono text-retro-green">{title}</div>
          {description && (
            <div className="text-xs text-retro-gray mt-1">{description}</div>
          )}
        </div>
      </Component>
      {action && (
        <div className="flex-shrink-0 ml-3">
          {action}
        </div>
      )}
    </MobileCard>
  );
}