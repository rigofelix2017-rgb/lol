import { forwardRef, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface MobileInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  icon?: ReactNode;
  action?: ReactNode;
}

interface MobileTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

interface MobileButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  icon?: ReactNode;
  children: ReactNode;
}

export const MobileInput = forwardRef<HTMLInputElement, MobileInputProps>(
  ({ className, label, error, icon, action, ...props }, ref) => {
    return (
      <div className="space-y-2">
        {label && (
          <label className="text-sm font-mono text-retro-green font-bold">
            {label}
          </label>
        )}
        <div className="relative">
          {icon && (
            <div className="absolute left-3 top-1/2 transform -translate-y-1/2 text-retro-gray">
              {icon}
            </div>
          )}
          <input
            className={cn(
              'w-full px-3 py-3 bg-retro-black border-2 border-retro-gray',
              'text-retro-green font-mono text-sm',
              'focus:border-retro-green focus:outline-none',
              'placeholder-retro-gray/60',
              'transition-colors duration-200',
              'touch-target',
              icon && 'pl-10',
              action && 'pr-12',
              error && 'border-vintage-error',
              className
            )}
            ref={ref}
            {...props}
          />
          {action && (
            <div className="absolute right-2 top-1/2 transform -translate-y-1/2">
              {action}
            </div>
          )}
        </div>
        {error && (
          <div className="text-xs text-vintage-error font-mono">{error}</div>
        )}
      </div>
    );
  }
);

export const MobileTextarea = forwardRef<HTMLTextAreaElement, MobileTextareaProps>(
  ({ className, label, error, ...props }, ref) => {
    return (
      <div className="space-y-2">
        {label && (
          <label className="text-sm font-mono text-retro-green font-bold">
            {label}
          </label>
        )}
        <textarea
          className={cn(
            'w-full px-3 py-3 bg-retro-black border-2 border-retro-gray',
            'text-retro-green font-mono text-sm',
            'focus:border-retro-green focus:outline-none',
            'placeholder-retro-gray/60',
            'transition-colors duration-200',
            'resize-none',
            error && 'border-vintage-error',
            className
          )}
          ref={ref}
          {...props}
        />
        {error && (
          <div className="text-xs text-vintage-error font-mono">{error}</div>
        )}
      </div>
    );
  }
);

export function MobileButton({ 
  variant = 'primary', 
  size = 'md', 
  icon, 
  children, 
  className,
  ...props 
}: MobileButtonProps) {
  return (
    <Button
      variant="outline"
      className={cn(
        'font-mono font-bold border-2 transition-all duration-200 touch-target',
        // Size variants
        {
          'text-xs px-3 py-2': size === 'sm',
          'text-sm px-4 py-3': size === 'md',
          'text-base px-6 py-4': size === 'lg',
        },
        // Color variants
        {
          'border-retro-green text-retro-green hover:bg-retro-green hover:text-retro-black': variant === 'primary',
          'border-retro-cyan text-retro-cyan hover:bg-retro-cyan hover:text-retro-black': variant === 'secondary',
          'border-retro-gray text-retro-gray hover:bg-retro-gray hover:text-retro-black': variant === 'outline',
          'border-transparent text-retro-green hover:bg-retro-green/20': variant === 'ghost',
        },
        className
      )}
      {...props}
    >
      <div className="flex items-center gap-2">
        {icon && <span className="flex-shrink-0">{icon}</span>}
        {children}
      </div>
    </Button>
  );
}

MobileInput.displayName = 'MobileInput';
MobileTextarea.displayName = 'MobileTextarea';