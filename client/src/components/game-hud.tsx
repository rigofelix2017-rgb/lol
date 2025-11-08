import { memo } from 'react';
import { Button } from '@/components/ui/button';
import { GamePlayer } from '@/lib/game';
// Utility function moved inline since web3 utils removed
const truncateAddress = (address: string) => {
  if (!address) return '';
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
};
import { usePlayerXP } from '@/hooks/use-player-xp';
import { useUISounds } from '@/hooks/use-ui-sounds';
import { useIsMobile } from '@/hooks/use-mobile';
import { useTippingContract } from '@/lib/tipping-contract';

interface GameHUDProps {
  players: GamePlayer[];
  currentPlayer: GamePlayer | null;
  onOpenTipsManagement: () => void;
  onDisconnect: () => void;
}

export const GameHUD = memo(function GameHUD({ 
  players, 
  currentPlayer, 
  onOpenTipsManagement, 
  onDisconnect 
}: GameHUDProps) {
  const { data: xpData, isLoading: isXPLoading } = usePlayerXP(currentPlayer?.walletAddress || null);
  const { playButtonClick, playDestructiveClick } = useUISounds();
  const isMobile = useIsMobile();
  const { isInitialized: isTippingContractInitialized } = useTippingContract();
  
  return (
    <div className="absolute top-0 left-0 right-0 z-30 vintage-hud-frame" style={{
      background: 'linear-gradient(180deg, rgba(0,20,40,0.95) 0%, rgba(0,10,30,0.9) 100%)',
      borderBottom: '3px solid',
      borderImage: 'linear-gradient(90deg, #00ffff 0%, #00ff41 50%, #00ffff 100%) 1',
      boxShadow: '0 4px 20px rgba(0,255,255,0.3), inset 0 2px 4px rgba(255,255,255,0.1)'
    }}>
      <div className={`${isMobile ? 'p-1' : 'p-3'}`}>
        <div className={`flex justify-between items-center ${isMobile ? 'gap-1' : 'gap-4'}`}>
          {/* Left Panel - World Info */}
          <div className={`vintage-panel-inset ${isMobile ? 'px-2 py-1' : 'px-4 py-2'} flex-1 ${isMobile ? 'max-w-none' : 'max-w-sm'}`} style={{
            border: '2px solid rgba(0,255,255,0.3)',
            boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.6), 0 0 20px rgba(0,255,255,0.1)'
          }}>
            <div className={`flex items-center ${isMobile ? 'gap-2' : 'gap-6'} text-xs`}>
              <div className="flex items-center gap-1">
                <span 
                  className="vintage-glow-text" 
                  style={{ 
                    color: '#00ffff', 
                    fontSize: isMobile ? '12px' : '10px',
                    display: isMobile ? 'flex' : 'inline',
                    alignItems: isMobile ? 'center' : 'unset',
                    justifyContent: isMobile ? 'center' : 'unset',
                    minWidth: isMobile ? '16px' : 'auto',
                    textAlign: isMobile ? 'center' : 'left'
                  }}
                >
                  {isMobile ? '🌍' : 'WORLD'}
                </span>
                <span className="vintage-text-3d" style={{ 
                  color: '#00ff41',
                  fontWeight: 'bold',
                  letterSpacing: '1px',
                  fontSize: isMobile ? '10px' : '12px'
                }}>
                  {isMobile ? 'PLAINS_01' : 'GRASSY_PLAINS_01'}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <span className="vintage-glow-text" style={{ 
                  color: '#00ffff', 
                  fontSize: isMobile ? '9px' : '10px' 
                }}>
                  {isMobile ? '👥' : 'PLAYERS'}
                </span>
                <div className="flex items-center">
                  <span className="vintage-text-3d" style={{ 
                    color: '#00ff41',
                    fontWeight: 'bold',
                    fontSize: isMobile ? '12px' : '14px'
                  }} data-testid="text-player-count">
                    {players.length}
                  </span>
                  {!isMobile && <span style={{ color: '#00ffff', opacity: 0.7 }}>/50</span>}
                </div>
              </div>
            </div>
          </div>
          
          {/* Right Panel - User Info & Actions */}
          <div className={`flex items-center ${isMobile ? 'gap-1' : 'gap-3'}`}>
            {/* Wallet Display */}
            <div className={`vintage-panel-inset ${isMobile ? 'px-2 py-1' : 'px-4 py-2'}`} style={{
              border: '2px solid rgba(0,255,255,0.3)',
              boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.6), 0 0 20px rgba(0,255,255,0.1)'
            }}>
              <div className={`flex items-center ${isMobile ? 'gap-2' : 'gap-6'} text-xs`}>
                <div className="flex items-center gap-1">
                  <span className="vintage-glow-text" style={{ 
                    color: '#ffaa00', 
                    fontSize: isMobile ? '9px' : '10px' 
                  }}>
                    {isMobile ? '💳' : 'WALLET'}
                  </span>
                  <span className="font-mono font-bold" style={{ 
                    color: '#00ff41',
                    textShadow: '0 0 5px rgba(0,255,65,0.5)',
                    fontSize: isMobile ? '10px' : '12px'
                  }} data-testid="text-wallet-address">
                    {currentPlayer ? (isMobile ? `${currentPlayer.walletAddress.slice(0, 4)}..${currentPlayer.walletAddress.slice(-2)}` : truncateAddress(currentPlayer.walletAddress)) : 'N/A'}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="vintage-glow-text" style={{ 
                    color: '#ffaa00', 
                    fontSize: isMobile ? '9px' : '10px' 
                  }}>
                    {isMobile ? '⭐' : 'XP'}
                  </span>
                  <span className="font-mono font-bold" style={{ 
                    color: '#00ff41',
                    fontSize: isMobile ? '12px' : '14px',
                    textShadow: '0 0 10px rgba(0,255,65,0.8)'
                  }} data-testid="text-player-xp">
                    {isXPLoading ? '...' : xpData?.xp || 0}
                  </span>
                </div>
              </div>
            </div>
            
            {/* Action Buttons */}
            {isTippingContractInitialized && (
              <Button
                onClick={() => {
                  playButtonClick();
                  onOpenTipsManagement();
                }}
                className={`vintage-button ${isMobile ? 'px-2 py-1 text-xs' : 'px-3 py-2 text-xs'}`}
                data-testid="button-my-tips"
              >
                {isMobile ? '💰' : '💰 MY TIPS'}
              </Button>
            )}
            <Button
              onClick={() => {
                playDestructiveClick();
                onDisconnect();
              }}
              className={`vintage-button ${isMobile ? 'px-2 py-1 text-xs' : 'px-3 py-2 text-xs'}`}
              style={{
                borderColor: 'rgba(255,0,64,0.5)',
                color: '#ff6666',
                textShadow: '0 0 8px rgba(255,0,64,0.8)'
              }}
              data-testid="button-disconnect"
            >
              {isMobile ? '🚪' : 'DISCONNECT'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
});