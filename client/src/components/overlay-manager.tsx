import { ReactNode, useEffect, useRef } from 'react';
import { useMobileLayout } from '@/contexts/mobile-layout-context';
import { cn } from '@/lib/utils';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface OverlayManagerProps {
  children: ReactNode;
  className?: string;
}

interface OverlayContentProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  className?: string;
}

export function OverlayContent({ isOpen, onClose, title, children, className }: OverlayContentProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const { isMobile } = useMobileLayout();

  // Handle swipe-down to close gesture
  useEffect(() => {
    if (!isOpen || !isMobile) return;

    let startY = 0;
    let currentY = 0;
    let isDragging = false;

    const handleTouchStart = (e: TouchEvent) => {
      startY = e.touches[0].clientY;
      isDragging = true;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isDragging) return;
      
      currentY = e.touches[0].clientY;
      const deltaY = currentY - startY;
      
      if (deltaY > 0) {
        // Only allow downward swipe
        const content = contentRef.current;
        if (content) {
          content.style.transform = `translateY(${Math.min(deltaY, 200)}px)`;
        }
      }
    };

    const handleTouchEnd = () => {
      if (!isDragging) return;
      
      const deltaY = currentY - startY;
      const content = contentRef.current;
      
      if (content) {
        if (deltaY > 100) {
          // Close if swiped down more than 100px
          onClose();
        } else {
          // Snap back
          content.style.transform = 'translateY(0)';
        }
      }
      
      isDragging = false;
    };

    const content = contentRef.current;
    if (content) {
      content.addEventListener('touchstart', handleTouchStart, { passive: true });
      content.addEventListener('touchmove', handleTouchMove, { passive: true });
      content.addEventListener('touchend', handleTouchEnd, { passive: true });
      
      return () => {
        content.removeEventListener('touchstart', handleTouchStart);
        content.removeEventListener('touchmove', handleTouchMove);
        content.removeEventListener('touchend', handleTouchEnd);
      };
    }
  }, [isOpen, isMobile, onClose]);

  // Handle escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  // Focus trap
  useEffect(() => {
    if (!isOpen) return;

    const content = contentRef.current;
    if (!content) return;

    const focusableElements = content.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    
    const firstElement = focusableElements[0] as HTMLElement;
    const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;

    const handleTabKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;

      if (e.shiftKey) {
        if (document.activeElement === firstElement) {
          e.preventDefault();
          lastElement?.focus();
        }
      } else {
        if (document.activeElement === lastElement) {
          e.preventDefault();
          firstElement?.focus();
        }
      }
    };

    document.addEventListener('keydown', handleTabKey);
    firstElement?.focus();

    return () => {
      document.removeEventListener('keydown', handleTabKey);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="mobile-overlay" data-testid="mobile-overlay">
      {/* Backdrop */}
      <div 
        className="absolute inset-0" 
        onClick={onClose}
        data-testid="overlay-backdrop"
      />
      
      {/* Content */}
      <div 
        ref={contentRef}
        className={cn('mobile-overlay-content open', className)}
        data-testid="overlay-content"
      >
        {/* Drag handle for mobile */}
        {isMobile && (
          <div className="flex justify-center p-2">
            <div className="w-8 h-1 bg-retro-gray rounded" />
          </div>
        )}
        
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-retro-gray">
          <h2 className="text-lg font-bold text-retro-green font-mono">{title}</h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="touch-target"
            data-testid="overlay-close"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>
        
        {/* Content */}
        <div className="p-4 overflow-y-auto touch-pan-y max-h-[70vh]">
          {children}
        </div>
      </div>
    </div>
  );
}

export function OverlayManager({ children, className }: OverlayManagerProps) {
  return (
    <div className={cn('fixed inset-0 pointer-events-none', className)}>
      <div className="pointer-events-auto">
        {children}
      </div>
    </div>
  );
}