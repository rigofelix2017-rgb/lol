import { memo } from 'react';
import { Button } from '@/components/ui/button';

interface ErrorOverlayProps {
  error: string | null;
  onClose: () => void;
}

export const ErrorOverlay = memo(function ErrorOverlay({ error, onClose }: ErrorOverlayProps) {
  if (!error) return null;

  return (
    <div className="absolute inset-0 bg-black bg-opacity-90 flex items-center justify-center z-40">
      <div className="bg-retro-black border-2 border-red-500 p-6 max-w-md text-center">
        <h3 className="text-lg font-bold mb-4 text-red-500 font-mono">
          CONNECTION ERROR
        </h3>
        <p className="text-sm mb-4 text-retro-green font-mono" data-testid="text-error-message">
          {error}
        </p>
        <Button
          onClick={onClose}
          className="retro-button px-4 py-2 bg-retro-black border-2 border-retro-green text-retro-green hover:bg-retro-green hover:text-retro-black font-mono font-bold"
          data-testid="button-error-close"
        >
          CLOSE
        </Button>
      </div>
    </div>
  );
});