import { useState, useRef, useEffect } from 'react';
import { Play, Pause, Volume2, GripVertical } from 'lucide-react';
import { useGlobalAudioPlayer } from '@/components/global-audio-player';

interface Position {
  x: number;
  y: number;
}

export function AudioWidget() {
  const { currentSong, playerState } = useGlobalAudioPlayer();
  const [position, setPosition] = useState<Position>({ x: 20, y: 20 });
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState<Position>({ x: 0, y: 0 });
  const widgetRef = useRef<HTMLDivElement>(null);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!widgetRef.current) return;
    
    const rect = widgetRef.current.getBoundingClientRect();
    setDragOffset({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    });
    setIsDragging(true);
    e.preventDefault();
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (!isDragging) return;

    const newX = e.clientX - dragOffset.x;
    const newY = e.clientY - dragOffset.y;

    // Keep widget within viewport bounds
    const maxX = window.innerWidth - 280; // widget max width
    const maxY = window.innerHeight - 80; // approximate widget height

    setPosition({
      x: Math.max(0, Math.min(newX, maxX)),
      y: Math.max(0, Math.min(newY, maxY))
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Add/remove global mouse event listeners for dragging
  useEffect(() => {
    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, dragOffset]);

  // Don't render if no current song - but call all hooks first
  if (!currentSong) {
    return null;
  }

  const truncateText = (text: string, maxLength: number) => {
    return text.length > maxLength ? text.slice(0, maxLength) + '...' : text;
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div
      ref={widgetRef}
      className="fixed bg-retro-black/90 border-2 border-retro-green text-retro-green font-mono text-xs backdrop-blur-sm rounded-sm"
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
        maxWidth: '280px',
        zIndex: 50,
        cursor: isDragging ? 'grabbing' : 'default'
      }}
      data-testid="audio-widget"
    >
      {/* Header with drag handle and collapse button */}
      <div 
        className="flex items-center justify-between p-2 border-b border-retro-green/30 cursor-grab active:cursor-grabbing"
        onMouseDown={handleMouseDown}
        data-testid="audio-widget-header"
      >
        <div className="flex items-center gap-1">
          <GripVertical className="w-3 h-3 text-retro-green/60" />
          <span className="text-xs font-bold">JUKEBOX</span>
        </div>
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="text-retro-green/60 hover:text-retro-green transition-colors"
          data-testid="button-collapse-widget"
        >
          {isCollapsed ? '+' : '−'}
        </button>
      </div>

      {/* Content - hidden when collapsed */}
      {!isCollapsed && (
        <div className="p-3 space-y-2">
          {/* Song info */}
          <div className="space-y-1">
            <div 
              className="font-bold text-retro-green"
              title={currentSong.title}
              data-testid="text-song-title"
            >
              {truncateText(currentSong.title, 30)}
            </div>
            <div 
              className="text-retro-green/70 text-xs"
              title={currentSong.artist}
              data-testid="text-song-artist"
            >
              {truncateText(currentSong.artist, 35)}
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {/* Play/Pause - Note: This is display only since YouTube player is controlled globally */}
              <div 
                className="flex items-center justify-center w-6 h-6 border border-retro-green/30 rounded bg-retro-darkgreen"
                data-testid="display-player-state"
              >
                {playerState === 'playing' ? (
                  <Pause className="w-3 h-3 text-retro-green" />
                ) : (
                  <Play className="w-3 h-3 text-retro-green" />
                )}
              </div>

              {/* Duration display */}
              <span className="text-xs text-retro-green/60" data-testid="text-song-duration">
                {formatDuration(currentSong.duration)}
              </span>
            </div>

            {/* Volume control - Display only for now */}
            <div className="flex items-center gap-1">
              <Volume2 className="w-3 h-3 text-retro-green/60" />
              <div className="w-12 h-1 bg-retro-gray border border-retro-green/30">
                <div 
                  className="h-full bg-retro-green" 
                  style={{ width: '70%' }}
                  data-testid="display-volume-level"
                />
              </div>
            </div>
          </div>

          {/* Status indicator */}
          <div className="flex items-center justify-between text-xs">
            <span className="text-retro-green/50">Status:</span>
            <span 
              className={`font-bold ${
                playerState === 'playing' ? 'text-retro-green' : 'text-retro-amber'
              }`}
              data-testid="text-player-status"
            >
              {playerState.toUpperCase()}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}