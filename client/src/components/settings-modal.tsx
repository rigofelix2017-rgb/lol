import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Settings, Volume2, Mouse, Maximize2, Zap } from "lucide-react";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: GameSettings;
  onSettingsChange: (settings: GameSettings) => void;
}

export interface GameSettings {
  mouseSensitivity: number;
  fov: number;
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  showFPS: boolean;
  qualityLevel: 'low' | 'medium' | 'high';
}

export function SettingsModal({ isOpen, onClose, settings, onSettingsChange }: SettingsModalProps) {
  const updateSetting = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    onSettingsChange({ ...settings, [key]: value });
  };

  // Don't render anything if modal is closed to prevent React hooks errors
  if (!isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl bg-retro-bg border-2 border-retro-green text-retro-green font-mono max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold flex items-center gap-2 text-retro-cyan">
            <Settings className="w-6 h-6" />
            GAME SETTINGS
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 mt-4">
          {/* Mouse Settings */}
          <div className="space-y-4 p-4 border border-retro-green/30 rounded">
            <h3 className="text-lg font-bold flex items-center gap-2 text-retro-cyan">
              <Mouse className="w-5 h-5" />
              MOUSE CONTROLS
            </h3>
            
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="mouse-sensitivity" className="text-retro-green">
                  Mouse Sensitivity
                </Label>
                <span className="text-retro-cyan font-bold min-w-[60px] text-right">
                  {settings.mouseSensitivity.toFixed(2)}
                </span>
              </div>
              <Slider
                id="mouse-sensitivity"
                data-testid="slider-mouse-sensitivity"
                min={0.1}
                max={5.0}
                step={0.1}
                value={[settings.mouseSensitivity]}
                onValueChange={([value]) => updateSetting('mouseSensitivity', value)}
                className="cursor-pointer"
              />
              <p className="text-xs text-retro-green/70">
                Controls how fast the camera rotates when you move the mouse
              </p>
            </div>
          </div>

          {/* Video Settings */}
          <div className="space-y-4 p-4 border border-retro-green/30 rounded">
            <h3 className="text-lg font-bold flex items-center gap-2 text-retro-cyan">
              <Maximize2 className="w-5 h-5" />
              VIDEO SETTINGS
            </h3>
            
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="fov" className="text-retro-green">
                  Field of View (FOV)
                </Label>
                <span className="text-retro-cyan font-bold min-w-[60px] text-right">
                  {settings.fov}°
                </span>
              </div>
              <Slider
                id="fov"
                data-testid="slider-fov"
                min={60}
                max={120}
                step={5}
                value={[settings.fov]}
                onValueChange={([value]) => updateSetting('fov', value)}
                className="cursor-pointer"
              />
              <p className="text-xs text-retro-green/70">
                Wider FOV lets you see more of the world (Minecraft default: 70°)
              </p>
            </div>

            <div className="space-y-2">
              <Label className="text-retro-green">Graphics Quality</Label>
              <div className="flex gap-2">
                {(['low', 'medium', 'high'] as const).map((quality) => (
                  <Button
                    key={quality}
                    data-testid={`button-quality-${quality}`}
                    variant={settings.qualityLevel === quality ? 'default' : 'outline'}
                    onClick={() => updateSetting('qualityLevel', quality)}
                    className={`flex-1 font-mono ${
                      settings.qualityLevel === quality
                        ? 'bg-retro-green text-retro-bg'
                        : 'bg-retro-bg border-retro-green text-retro-green hover:bg-retro-green/20'
                    }`}
                  >
                    {quality.toUpperCase()}
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="show-fps" className="text-retro-green">
                Show FPS Counter
              </Label>
              <Switch
                id="show-fps"
                data-testid="switch-show-fps"
                checked={settings.showFPS}
                onCheckedChange={(checked) => updateSetting('showFPS', checked)}
              />
            </div>
          </div>

          {/* Audio Settings */}
          <div className="space-y-4 p-4 border border-retro-green/30 rounded">
            <h3 className="text-lg font-bold flex items-center gap-2 text-retro-cyan">
              <Volume2 className="w-5 h-5" />
              AUDIO SETTINGS
            </h3>
            
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="master-volume" className="text-retro-green">
                  Master Volume
                </Label>
                <span className="text-retro-cyan font-bold min-w-[60px] text-right">
                  {Math.round(settings.masterVolume * 100)}%
                </span>
              </div>
              <Slider
                id="master-volume"
                data-testid="slider-master-volume"
                min={0}
                max={1}
                step={0.01}
                value={[settings.masterVolume]}
                onValueChange={([value]) => updateSetting('masterVolume', value)}
                className="cursor-pointer"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="sfx-volume" className="text-retro-green">
                  Sound Effects Volume
                </Label>
                <span className="text-retro-cyan font-bold min-w-[60px] text-right">
                  {Math.round(settings.sfxVolume * 100)}%
                </span>
              </div>
              <Slider
                id="sfx-volume"
                data-testid="slider-sfx-volume"
                min={0}
                max={1}
                step={0.01}
                value={[settings.sfxVolume]}
                onValueChange={([value]) => updateSetting('sfxVolume', value)}
                className="cursor-pointer"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="music-volume" className="text-retro-green">
                  Music Volume
                </Label>
                <span className="text-retro-cyan font-bold min-w-[60px] text-right">
                  {Math.round(settings.musicVolume * 100)}%
                </span>
              </div>
              <Slider
                id="music-volume"
                data-testid="slider-music-volume"
                min={0}
                max={1}
                step={0.01}
                value={[settings.musicVolume]}
                onValueChange={([value]) => updateSetting('musicVolume', value)}
                className="cursor-pointer"
              />
            </div>
          </div>

          {/* Controls Info */}
          <div className="space-y-4 p-4 border border-retro-green/30 rounded">
            <h3 className="text-lg font-bold flex items-center gap-2 text-retro-cyan">
              <Zap className="w-5 h-5" />
              CONTROLS
            </h3>
            <div className="text-sm space-y-1 text-retro-green">
              <p><span className="text-retro-cyan font-bold">WASD:</span> Move forward/left/back/right</p>
              <p><span className="text-retro-cyan font-bold">MOUSE:</span> Look around (auto-locks in first-person)</p>
              <p><span className="text-retro-cyan font-bold">V or C:</span> Toggle camera modes</p>
              <p><span className="text-retro-cyan font-bold">SPACE:</span> Ring blast</p>
              <p><span className="text-retro-cyan font-bold">E:</span> Interact with buildings</p>
              <p><span className="text-retro-cyan font-bold">ESC:</span> Open settings / Exit pointer lock</p>
              <p><span className="text-retro-cyan font-bold">RIGHT CLICK:</span> Tip player</p>
            </div>
          </div>

          <Button
            data-testid="button-close-settings"
            onClick={onClose}
            className="w-full bg-retro-green text-retro-bg hover:bg-retro-cyan font-mono font-bold"
          >
            CLOSE SETTINGS
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
