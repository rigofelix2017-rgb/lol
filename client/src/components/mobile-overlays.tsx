import { useState, useRef, useEffect, useCallback } from 'react';
import { useMobileLayout } from '@/contexts/mobile-layout-context';
import { OverlayContent, OverlayManager } from '@/components/overlay-manager';
import { ChatInterface } from '@/components/chat-interface';
import { SocialHub } from '@/components/social-hub';
import { Button } from '@/components/ui/button';
import { Volume2, VolumeX, Zap, ZapOff, Smartphone, Monitor, Send, MessageCircle, Users, AlertCircle, UserPlus, Wallet, Star, ChevronRight, User, Info, Palette, Shield, LogOut, Trash2, Download, Upload, Globe, MapPin, Copy, QrCode, ArrowDownToLine, Share, ExternalLink } from 'lucide-react';
import { cn } from '@/lib/utils';
import { MobileCard, MobileCardSection, MobileCardItem } from '@/components/ui/mobile-card';
import { MobileInput, MobileButton } from '@/components/ui/mobile-input';
import { GamePlayer } from '@/lib/game';
import { useQuery } from '@tanstack/react-query';
import { useIsSignedIn, useEvmAddress } from "@coinbase/cdp-hooks";
import { useToast } from '@/hooks/use-toast';
import QRCode from 'qrcode';
import { tokenManager } from '@/lib/token-config';
import { ethers } from 'ethers';

// Chat Overlay Component
interface ChatOverlayProps {
  messages: any[];
  proximityChatMessages?: any[];
  nearbyPlayers?: string[];
  onSendMessage: (message: string) => void;
  onSendProximityMessage?: (message: string) => void;
  isRateLimited?: boolean;
  onExpandSocialHub?: () => void;
}

