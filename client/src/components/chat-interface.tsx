import { useState, useRef, useEffect, memo } from 'react';
import { Input } from '@/components/ui/input';
import { ExternalLink, ChevronUp, ChevronDown } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';

interface ChatMessage {
  id: string;
  walletAddress: string;
  displayName: string;
  message: string;
  timestamp: number;
}

interface ChatInterfaceProps {
  messages: ChatMessage[];
  onSendMessage: (message: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  isRateLimited?: boolean;
  onExpandSocialHub?: () => void;
  embedded?: boolean;
}

export const ChatInterface = memo(function ChatInterface({ 
  messages, 
  onSendMessage, 
  onFocus, 
  onBlur, 
  isRateLimited = false,
  onExpandSocialHub,
  embedded = false
}: ChatInterfaceProps) {
  const [inputValue, setInputValue] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const isMobile = useIsMobile();
  const [isCollapsed, setIsCollapsed] = useState(isMobile); // Collapsed by default on mobile
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const toggleCollapsed = () => {
    setIsCollapsed(!isCollapsed);
  };

  // Update collapsed state when switching between mobile and desktop
  useEffect(() => {
    if (isMobile && !isCollapsed) {
      // Don't auto-collapse if user manually expanded on mobile
      return;
    }
    if (!isMobile && isCollapsed) {
      // Auto-expand when switching to desktop
      setIsCollapsed(false);
    }
  }, [isMobile]);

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

  // Function to focus chat input (called from parent)
  useEffect(() => {
    const focusChat = () => {
      inputRef.current?.focus();
    };

    // Expose focus function to parent
    (window as any).focusChat = focusChat;
  }, []);

  if (embedded) {
    return (
      <div className={`vintage-screen transition-all duration-300 ${isCollapsed ? 'h-10' : 'h-48'} w-80`} style={{
        background: 'linear-gradient(180deg, rgba(0,10,20,0.98) 0%, rgba(0,5,15,0.98) 100%)',
        border: '3px solid rgba(0,255,255,0.3)',
        borderRadius: '0 0 8px 8px',
        borderTop: 'none',
        boxShadow: `
          inset 0 4px 12px rgba(0,0,0,0.8),
          0 4px 20px rgba(0,0,0,0.5),
          0 0 40px rgba(0,255,255,0.1)
        `
      }}>
        <div className="h-full flex flex-col relative">
          {/* Chat header */}
          <div className="relative z-10" style={{
            background: 'linear-gradient(90deg, #00ffff 0%, #00ff41 50%, #00ffff 100%)',
            padding: '4px 8px',
            boxShadow: '0 2px 10px rgba(0,255,255,0.5), inset 0 -1px 2px rgba(0,0,0,0.3)'
          }}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold font-mono tracking-wider" style={{
                color: '#001122',
                textShadow: '0 1px 1px rgba(255,255,255,0.5)'
              }}>
                GLOBAL CHAT
              </span>
              <div className="flex items-center gap-1">
                {/* Collapse toggle button - only show on mobile */}
                {isMobile && (
                  <button
                    onClick={toggleCollapsed}
                    className="p-1 transition-all hover:scale-110"
                    style={{ color: '#001122' }}
                    title={isCollapsed ? "Expand Chat" : "Collapse Chat"}
                    data-testid="button-toggle-chat"
                  >
                    {isCollapsed ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </button>
                )}
                {onExpandSocialHub && (
                  <button
                    onClick={onExpandSocialHub}
                    className="p-1 transition-all hover:scale-110"
                    style={{ color: '#001122' }}
                    title="Open Social Hub"
                    data-testid="button-expand-social-hub"
                  >
                    <ExternalLink className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          </div>
          
          {/* Chat messages - only show when not collapsed */}
          {!isCollapsed && (
            <>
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
          )}
        </div>
        
        {/* Rate limit warning */}
        {isRateLimited && (
          <div className="absolute -top-6 left-0 bg-retro-red text-retro-black px-2 py-1 text-xs font-bold font-mono">
            RATE LIMITED - WAIT TO SEND
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <div className={`chat-container vintage-screen ${isMobile ? 'fixed bottom-0 left-0 right-0 w-full' : 'absolute bottom-4 left-4 w-80'} transition-all duration-300 ${isCollapsed ? 'h-10' : 'h-48'}`} style={{
        background: 'linear-gradient(180deg, rgba(0,10,20,0.98) 0%, rgba(0,5,15,0.98) 100%)',
        border: '3px solid rgba(0,255,255,0.3)',
        borderRadius: '8px',
        boxShadow: `
          inset 0 4px 12px rgba(0,0,0,0.8),
          0 4px 20px rgba(0,0,0,0.5),
          0 0 40px rgba(0,255,255,0.1)
        `
      }}>
        <div className="h-full flex flex-col relative">
          {/* Chat header */}
          <div className="relative z-10" style={{
            background: 'linear-gradient(90deg, #00ffff 0%, #00ff41 50%, #00ffff 100%)',
            padding: '4px 8px',
            borderRadius: '5px 5px 0 0',
            boxShadow: '0 2px 10px rgba(0,255,255,0.5), inset 0 -1px 2px rgba(0,0,0,0.3)'
          }}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold font-mono tracking-wider" style={{
                color: '#001122',
                textShadow: '0 1px 1px rgba(255,255,255,0.5)'
              }}>
                GLOBAL CHAT
              </span>
              <div className="flex items-center gap-1">
                {/* Collapse toggle button - only show on mobile */}
                {isMobile && (
                  <button
                    onClick={toggleCollapsed}
                    className="p-1 transition-all hover:scale-110"
                    style={{ color: '#001122' }}
                    title={isCollapsed ? "Expand Chat" : "Collapse Chat"}
                    data-testid="button-toggle-chat"
                  >
                    {isCollapsed ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </button>
                )}
                {onExpandSocialHub && (
                  <button
                    onClick={onExpandSocialHub}
                    className="p-1 transition-all hover:scale-110"
                    style={{ color: '#001122' }}
                    title="Open Social Hub"
                    data-testid="button-expand-social-hub"
                  >
                    <ExternalLink className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          </div>
          
          {/* Chat messages - only show when not collapsed */}
          {!isCollapsed && (
            <>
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
          )}
        </div>
      </div>

      {/* Rate limit warning */}
      {isRateLimited && (
        <div className="absolute bottom-52 left-4 right-4 md:right-auto md:w-auto bg-red-500 border border-red-500 text-retro-black px-2 md:px-3 py-1 text-xs font-bold font-mono text-center md:text-left">
          <span className="md:hidden">RATE LIMITED</span>
          <span className="hidden md:inline">TOO MANY MESSAGES. SLOW DOWN.</span>
        </div>
      )}
    </>
  );
});
