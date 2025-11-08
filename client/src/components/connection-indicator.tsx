import { memo } from 'react';

interface ConnectionIndicatorProps {
  connectionStatus: 'connected' | 'connecting' | 'disconnected';
  ping: number;
}

export const ConnectionIndicator = memo(function ConnectionIndicator({ connectionStatus, ping }: ConnectionIndicatorProps) {
  const getStatusColor = () => {
    switch(connectionStatus) {
      case 'connected': return '#00ff41';
      case 'connecting': return '#ffaa00';
      default: return '#ff0040';
    }
  };

  const statusColor = getStatusColor();

  return (
    <div className="absolute top-20 right-4">
      {/* Vintage Radar Container */}
      <div className="vintage-radar w-24 h-24 relative" style={{
        background: 'radial-gradient(circle, rgba(0,40,40,0.9) 0%, rgba(0,0,0,0.95) 100%)',
        border: '3px solid rgba(0,255,255,0.4)',
        boxShadow: `
          inset 0 4px 10px rgba(0,0,0,0.8),
          0 0 30px rgba(0,255,255,0.2),
          0 2px 10px rgba(0,0,0,0.5)
        `
      }}>
        {/* Radar Grid Lines */}
        <div className="absolute inset-0">
          <div className="absolute top-1/2 left-0 right-0 h-[1px] bg-cyan-900/30" />
          <div className="absolute top-0 bottom-0 left-1/2 w-[1px] bg-cyan-900/30" />
          <div className="absolute inset-4 border border-cyan-900/20 rounded-full" />
          <div className="absolute inset-8 border border-cyan-900/10 rounded-full" />
        </div>

        {/* Status Ping */}
        <div 
          className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2"
          style={{
            width: '8px',
            height: '8px',
            background: statusColor,
            borderRadius: '50%',
            boxShadow: `0 0 20px ${statusColor}, 0 0 40px ${statusColor}`,
            animation: connectionStatus === 'connected' ? 'pulse-glow 2s ease-in-out infinite' : 
                      connectionStatus === 'connecting' ? 'pulse-glow 0.5s ease-in-out infinite' : 'none'
          }}
          data-testid="indicator-connection"
        />

        {/* Rotating Sweep Line */}
        {connectionStatus === 'connected' && (
          <div className="absolute inset-0 pointer-events-none">
            <div style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              width: '50%',
              height: '2px',
              background: `linear-gradient(90deg, transparent 0%, ${statusColor}40 50%, ${statusColor}80 100%)`,
              transformOrigin: '0 50%',
              animation: 'radar-sweep 3s linear infinite',
              filter: 'blur(1px)'
            }} />
          </div>
        )}
      </div>

      {/* Status Text Panel */}
      <div className="vintage-panel-inset mt-2 px-2 py-1" style={{
        border: '2px solid rgba(0,255,255,0.3)',
        boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.6), 0 1px 2px rgba(0,255,255,0.1)',
        minWidth: '96px'
      }}>
        <div className="text-center">
          <div className="text-[10px] font-mono font-bold tracking-wider" style={{
            color: statusColor,
            textShadow: `0 0 8px ${statusColor}`,
            letterSpacing: '1px'
          }}>
            {connectionStatus.toUpperCase()}
          </div>
          <div className="text-[10px] font-mono mt-1" style={{
            color: '#00ffff',
            textShadow: '0 0 5px rgba(0,255,255,0.5)'
          }}>
            PING: <span data-testid="text-ping" style={{ color: '#00ff41' }}>{ping}</span>MS
          </div>
        </div>
      </div>
    </div>
  );
});