export function ChatOverlay({ 
  messages, 
  proximityChatMessages = [], 
  nearbyPlayers = [], 
  onSendMessage, 
  onSendProximityMessage, 
  isRateLimited, 
  onExpandSocialHub 
}: ChatOverlayProps) {
  const { activeOverlay, setActiveOverlay } = useMobileLayout();
  const isOpen = activeOverlay === 'chat';
  const [inputValue, setInputValue] = useState('');
  const [chatMode, setChatMode] = useState<'global' | 'proximity'>('global');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  
  // Switch to global mode if no nearby players
  useEffect(() => {
    if (chatMode === 'proximity' && nearbyPlayers.length === 0) {
      setChatMode('global');
    }
  }, [nearbyPlayers.length, chatMode]);

  // Get current messages based on mode
  const currentMessages = chatMode === 'global' ? messages : proximityChatMessages;
  const canUseProximity = nearbyPlayers.length > 0 && onSendProximityMessage;
  
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [currentMessages, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const message = inputValue.trim();
    if (message && !isRateLimited) {
      if (chatMode === 'global') {
        onSendMessage(message);
      } else if (onSendProximityMessage) {
        onSendProximityMessage(message);
      }
      setInputValue('');
    }
  };
  
  const toggleChatMode = () => {
    const newMode = chatMode === 'global' ? 'proximity' : 'global';
    setChatMode(newMode);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSubmit(e);
    }
  };

  return (
    <OverlayContent
      isOpen={isOpen}
      onClose={() => setActiveOverlay(null)}
      title={chatMode === 'global' ? 'Global Chat' : `Proximity Chat (${nearbyPlayers.length} nearby)`}
      data-testid="mobile-chat-overlay"
    >
      <div className="space-y-6">
        {/* Chat Mode Toggle */}
        <MobileCardSection title="Chat Mode">
          <MobileCardItem
            icon={chatMode === 'global' ? <Globe className="w-5 h-5 text-retro-green" /> : <MapPin className="w-5 h-5 text-retro-amber" />}
            title={chatMode === 'global' ? 'Global Chat' : 'Proximity Chat'}
            description={chatMode === 'global' 
              ? 'Chat with all players worldwide'
              : `Chat with ${nearbyPlayers.length} nearby players`
            }
            onClick={canUseProximity ? toggleChatMode : undefined}
            action={
              <MobileButton
                variant={chatMode === 'global' ? "outline" : "primary"}
                size="sm"
                onClick={toggleChatMode}
                disabled={!canUseProximity}
                data-testid="button-toggle-chat-mode"
              >
                {chatMode === 'global' ? 'Switch to Proximity' : 'Switch to Global'}
              </MobileButton>
            }
          />
          
          {/* Chat Stats */}
          <MobileCardItem
            icon={<MessageCircle className="w-5 h-5 text-retro-green" />}
            title="Messages"
            description={`${currentMessages.length} messages • ${chatMode === 'global' ? '50 msg limit' : 'Location-based'}`}
            action={
              onExpandSocialHub && (
                <MobileButton
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setActiveOverlay('social');
                    onExpandSocialHub?.();
                  }}
                  data-testid="button-open-social"
                >
                  <Users className="w-4 h-4" />
                </MobileButton>
              )
            }
          />
          
          {!canUseProximity && chatMode === 'proximity' && (
            <MobileCardItem
              icon={<AlertCircle className="w-5 h-5 text-retro-gray" />}
              title="No Nearby Players"
              description="Move closer to other players to use proximity chat"
            />
          )}
          
          {isRateLimited && (
            <MobileCardItem
              icon={<AlertCircle className="w-5 h-5 text-vintage-error" />}
              title="Rate Limited"
              description="Please wait before sending another message"
            />
          )}
        </MobileCardSection>

        {/* Chat Messages */}
        <MobileCardSection title="Messages">
          <MobileCard className="h-64">
            <div 
              className="h-full overflow-y-auto p-3 space-y-3 touch-pan-y" 
              data-testid="container-chat-messages"
            >
              {currentMessages.length === 0 ? (
                <div className="text-center text-retro-gray text-sm font-mono py-8">
                  {chatMode === 'global' 
                    ? 'No messages yet. Be the first to chat!' 
                    : nearbyPlayers.length === 0
                      ? 'Move closer to other players to start proximity chat'
                      : 'No proximity messages yet. Say hello to nearby players!'
                  }
                </div>
              ) : (
                currentMessages.map((message) => (
                  <div key={message.id} className="animate-fadeIn">
                    <div className="text-xs font-mono">
                      <span className="text-retro-cyan font-bold">
                        {message.displayName}
                      </span>
                      <span className="text-retro-amber mx-1">:</span>
                      <span className="text-retro-green">
                        {message.message}
                      </span>
                    </div>
                    <div className="text-[10px] text-retro-gray font-mono mt-1">
                      {new Date(message.timestamp).toLocaleTimeString()}
                    </div>
                  </div>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>
          </MobileCard>
        </MobileCardSection>

        {/* Send Message */}
        <MobileCardSection title="Send Message">
          <MobileCard>
            <form onSubmit={handleSubmit} className="space-y-3">
              <MobileInput
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={chatMode === 'global' 
                  ? 'Type your message...'
                  : nearbyPlayers.length > 0
                    ? `Message ${nearbyPlayers.length} nearby players...`
                    : 'Move closer to players first...'
                }
                maxLength={100}
                disabled={isRateLimited || (chatMode === 'proximity' && nearbyPlayers.length === 0)}
                data-testid="input-chat-message"
                icon={<MessageCircle className="w-4 h-4" />}
              />
              <div className="flex justify-between items-center">
                <span className="text-xs text-retro-gray font-mono">
                  {inputValue.length}/100 characters
                </span>
                <MobileButton
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={!inputValue.trim() || isRateLimited}
                  icon={<Send className="w-4 h-4" />}
                  data-testid="button-send-message"
                >
                  Send
                </MobileButton>
              </div>
            </form>
          </MobileCard>
        </MobileCardSection>
      </div>
    </OverlayContent>
  );
}

// Social Hub Overlay Component
interface SocialHubOverlayProps {
  players: any[];
  currentPlayer: any;
  onPlayerTip: (player: any) => void;
}

export function SocialHubOverlay({ players, currentPlayer, onPlayerTip }: SocialHubOverlayProps) {
  const { activeOverlay, setActiveOverlay } = useMobileLayout();
  const isOpen = activeOverlay === 'social';
  
  const onlinePlayers = players.filter(p => p.walletAddress !== currentPlayer?.walletAddress);

  return (
    <OverlayContent
      isOpen={isOpen}
      onClose={() => setActiveOverlay(null)}
      title="Social Hub"
      data-testid="mobile-social-overlay"
    >
      <div className="space-y-6">
        {/* Current Player Info */}
        <MobileCardSection title="Your Profile">
          <MobileCardItem
            icon={
              <div 
                className="w-5 h-5 rounded-full border-2 border-white" 
                style={{ backgroundColor: currentPlayer?.color || '#00FFFF' }}
              />
            }
            title={currentPlayer?.displayName || 'Unknown Player'}
            description={`Wallet: ${currentPlayer?.walletAddress ? currentPlayer.walletAddress.slice(0, 8) + '...' + currentPlayer.walletAddress.slice(-4) : 'Not connected'}`}
          />
        </MobileCardSection>

        {/* Online Players */}
        <MobileCardSection title={`Online Players (${onlinePlayers.length})`}>
          {onlinePlayers.length === 0 ? (
            <MobileCard>
              <div className="text-center text-retro-gray text-sm font-mono py-6">
                No other players online.
                Be the first to invite friends!
              </div>
            </MobileCard>
          ) : (
            <MobileCard className="max-h-64 overflow-y-auto">
              <div className="space-y-3 p-2" data-testid="container-online-players">
                {onlinePlayers.map(player => (
                  <div key={player.walletAddress} className="flex items-center justify-between p-2 border border-retro-gray/30 rounded">
                    <div className="flex items-center gap-3">
                      <div 
                        className="w-4 h-4 rounded-full border border-retro-gray/50" 
                        style={{ backgroundColor: player.color }}
                      />
                      <div>
                        <div 
                          className="text-sm font-mono text-retro-green font-bold"
                          title={player.displayName}
                          data-testid={`text-player-${player.walletAddress}`}
                        >
                          {player.displayName}
                        </div>
                        <div className="text-xs text-retro-gray font-mono">
                          {player.walletAddress.slice(0, 6) + '...' + player.walletAddress.slice(-4)}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {onPlayerTip && (
                        <MobileButton
                          variant="secondary"
                          size="sm"
                          onClick={() => onPlayerTip(player)}
                          icon={<Star className="w-4 h-4" />}
                          data-testid={`button-tip-${player.walletAddress}`}
                        >
                          Tip
                        </MobileButton>
                      )}
                      <MobileButton
                        variant="ghost"
                        size="sm"
                        icon={<ChevronRight className="w-4 h-4" />}
                        data-testid={`button-view-${player.walletAddress}`}
                      >
                        View
                      </MobileButton>
                    </div>
                  </div>
                ))}
              </div>
            </MobileCard>
          )}
        </MobileCardSection>


        {/* Economy & Tips */}
        <MobileCardSection title="Economy & Tips">
          <MobileCardItem
            icon={<Star className="w-5 h-5 text-retro-yellow" />}
            title="Tip History"
            description="View your giving and receiving history"
            action={
              <MobileButton
                variant="outline"
                size="sm"
                data-testid="button-view-tips"
              >
                History
              </MobileButton>
            }
          />
        </MobileCardSection>
      </div>
    </OverlayContent>
  );
}


// Settings Overlay Component
export function SettingsOverlay() {
  const { activeOverlay, setActiveOverlay } = useMobileLayout();
  const isOpen = activeOverlay === 'settings';
  const { isSignedIn } = useIsSignedIn();
  const { evmAddress } = useEvmAddress();
  const { toast } = useToast();
  
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [hapticEnabled, setHapticEnabled] = useState(true);
  const [showQRCode, setShowQRCode] = useState(false);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');

  const toggleAudio = () => {
    setAudioEnabled(!audioEnabled);
  };

  const toggleHaptic = () => {
    setHapticEnabled(!hapticEnabled);
  };



  // Wallet management functions
  const copyAddressToClipboard = async () => {
    if (!evmAddress) return;
    try {
      await navigator.clipboard.writeText(evmAddress);
      toast({
        title: "Address Copied",
        description: "Wallet address copied to clipboard",
      });
    } catch (error) {
      toast({
        title: "Copy Failed",
        description: "Failed to copy address to clipboard",
        variant: "destructive",
      });
    }
  };

  const generateQRCode = async () => {
    if (!evmAddress) return;
    try {
      const qrDataUrl = await QRCode.toDataURL(evmAddress, {
        width: 200,
        margin: 2,
        color: {
          dark: '#000000',  // Black for better scanner compatibility
          light: '#FFFFFF'  // White background
        }
      });
      setQrCodeDataUrl(qrDataUrl);
      setShowQRCode(true);
    } catch (error) {
      toast({
        title: "QR Code Error",
        description: "Failed to generate QR code",
        variant: "destructive",
      });
    }
  };

  const shareWalletAddress = async () => {
    if (!evmAddress) return;
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'My Wallet Address',
          text: `Send crypto to my wallet: ${evmAddress}`,
          url: `https://basescan.org/address/${evmAddress}`
        });
      } else {
        // Fallback to clipboard if share is not available
        await copyAddressToClipboard();
      }
    } catch (error) {
      toast({
        title: "Share Failed",
        description: "Failed to share wallet address",
        variant: "destructive",
      });
    }
  };

  const formatAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  // Memoized provider to avoid creating new instances
  const baseProvider = useCallback(() => {
    return new ethers.JsonRpcProvider('https://mainnet.base.org');
  }, []);

  // Balance fetching with improved error handling
  const { data: balanceData, isLoading: loadingBalances, error: balanceError } = useQuery({
    queryKey: ['wallet-balances', evmAddress],
    queryFn: async () => {
      if (!evmAddress) return null;
      
      try {
        const provider = baseProvider();
        
        // Fetch ETH balance
        const ethBalance = await provider.getBalance(evmAddress);
        const ethBalanceFormatted = ethers.formatEther(ethBalance);
        
        // Fetch USDC balance
        const usdcToken = tokenManager.getTokenBySymbol('USDC');
        let usdcBalance = '0';
        
        if (usdcToken && usdcToken.address && usdcToken.address !== '0x0000000000000000000000000000000000000000') {
          try {
            const usdcContract = new ethers.Contract(
              usdcToken.address,
              [
                'function balanceOf(address) view returns (uint256)',
                'function decimals() view returns (uint8)'
              ],
              provider
            );
            const usdcBalanceRaw = await usdcContract.balanceOf(evmAddress);
            usdcBalance = ethers.formatUnits(usdcBalanceRaw, usdcToken.decimals);
          } catch (usdcError) {
            console.warn('Failed to fetch USDC balance:', usdcError);
            // Keep USDC as 0 if it fails but don't fail the whole query
          }
        }
        
        return {
          eth: parseFloat(ethBalanceFormatted).toFixed(4),
          usdc: parseFloat(usdcBalance).toFixed(2)
        };
      } catch (error) {
        console.error('Failed to fetch wallet balances:', error);
        throw error; // Let React Query handle the error state
      }
    },
    enabled: !!(isSignedIn && evmAddress),
    refetchInterval: 30000, // Refresh every 30 seconds
    retry: 2, // Retry failed requests
    retryDelay: 1000, // Wait 1 second between retries
  });

  return (
    <OverlayContent
      isOpen={isOpen}
      onClose={() => setActiveOverlay(null)}
      title="Settings"
      data-testid="mobile-settings-overlay"
    >
      <div className="space-y-6">

        {/* Wallet & Payments */}
        {isSignedIn && evmAddress ? (
          <MobileCardSection title="Wallet & Payments">
            <MobileCardItem
              icon={<Wallet className="w-5 h-5 text-retro-green" />}
              title="Embedded Wallet"
              description={`Connected: ${formatAddress(evmAddress)}`}
              action={
                <MobileButton
                  variant="outline"
                  size="sm"
                  onClick={copyAddressToClipboard}
                  icon={<Copy className="w-4 h-4" />}
                  data-testid="button-copy-address"
                >
                  Copy
                </MobileButton>
              }
            />
            <MobileCardItem
              icon={<QrCode className="w-5 h-5 text-retro-cyan" />}
              title="QR Code"
              description="Generate QR code for your wallet address"
              onClick={generateQRCode}
              action={
                <MobileButton
                  variant="outline"
                  size="sm"
                  onClick={generateQRCode}
                  data-testid="button-generate-qr"
                >
                  Generate
                </MobileButton>
              }
            />
            <MobileCardItem
              icon={<ArrowDownToLine className="w-5 h-5 text-retro-amber" />}
              title="Receive Deposits"
              description="Share your address to receive crypto payments"
              onClick={shareWalletAddress}
              action={
                <MobileButton
                  variant="outline"
                  size="sm"
                  onClick={shareWalletAddress}
                  icon={<Share className="w-4 h-4" />}
                  data-testid="button-share-address"
                >
                  Share
                </MobileButton>
              }
            />
            <MobileCardItem
              icon={<ExternalLink className="w-5 h-5 text-retro-blue" />}
              title="View on Explorer"
              description="Check your wallet activity on BaseScan"
              onClick={() => {
                const link = document.createElement('a');
                link.href = `https://basescan.org/address/${evmAddress}`;
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
                link.click();
              }}
              action={
                <MobileButton
                  variant="outline"
                  size="sm"
                  data-testid="button-view-explorer"
                >
                  Open
                </MobileButton>
              }
            />
            
            {/* Balance Display */}
            <MobileCard>
              <div className="p-3 space-y-3">
                <h4 className="text-sm font-mono font-bold text-retro-green">Wallet Balance</h4>
                {loadingBalances ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-retro-gray font-mono">Loading balances...</span>
                      <div className="w-4 h-4 border-2 border-retro-cyan border-t-transparent rounded-full animate-spin" data-testid="loading-balance"></div>
                    </div>
                  </div>
                ) : balanceError ? (
                  <div className="space-y-2">
                    <div className="text-center text-xs text-retro-red font-mono py-2" data-testid="error-balance">
                      Failed to load balances
                    </div>
                    <MobileButton
                      variant="outline"
                      size="sm"
                      onClick={() => window.location.reload()}
                      className="w-full"
                      data-testid="button-retry-balance"
                    >
                      Retry
                    </MobileButton>
                  </div>
                ) : balanceData ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between p-2 border border-retro-gray/30 rounded">
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 bg-retro-blue rounded-full"></div>
                        <span className="text-xs font-mono text-retro-gray">ETH</span>
                      </div>
                      <span className="text-xs font-mono font-bold text-retro-green" data-testid="text-eth-balance">
                        {balanceData.eth}
                      </span>
                    </div>
                    <div className="flex items-center justify-between p-2 border border-retro-gray/30 rounded">
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 bg-retro-green rounded-full"></div>
                        <span className="text-xs font-mono text-retro-gray">USDC</span>
                      </div>
                      <span className="text-xs font-mono font-bold text-retro-green" data-testid="text-usdc-balance">
                        ${balanceData.usdc}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="text-center text-xs text-retro-gray font-mono py-2">
                    No balance data available
                  </div>
                )}
                <div className="text-center">
                  <div className="text-xs text-retro-amber font-mono font-bold">
                    Deposit Instructions
                  </div>
                  <div className="text-xs text-retro-gray font-mono mt-1">
                    Send ETH or USDC to your wallet address above.
                    Use Base network only. Always verify address before sending.
                  </div>
                </div>
              </div>
            </MobileCard>
            
            {/* QR Code Modal */}
            {showQRCode && qrCodeDataUrl && (
              <MobileCard>
                <div className="p-4 text-center space-y-4">
                  <h4 className="text-sm font-mono font-bold text-retro-green">Your Wallet QR Code</h4>
                  <div className="flex justify-center">
                    <img 
                      src={qrCodeDataUrl} 
                      alt="Wallet QR Code" 
                      className="border-2 border-retro-cyan rounded"
                      data-testid="img-wallet-qr"
                    />
                  </div>
                  <div className="text-xs text-retro-gray font-mono break-all">
                    {evmAddress}
                  </div>
                  <div className="flex gap-2 justify-center">
                    <MobileButton
                      variant="outline"
                      size="sm"
                      onClick={() => setShowQRCode(false)}
                      data-testid="button-close-qr"
                    >
                      Close
                    </MobileButton>
                    <MobileButton
                      variant="secondary"
                      size="sm"
                      onClick={copyAddressToClipboard}
                      icon={<Copy className="w-4 h-4" />}
                      data-testid="button-copy-qr-address"
                    >
                      Copy Address
                    </MobileButton>
                  </div>
                </div>
              </MobileCard>
            )}
          </MobileCardSection>
        ) : (
          <MobileCardSection title="Wallet & Payments">
            <MobileCardItem
              icon={<Wallet className="w-5 h-5 text-retro-red" />}
              title="Wallet Required"
              description="Connect your wallet to access payment features"
              action={
                <MobileButton
                  variant="primary"
                  size="sm"
                  data-testid="button-connect-wallet"
                >
                  Connect
                </MobileButton>
              }
            />
          </MobileCardSection>
        )}

        {/* Audio & Haptics */}
        <MobileCardSection title="Audio & Haptics">
          <MobileCardItem
            icon={
              audioEnabled ? (
                <Volume2 className="w-5 h-5 text-retro-green" />
              ) : (
                <VolumeX className="w-5 h-5 text-retro-gray" />
              )
            }
            title="Game Audio"
            description="Sound effects and music"
            onClick={toggleAudio}
            action={
              <MobileButton
                variant={audioEnabled ? "primary" : "outline"}
                size="sm"
                data-testid="toggle-audio"
              >
                {audioEnabled ? 'ON' : 'OFF'}
              </MobileButton>
            }
          />
          <MobileCardItem
            icon={
              hapticEnabled ? (
                <Zap className="w-5 h-5 text-retro-amber" />
              ) : (
                <ZapOff className="w-5 h-5 text-retro-gray" />
              )
            }
            title="Haptic Feedback"
            description="Touch vibration on interactions"
            onClick={toggleHaptic}
            action={
              <MobileButton
                variant={hapticEnabled ? "primary" : "outline"}
                size="sm"
                data-testid="toggle-haptic"
              >
                {hapticEnabled ? 'ON' : 'OFF'}
              </MobileButton>
            }
          />
        </MobileCardSection>



        {/* App Info */}
        <MobileCardSection title="App Information">
          <MobileCard>
            <div className="p-3 space-y-3">
              <div className="flex items-center gap-3">
                <Info className="w-5 h-5 text-retro-blue" />
                <div className="flex-1">
                  <div className="text-sm font-mono text-retro-green font-bold">Mobile Layout Active</div>
                  <div className="text-xs text-retro-gray font-mono mt-1">
                    Optimized for touch devices with gesture navigation and safe area support.
                  </div>
                </div>
              </div>
              <div className="border-t border-retro-gray/30 pt-3 space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-retro-gray">Version:</span>
                  <span className="text-retro-green">v1.2.0</span>
                </div>
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-retro-gray">Build:</span>
                  <span className="text-retro-green">#2024.09.27</span>
                </div>
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-retro-gray">Network:</span>
                  <span className="text-retro-green">Base Mainnet</span>
                </div>
              </div>
            </div>
          </MobileCard>
        </MobileCardSection>
      </div>
    </OverlayContent>
  );
}

