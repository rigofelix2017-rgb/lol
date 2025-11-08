import { useState, useRef, useEffect, memo } from 'react';
import { Input } from '@/components/ui/input';
import { Users, Coins, Settings, MessageSquare, ChevronDown, ChevronRight } from 'lucide-react';
import { GamePlayer } from '@/lib/game';

interface ChatMessage {
  id: string;
  walletAddress: string;
  displayName: string;
  message: string;
  timestamp: number;
}

interface ChatSocialWidgetProps {
  // Chat props
  messages: ChatMessage[];
  onSendMessage: (message: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  isRateLimited?: boolean;
  
  // Social props
  players: GamePlayer[];
  currentPlayer: GamePlayer | null;
  onPlayerTip?: (player: GamePlayer) => void;
}

type ActiveTab = 'chat' | 'social';

export const ChatSocialWidget = memo(function ChatSocialWidget({
  messages,
  onSendMessage,
  onFocus,
  onBlur,
  isRateLimited = false,
  players,
  currentPlayer,
  onPlayerTip
}: ChatSocialWidgetProps) {
  const [activeTab, setActiveTab] = useState<ActiveTab>('chat');
  const [inputValue, setInputValue] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['players']));
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const message = inputValue.trim();
    if (message) {
      onSendMessage(message);
      setInputValue('');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSubmit(e);
    } else if (e.key === 'Escape') {
      inputRef.current?.blur();
    }
  };

  const handleFocus = () => {
    setIsFocused(true);
    onFocus?.();
  };

  const handleBlur = () => {
    setIsFocused(false);
    onBlur?.();
  };

  const toggleSection = (section: string) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(section)) {
      newExpanded.delete(section);
    } else {
      newExpanded.add(section);
    }
    setExpandedSections(newExpanded);
  };

  // Function to focus chat input (called from parent)
  useEffect(() => {
    const focusChat = () => {
      if (activeTab !== 'chat') {
        setActiveTab('chat');
      }
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    };

    // Expose focus function to parent
    (window as any).focusChat = focusChat;
  }, [activeTab]);

  const onlinePlayers = players.filter(p => p.walletAddress !== currentPlayer?.walletAddress);

  return (
    <div 
      className="fixed bottom-4 left-4 w-80 h-48 vintage-screen"
      style={{
        background: 'linear-gradient(180deg, rgba(0,10,20,0.98) 0%, rgba(0,5,15,0.98) 100%)',
        border: '3px solid rgba(0,255,255,0.3)',
        borderRadius: '8px',
        boxShadow: `
          inset 0 4px 12px rgba(0,0,0,0.8),
          0 4px 20px rgba(0,0,0,0.5),
          0 0 40px rgba(0,255,255,0.1)
        `,
        zIndex: 50
      }}
      data-testid="chat-social-widget"
    >
      <div className="h-full flex flex-col">
        {/* Header with tabs */}
        <div 
          className="relative z-10"
          style={{
            background: 'linear-gradient(90deg, #00ffff 0%, #00ff41 50%, #00ffff 100%)',
            padding: '4px 8px',
            borderRadius: '5px 5px 0 0',
            boxShadow: '0 2px 10px rgba(0,255,255,0.5), inset 0 -1px 2px rgba(0,0,0,0.3)'
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setActiveTab('chat')}
                className={`flex items-center gap-1 px-2 py-1 text-xs font-bold font-mono tracking-wider transition-all ${
                  activeTab === 'chat' 
                    ? 'bg-black/20 rounded' 
                    : 'hover:bg-white/10 rounded'
                }`}
                style={{
                  color: '#001122',
                  textShadow: '0 1px 1px rgba(255,255,255,0.5)'
                }}
                data-testid="tab-chat"
              >
                <MessageSquare className="w-3 h-3" />
                CHAT
              </button>
              <div 
                className="w-px h-4 bg-black/20"
                style={{ margin: '0 2px' }}
              />
              <button
                onClick={() => setActiveTab('social')}
                className={`flex items-center gap-1 px-2 py-1 text-xs font-bold font-mono tracking-wider transition-all ${
                  activeTab === 'social' 
                    ? 'bg-black/20 rounded' 
                    : 'hover:bg-white/10 rounded'
                }`}
                style={{
                  color: '#001122',
                  textShadow: '0 1px 1px rgba(255,255,255,0.5)'
                }}
                data-testid="tab-social"
              >
                <Users className="w-3 h-3" />
                SOCIAL
              </button>
            </div>
            
            <span className="text-xs font-bold font-mono tracking-wider" style={{
              color: '#001122',
              textShadow: '0 1px 1px rgba(255,255,255,0.5)'
            }}>
              {activeTab === 'chat' ? '[50 MSG LIMIT]' : `[${onlinePlayers.length} ONLINE]`}
            </span>
          </div>
        </div>

        {/* Content area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {activeTab === 'chat' ? (
            <>
              {/* Chat messages */}
              <div 
                className="flex-1 overflow-y-auto p-2 text-xs leading-relaxed chat-scroll" 
                data-testid="container-chat-messages"
              >
                {messages.map((message) => (
                  <div key={message.id} className="mb-2 animate-fadeIn">
                    <span className="font-mono font-bold" style={{
                      color: '#00ffff',
                      textShadow: '0 0 8px rgba(0,255,255,0.6)'
                    }}>
                      {message.displayName}
                    </span>
                    <span style={{ color: '#ffaa00' }}>:</span>
                    <span className="font-mono ml-1" style={{
                      color: '#00ff41',
                      textShadow: '0 0 3px rgba(0,255,65,0.4)'
                    }}>
                      {message.message}
                    </span>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>
              
              {/* Chat input */}
              <div className="border-t border-retro-green p-2">
                <form onSubmit={handleSubmit}>
                  <Input
                    ref={inputRef}
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onFocus={handleFocus}
                    onBlur={handleBlur}
                    onKeyDown={handleKeyDown}
                    placeholder="TYPE MESSAGE... (ENTER TO SEND)"
                    maxLength={100}
                    className="w-full text-xs p-2 font-mono"
                    style={{
                      background: 'rgba(0,20,30,0.8)',
                      border: '2px solid rgba(0,255,255,0.4)',
                      color: '#00ff41',
                      textShadow: '0 0 3px rgba(0,255,65,0.5)',
                      boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.5)',
                      outline: 'none'
                    }}
                    data-testid="input-chat-message"
                    disabled={isRateLimited}
                  />
                </form>
              </div>
            </>
          ) : (
            /* Social content */
            <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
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
                  <div className="space-y-1 pl-6 max-h-20 overflow-y-auto">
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
      </div>

      {/* Rate limit warning */}
      {isRateLimited && activeTab === 'chat' && (
        <div className="absolute -top-6 left-0 bg-retro-red text-retro-black px-2 py-1 text-xs font-bold font-mono">
          RATE LIMITED - WAIT TO SEND
        </div>
      )}
    </div>
  );
});