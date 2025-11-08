# File Structure

```
void-loading-screen-package/
│
├── README.md                          # Main documentation
├── QUICKSTART.md                      # 5-minute setup guide
├── CUSTOMIZATION_GUIDE.md             # Detailed customization options
├── USAGE_EXAMPLE.tsx                  # Code examples
├── FILE_STRUCTURE.md                  # This file
├── package.json                       # Package manifest
│
└── components/                        # Source components
    │
    ├── void-splash-screen.tsx         # Main orchestrator component
    │                                  # Controls stage flow and skip button
    │
    └── void-stages/                   # Individual stage components
        │
        ├── void-stage-gears-unlocking.tsx   # ⭐ CORE COMPONENT
        │                              # Gear animation + terminal interface
        │                              # ~1500 lines, fully self-contained
        │                              # This is the main attraction!
        │
        ├── void-stage1-awakening.tsx  # Optional: Initial awakening stage
        │                              # Simple "reach into the void" click screen
        │                              # ~120 lines
        │
        ├── void-stage4-minigame.tsx   # Optional: Consciousness fragment game
        │                              # Interactive particle collection
        │                              # ~700 lines
        │
        └── void-stage5-portal.tsx     # Optional: Portal with wallet connection
                                       # Spinning portal animation
                                       # ~200 lines
```

## Component Descriptions

### void-splash-screen.tsx (Main Orchestrator)
- **Purpose:** Controls the sequence of stages
- **Size:** ~166 lines
- **Key Features:**
  - Stage progression logic
  - Skip button with glowing effects
  - Progress tracking
  - ESC key handling
- **Dependencies:** All void-stage components
- **Customizable:** Stage order, skip behavior

### void-stage-gears-unlocking.tsx (⭐ CORE)
- **Purpose:** The main gear + terminal animation
- **Size:** ~1476 lines (comprehensive!)
- **Key Features:**
  - Canvas-based gear rendering
  - 7 animation phases (entrance → terminal)
  - Interactive terminal with Easter eggs
  - Metallic particle effects
  - Mechanical sound effects (optional)
  - Fully self-contained logic
- **Tech:**
  - HTML5 Canvas for rendering
  - Framer Motion for transitions
  - React hooks for state management
- **Customization Points:**
  - Terminal commands (add your own!)
  - Animation timing
  - Gear count and sizes
  - Colors and styling

### void-stage1-awakening.tsx (Optional)
- **Purpose:** Atmospheric opening screen
- **Size:** ~120 lines
- **Key Features:**
  - Ripple effects on click
  - "Reach into the void" interaction
  - Fade-in text
  - Sound effects (optional)
- **Use Case:** Cinematic intro before main sequence

### void-stage4-minigame.tsx (Optional)
- **Purpose:** Interactive consciousness fragment game
- **Size:** ~727 lines
- **Key Features:**
  - Canvas-based particle system
  - Click-to-collect gameplay
  - Progressive narrative text
  - Completion effects (lightning, screen shake)
  - Sound effects (optional)
- **Use Case:** Engaging loading screen activity

### void-stage5-portal.tsx (Optional)
- **Purpose:** Portal animation with auth integration
- **Size:** ~200 lines
- **Key Features:**
  - Spinning portal rings
  - Particle streams
  - Wallet connection modal
  - Implosion effect
- **Use Case:** Web3 apps, authentication screens
- **Note:** Requires WalletConnectionModal component (not included)

## Minimal Setup (Just Gears + Terminal)

If you only want the core animation without extra stages:

```tsx
import { VoidStageGearsUnlocking } from './components/void-stages/void-stage-gears-unlocking';

// Just this one component!
<VoidStageGearsUnlocking 
  onNext={handleComplete}
  progress={progress}
  setProgress={setProgress}
/>
```

**Files needed:**
- `void-stage-gears-unlocking.tsx` only
- Framer Motion dependency
- CSS colors

## Full Sequence Setup

For the complete experience with all stages:

```tsx
import { VoidSplashScreen } from './components/void-splash-screen';

<VoidSplashScreen onComplete={handleComplete} />
```

**Files needed:**
- All components in the package
- Framer Motion dependency
- CSS colors

## Dependencies

### Required
- `react` ^18.0.0
- `react-dom` ^18.0.0
- `framer-motion` ^10.0.0 or ^11.0.0

### Optional
- Sound files for audio effects
- Custom fonts for terminal styling

## Size Breakdown

| Component | Lines | Complexity | Required |
|-----------|-------|------------|----------|
| void-splash-screen.tsx | 166 | Low | For full sequence |
| void-stage-gears-unlocking.tsx | 1476 | High | ✅ Yes (core) |
| void-stage1-awakening.tsx | 120 | Low | No (optional) |
| void-stage4-minigame.tsx | 727 | Medium | No (optional) |
| void-stage5-portal.tsx | 200 | Low | No (optional) |
| **Total** | **~2689** | **Varies** | **1476 minimum** |

## Performance Notes

- **Canvas Rendering:** Optimized for 60 FPS on desktop, 30+ on mobile
- **Memory:** ~5-10MB during animation, cleaned up on unmount
- **Bundle Size:** ~30KB gzipped (core component only)
- **Browser Support:** Chrome, Firefox, Safari, Edge (all modern browsers)

## Integration Paths

### Path 1: Minimal (Fastest)
1. Copy `void-stage-gears-unlocking.tsx`
2. Install framer-motion
3. Add CSS colors
4. Use component
**Time:** 5 minutes | **Size:** 1476 lines

### Path 2: Full Sequence
1. Copy entire `components/` folder
2. Install framer-motion
3. Add CSS colors
4. Use VoidSplashScreen
**Time:** 5 minutes | **Size:** 2689 lines

### Path 3: Custom Selection
1. Copy `void-splash-screen.tsx`
2. Pick which stage components you want
3. Modify stage array in void-splash-screen.tsx
4. Install dependencies
**Time:** 10 minutes | **Size:** Varies

## What's NOT Included

These are referenced but not in this package (you need to provide):

- `WalletConnectionModal` - Used in void-stage5-portal.tsx
- `useUISounds` hook - Optional audio hook
- Sound files - Optional MP3s for effects
- Custom fonts - Optional retro/terminal fonts

All of these are optional. The core animation works without them!

## Support & Issues

For questions or issues:
1. Check QUICKSTART.md for common problems
2. See CUSTOMIZATION_GUIDE.md for modifications
3. Review USAGE_EXAMPLE.tsx for integration patterns
4. Inspect the component code - it's well-commented!

## License

MIT - Use freely in personal or commercial projects!
