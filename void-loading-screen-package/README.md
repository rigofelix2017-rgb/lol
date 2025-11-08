# VOID Loading Screen - Standalone Package

A complete animated loading sequence featuring:
- **Mechanical gears unlocking animation** with industrial wireframe effects
- **Interactive terminal typing interface** with Easter eggs
- **"Enter the Void" themed experience** perfect for Web3/gaming/immersive apps

## Features

- ✨ **Gear Animation**: 3D-style wireframe gears with meshing, locking, and unlocking phases
- ⌨️ **Terminal Interface**: Interactive command-line with typing effects and Easter eggs
- 🎮 **Optional Minigame**: Consciousness fragment collection game
- 🌀 **Portal Animation**: Spinning portal with particle effects
- 🔊 **Audio Support**: Mechanical sounds and atmospheric effects (optional)
- 📱 **Fully Responsive**: Works on mobile and desktop

## Installation

### Dependencies

```bash
npm install framer-motion react react-dom
```

### Required Files

1. Copy all files from `/components` folder to your project
2. Import and use `VoidSplashScreen` component

## Quick Start

```tsx
import { VoidSplashScreen } from './components/void-splash-screen';

function App() {
  const [showVoid, setShowVoid] = useState(true);

  return (
    <>
      {showVoid && (
        <VoidSplashScreen 
          onComplete={() => setShowVoid(false)} 
        />
      )}
      {!showVoid && (
        <YourMainApp />
      )}
    </>
  );
}
```

## Component Structure

```
void-splash-screen.tsx          Main orchestrator
├── void-stage-gears-unlocking.tsx   Gears + Terminal (CORE COMPONENT)
├── void-stage4-minigame.tsx         Consciousness minigame (optional)
└── void-stage5-portal.tsx           Portal animation (optional)
```

## Core Component: Gears + Terminal

The main attraction is `VoidStageGearsUnlocking` which includes:

### Animation Phases

1. **Entrance** (0-1.2s): Gears slide in from left/right
2. **Meshing** (1.2-3s): Gears mesh together and start rotating
3. **Locking** (3-4.5s): Central lock mechanism engages
4. **Unlocking** (4.5-6s): Lock disengages with sparks
5. **Separation** (6-7.2s): Gears separate to reveal terminal
6. **Terminal Reveal** (7.2-9s): Terminal fades in
7. **Terminal Interactive** (9s+): User can type commands

### Terminal Commands

User can type these commands:

**Basic:**
- `void` - Progress to next stage
- `help` - Show available commands
- `status` - Display system status
- `clear` - Clear terminal
- `exit` - Continue to next phase

**Unix Easter Eggs:**
- `ls` - List consciousness files
- `whoami` - Identity reflection
- `pwd` - Show void path
- `cat reality.txt` - Read reality file
- `ping reality` - Ping reality (spoiler: it fails)

**Pop Culture:**
- `42` - Hitchhiker's Guide reference
- `xyzzy` - Adventure game reference
- `matrix` - Matrix red/blue pill
- `konami` - Konami code

**Developer Jokes:**
- `sudo` / `sudo void` - Root access joke
- `rm -rf /` - Delete reality warning
- `exit vim` / `:q` - Vim escape joke

## Customization

### Modify Terminal Content

Edit `terminalContent` object in `void-stage-gears-unlocking.tsx`:

```tsx
const terminalContent = {
  asciiLines: [
    "╔════════════════════════════════╗",
    "║      YOUR TERMINAL TITLE       ║",
    "╚════════════════════════════════╝",
  ],
  initialOutput: [
    "> SYSTEM STATUS: ONLINE",
    "Welcome to your app.",
    "Type 'start' to begin.",
  ],
};
```

### Add Custom Commands

Add to `processTerminalCommand` function:

```tsx
case "yourcommand":
  output.push(
    "Your custom output",
    "Line 2",
    "",
  );
  break;
```

### Change Colors

Edit the Tailwind classes:
- `text-retro-green` → your green color
- `text-retro-cyan` → your cyan color  
- `border-retro-green` → your border color

### Disable Minigame/Portal

In `void-splash-screen.tsx`, change stage sequence:

```tsx
// Skip minigame and portal, go straight to terminal
const nextStage = useCallback(() => {
  setCurrentStage('complete');
  onComplete();
}, [onComplete]);
```

## Styling

The package uses these CSS classes (define in your CSS):

```css
.text-retro-green { color: #00ff00; }
.text-retro-cyan { color: #00ffff; }
.border-retro-green { border-color: #00ff00; }
.bg-black { background-color: #000; }
```

## Audio (Optional)

Add sound files to `/public/sounds/`:
- `heavy-gears.mp3` - Gear meshing sound
- Mechanical clicking, unlocking sounds

Or remove audio calls from the code:

```tsx
// Remove or comment out
playSound("/sounds/heavy-gears.mp3", 0.4);
```

## Performance

The gear animation uses HTML5 Canvas for optimal performance:
- 60 FPS on desktop
- 30+ FPS on mobile
- Automatic cleanup on unmount

## Browser Support

- Chrome/Edge: ✅ Full support
- Firefox: ✅ Full support
- Safari: ✅ Full support
- Mobile: ✅ Responsive design

## License

MIT - Use freely in any project!

## Credits

Created for the VOID metaverse project. Extracted as standalone package for reuse.