// Main Mobile Overlays Manager
interface MobileOverlaysProps {
  // Chat props
  chatMessages: any[];
  proximityChatMessages?: any[];
  nearbyPlayers?: string[];
  onSendMessage: (message: string) => void;
  onSendProximityMessage?: (message: string) => void;
  isRateLimited?: boolean;
  
  // Social Hub props
  players: any[];
  currentPlayer: any;
  onPlayerTip: (player: any) => void;
  
}

export function MobileOverlays({
  chatMessages,
  proximityChatMessages,
  nearbyPlayers,
  onSendMessage,
  onSendProximityMessage,
  isRateLimited,
  players,
  currentPlayer,
  onPlayerTip
}: MobileOverlaysProps) {
  const { isMobile } = useMobileLayout();

  if (!isMobile) {
    return null;
  }

  return (
    <>
      <OverlayManager>
        <ChatOverlay
          messages={chatMessages}
          proximityChatMessages={proximityChatMessages}
          nearbyPlayers={nearbyPlayers}
          onSendMessage={onSendMessage}
          onSendProximityMessage={onSendProximityMessage}
          isRateLimited={isRateLimited}
        />
        
        <SocialHubOverlay
          players={players}
          currentPlayer={currentPlayer}
          onPlayerTip={onPlayerTip}
        />
        
        
        <SettingsOverlay />
      </OverlayManager>
    </>
  );
}