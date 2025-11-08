import { useState, useRef, useEffect } from 'react';
import { X, Minimize2, ChevronDown, ChevronRight, Users, Coins, Settings } from 'lucide-react';
import { GamePlayer } from '@/lib/game';

interface SocialHubProps {
  isOpen: boolean;
  onClose: () => void;
  players: GamePlayer[];
  currentPlayer: GamePlayer | null;
  onPlayerTip?: (player: GamePlayer) => void;
  embedded?: boolean;
}

interface Position {
  x: number;
  y: number;
}

export function SocialHub({ isOpen, onClose, players, currentPlayer, onPlayerTip, embedded = false }: SocialHubProps) {
  const [isMinimized, setIsMinimized] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());
  const [position, setPosition] = useState<Position>({ x: 16, y: 100 });
  const widgetRef = useRef<HTMLDivElement>(null);

  const toggleSection = (section: string) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(section)) {
      newExpanded.delete(section);
    } else {
      newExpanded.add(section);
    }
    setExpandedSections(newExpanded);
  };


  // Position widget directly above the chat interface
  useEffect(() => {
    if (isOpen && !embedded) {
      // Position above the chat interface (chat is at bottom-4 left-4, width 320px, height 192px)
      // Social hub should be positioned directly above it
      setPosition({
        x: 16, // Same as chat's left-4 (16px)
        y: window.innerHeight - 440 // Above chat (chat height 192px + bottom 16px + small gap)
      });
    }
  }, [isOpen, embedded, window.innerHeight]);

  if (!isOpen) return null;

  const onlinePlayers = players.filter(p => p.walletAddress !== currentPlayer?.walletAddress);

  if (embedded) {
    return (
      <div
        ref={widgetRef}
        className="bg-retro-darkgreen border-2 border-retro-green rounded-t-md border-b-0 w-80 text-retro-green font-mono text-xs"
        data-testid="social-hub"
      >
        {/* Header */}
        <div 
          className="flex items-center justify-between p-2 border-b border-retro-green/30 bg-retro-green text-retro-black"
          data-testid="social-hub-header"
        >
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4" />
            <span className="font-bold">SOCIAL HUB</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setIsMinimized(!isMinimized)}
              className="text-retro-black hover:text-retro-darkgreen transition-colors p-1"
              data-testid="button-minimize-social-hub"
            >
              <Minimize2 className="w-3 h-3" />
            </button>
            <button
              onClick={onClose}
              className="text-retro-black hover:text-retro-darkgreen transition-colors p-1"
              data-testid="button-close-social-hub"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Content - hidden when minimized */}
        {!isMinimized && (
          <div className="p-3 space-y-3 max-h-96 overflow-y-auto">
            {/* Players Section */}
            <div className="space-y-2">
              <button
                onClick={() => toggleSection('players')}
                className="w-full flex items-center justify-between text-retro-green hover:text-retro-cyan transition-colors"
                data-testid="button-toggle-players"
              >
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  <span className="font-bold">PLAYERS ({onlinePlayers.length} online)</span>
                </div>
                {expandedSections.has('players') ? (
                  <ChevronDown className="w-3 h-3" />
                ) : (
                  <ChevronRight className="w-3 h-3" />
                )}
              </button>

              {expandedSections.has('players') && (
                <div className="space-y-1 pl-6 max-h-32 overflow-y-auto">
                  {onlinePlayers.map(player => (
                    <div key={player.walletAddress} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div 
                          className="w-2 h-2 rounded-full" 
                          style={{ backgroundColor: player.color }}
                        />
                        <span 
                          className="text-retro-green text-xs truncate"
                          title={player.displayName}
                          data-testid={`text-player-${player.walletAddress}`}
                        >
                          {player.displayName}
                        </span>
                      </div>
                      {onPlayerTip && (
                        <button
                          onClick={() => onPlayerTip(player)}
                          className="text-retro-amber hover:text-retro-yellow transition-colors text-xs px-1"
                          data-testid={`button-tip-${player.walletAddress}`}
                        >
                          TIP
                        </button>
                      )}
                    </div>
                  ))}
                  {onlinePlayers.length === 0 && (
                    <div className="text-retro-green/60 text-xs">No other players online</div>
                  )}
                </div>
              )}
            </div>

            {/* Tips Section */}
            <div className="space-y-2">
              <button
                onClick={() => toggleSection('tips')}
                className="w-full flex items-center justify-between text-retro-green hover:text-retro-cyan transition-colors"
                data-testid="button-toggle-tips"
              >
                <div className="flex items-center gap-2">
                  <Coins className="w-4 h-4" />
                  <span className="font-bold">TIPS & ECONOMY</span>
                </div>
                {expandedSections.has('tips') ? (
                  <ChevronDown className="w-3 h-3" />
                ) : (
                  <ChevronRight className="w-3 h-3" />
                )}
              </button>

              {expandedSections.has('tips') && (
                <div className="space-y-2 pl-6">
                  <div className="text-retro-green/80 text-xs">
                    <div>Balance: Check tips modal</div>
                    <div>Recent activity: View in tips modal</div>
                  </div>
                  <button 
                    className="text-retro-amber hover:text-retro-yellow transition-colors text-xs underline"
                    data-testid="button-manage-tips"
                  >
                    [MANAGE TIPS]
                  </button>
                </div>
              )}
            </div>

            {/* Settings Section */}
            <div className="space-y-2">
              <button
                onClick={() => toggleSection('settings')}
                className="w-full flex items-center justify-between text-retro-green hover:text-retro-cyan transition-colors"
                data-testid="button-toggle-settings"
              >
                <div className="flex items-center gap-2">
                  <Settings className="w-4 h-4" />
                  <span className="font-bold">SETTINGS</span>
                </div>
                {expandedSections.has('settings') ? (
                  <ChevronDown className="w-3 h-3" />
                ) : (
                  <ChevronRight className="w-3 h-3" />
                )}
              </button>

              {expandedSections.has('settings') && (
                <div className="space-y-1 pl-6">
                  <div className="text-retro-green/60 text-xs">Settings coming soon...</div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      ref={widgetRef}
      className="fixed bg-retro-darkgreen border-2 border-retro-green text-retro-green font-mono text-xs"
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
        width: '320px',
        zIndex: 60
      }}
      data-testid="social-hub"
    >
      {/* Header */}
      <div 
        className="flex items-center justify-between p-2 border-b border-retro-green/30 bg-retro-green text-retro-black"
        data-testid="social-hub-header"
      >
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4" />
          <span className="font-bold">SOCIAL HUB</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setIsMinimized(!isMinimized)}
            className="text-retro-black hover:text-retro-darkgreen transition-colors p-1"
            data-testid="button-minimize-social-hub"
          >
            <Minimize2 className="w-3 h-3" />
          </button>
          <button
            onClick={onClose}
            className="text-retro-black hover:text-retro-darkgreen transition-colors p-1"
            data-testid="button-close-social-hub"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Content - hidden when minimized */}
      {!isMinimized && (
        <div className="p-3 space-y-3 max-h-96 overflow-y-auto">
          {/* Players Section */}
          <div className="space-y-2">
            <button
              onClick={() => toggleSection('players')}
              className="w-full flex items-center justify-between text-retro-green hover:text-retro-cyan transition-colors"
              data-testid="button-toggle-players"
            >
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4" />
                <span className="font-bold">PLAYERS ({onlinePlayers.length} online)</span>
              </div>
              {expandedSections.has('players') ? (
                <ChevronDown className="w-3 h-3" />
              ) : (
                <ChevronRight className="w-3 h-3" />
              )}
            </button>

            {expandedSections.has('players') && (
              <div className="space-y-1 pl-6 max-h-32 overflow-y-auto">
                {onlinePlayers.map(player => (
                  <div key={player.walletAddress} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-2 h-2 rounded-full" 
                        style={{ backgroundColor: player.color }}
                      />
                      <span 
                        className="text-retro-green text-xs truncate"
                        title={player.displayName}
                        data-testid={`text-player-${player.walletAddress}`}
                      >
                        {player.displayName}
                      </span>
                    </div>
                    {onPlayerTip && (
                      <button
                        onClick={() => onPlayerTip(player)}
                        className="text-retro-amber hover:text-retro-yellow transition-colors text-xs px-1"
                        data-testid={`button-tip-${player.walletAddress}`}
                      >
                        TIP
                      </button>
                    )}
                  </div>
                ))}
                {onlinePlayers.length === 0 && (
                  <div className="text-retro-green/60 text-xs">No other players online</div>
                )}
              </div>
            )}
          </div>

          {/* Tips Section */}
          <div className="space-y-2">
            <button
              onClick={() => toggleSection('tips')}
              className="w-full flex items-center justify-between text-retro-green hover:text-retro-cyan transition-colors"
              data-testid="button-toggle-tips"
            >
              <div className="flex items-center gap-2">
                <Coins className="w-4 h-4" />
                <span className="font-bold">TIPS & ECONOMY</span>
              </div>
              {expandedSections.has('tips') ? (
                <ChevronDown className="w-3 h-3" />
              ) : (
                <ChevronRight className="w-3 h-3" />
              )}
            </button>

            {expandedSections.has('tips') && (
              <div className="space-y-2 pl-6">
                <div className="text-retro-green/80 text-xs">
                  <div>Balance: Check tips modal</div>
                  <div>Recent activity: View in tips modal</div>
                </div>
                <button 
                  className="text-retro-amber hover:text-retro-yellow transition-colors text-xs underline"
                  data-testid="button-manage-tips"
                >
                  [MANAGE TIPS]
                </button>
              </div>
            )}
          </div>

          {/* Settings Section */}
          <div className="space-y-2">
            <button
              onClick={() => toggleSection('settings')}
              className="w-full flex items-center justify-between text-retro-green hover:text-retro-cyan transition-colors"
              data-testid="button-toggle-settings"
            >
              <div className="flex items-center gap-2">
                <Settings className="w-4 h-4" />
                <span className="font-bold">SETTINGS</span>
              </div>
              {expandedSections.has('settings') ? (
                <ChevronDown className="w-3 h-3" />
              ) : (
                <ChevronRight className="w-3 h-3" />
              )}
            </button>

            {expandedSections.has('settings') && (
              <div className="space-y-1 pl-6">
                <div className="text-retro-green/60 text-xs">Settings coming soon...</div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}