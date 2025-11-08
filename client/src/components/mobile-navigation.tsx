import { MessageCircle, Users, Settings, Menu, X } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useMobileLayout } from '@/contexts/mobile-layout-context';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface MobileNavigationProps {
  className?: string;
}

interface NavItem {
  id: 'chat' | 'social' | 'settings';
  label: string;
  icon: React.ComponentType<any>;
  color: string;
}

interface FabNavItem {
  id: 'social' | 'settings';
  label: string;
  icon: React.ComponentType<any>;
  color: string;
}

// Navigation items for bottom tab bar (includes chat)
const tabNavItems: NavItem[] = [
  {
    id: 'chat',
    label: 'Chat',
    icon: MessageCircle,
    color: 'text-retro-green'
  },
  {
    id: 'social',
    label: 'Social',
    icon: Users,
    color: 'text-retro-cyan'
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: Settings,
    color: 'text-retro-gray'
  }
];

// Navigation items for floating action button (excludes chat)
const fabNavItems: FabNavItem[] = [
  {
    id: 'social',
    label: 'Social',
    icon: Users,
    color: 'text-retro-cyan'
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: Settings,
    color: 'text-retro-gray'
  }
];

// Floating Action Button component with responsive sizing
function FloatingActionButton() {
  const [isExpanded, setIsExpanded] = useState(false);
  const { activeOverlay, setActiveOverlay } = useMobileLayout();

  const handleItemClick = (itemId: 'social' | 'settings') => {
    setActiveOverlay(activeOverlay === itemId ? null : itemId);
    setIsExpanded(false);
  };

  const toggleExpanded = () => {
    setIsExpanded(!isExpanded);
  };

  return (
    <div className="mobile-fab">
      {/* Expanded menu items */}
      {isExpanded && (
        <div className="absolute bottom-16 right-0 flex flex-col gap-2 mb-2">
          {fabNavItems.map((item, index) => {
            const Icon = item.icon;
            return (
              <Button
                key={item.id}
                variant="outline"
                size="icon"
                className={cn(
                  'mobile-fab-item rounded-full bg-retro-black border-2 touch-target',
                  item.color,
                  `border-current`,
                  'transition-all duration-200 ease-out',
                  'hover:bg-current hover:text-retro-black',
                  'fab-slide-in',
                  activeOverlay === item.id && 'bg-current text-retro-black'
                )}
                style={{
                  animationDelay: `${index * 50}ms`
                }}
                onClick={() => handleItemClick(item.id)}
                data-testid={`fab-${item.id}`}
              >
                <Icon className="w-5 h-5" />
              </Button>
            );
          })}
        </div>
      )}

      {/* Main FAB */}
      <Button
        variant="outline"
        size="icon"
        className={cn(
          'mobile-fab-main rounded-full touch-target',
          'bg-retro-black border-2 border-retro-green text-retro-green',
          'hover:bg-retro-green hover:text-retro-black',
          'transition-all duration-200',
          'shadow-lg shadow-retro-green/25',
          isExpanded && 'rotate-45'
        )}
        onClick={toggleExpanded}
        data-testid="fab-main"
      >
        {isExpanded ? (
          <X className="w-6 h-6" />
        ) : (
          <Menu className="w-6 h-6" />
        )}
      </Button>
    </div>
  );
}

// Bottom Tab Bar component with responsive styling
function BottomTabBar() {
  const { activeOverlay, setActiveOverlay } = useMobileLayout();

  const handleItemClick = (itemId: 'chat' | 'social' | 'settings') => {
    setActiveOverlay(activeOverlay === itemId ? null : itemId);
  };

  return (
    <div className="mobile-nav">
      <div className="flex justify-around items-center h-full px-2">
        {tabNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeOverlay === item.id;
          
          return (
            <Button
              key={item.id}
              variant="ghost"
              className={cn(
                'touch-target flex-1 flex flex-col items-center gap-1 h-full nav-button',
                'hover:bg-retro-gray/20',
                'transition-colors duration-200',
                isActive && 'bg-retro-gray/30'
              )}
              onClick={() => handleItemClick(item.id)}
              data-testid={`tab-${item.id}`}
            >
              <Icon 
                className={cn(
                  'nav-icon transition-colors',
                  isActive ? item.color : 'text-retro-gray',
                  isActive && 'drop-shadow-sm'
                )} 
              />
              <span 
                className={cn(
                  'font-mono transition-colors',
                  'text-[clamp(10px,2.2vw,12px)]',
                  isActive ? item.color : 'text-retro-gray'
                )}
              >
                {item.label}
              </span>
            </Button>
          );
        })}
      </div>
    </div>
  );
}

export function MobileNavigation({ className }: MobileNavigationProps) {
  const { isMobile, viewport } = useMobileLayout();
  const [navigationStyle, setNavigationStyle] = useState<'fab' | 'tabs'>('tabs');

  // Dynamic navigation style based on screen dimensions
  useEffect(() => {
    const updateNavigationStyle = () => {
      const isLandscape = window.innerWidth > window.innerHeight;
      const isSmallHeight = window.innerHeight < 600;
      const isVeryWide = window.innerWidth > 900;
      
      // Use FAB for landscape mode on small heights or very wide screens
      if ((isLandscape && isSmallHeight) || isVeryWide) {
        setNavigationStyle('fab');
      } else {
        setNavigationStyle('tabs');
      }
    };

    // Stable orientation change handler
    const handleOrientationChange = () => {
      // Delay to ensure orientation change is complete
      setTimeout(updateNavigationStyle, 100);
    };

    updateNavigationStyle();
    window.addEventListener('resize', updateNavigationStyle);
    window.addEventListener('orientationchange', handleOrientationChange);

    return () => {
      window.removeEventListener('resize', updateNavigationStyle);
      window.removeEventListener('orientationchange', handleOrientationChange);
    };
  }, []);

  // Calculate keyboard adjustment more precisely (only on mobile)
  const keyboardAdjustment = isMobile && viewport.isKeyboardOpen ? 
    Math.max(0, viewport.height - viewport.visualHeight - 20) : 0; // 20px buffer

  return (
    <div 
      className={cn('transition-transform duration-200', className)}
      style={{ 
        transform: keyboardAdjustment > 0 ? `translateY(-${keyboardAdjustment}px)` : 'none'
      }}
      data-testid="mobile-navigation"
    >
      {navigationStyle === 'fab' ? <FloatingActionButton /> : <BottomTabBar />}
    </div>
  );
}

// Animation styles are now handled in CSS