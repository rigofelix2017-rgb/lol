# 🚀 VOID Loading Screen - Quick Start

Get the loading screen working in **5 minutes**!

## 📦 What You're Getting

- **Animated mechanical gears** that unlock with realistic physics
- **Interactive terminal** with typing effects and Easter eggs  
- **Full sequence**: Boot animation → Terminal → Your app

## ⚡ 5-Minute Setup

### Step 1: Copy Files (30 seconds)

```bash
# Copy the entire /components folder to your project
cp -r void-loading-screen-package/components ./src/
```

### Step 2: Install Dependencies (1 minute)

```bash
npm install framer-motion
```

### Step 3: Add Colors (1 minute)

Add to your `index.css` or global CSS:

```css
.text-retro-green { color: #00ff00; }
.text-retro-cyan { color: #00ffff; }
.border-retro-green { border-color: #00ff00; }
```

### Step 4: Use in Your App (2 minutes)

```tsx
import { useState } from 'react';
import { VoidSplashScreen } from './components/void-splash-screen';

function App() {
  const [loading, setLoading] = useState(true);

  if (loading) {
    return (
      <VoidSplashScreen 
        onComplete={() => setLoading(false)} 
      />
    );
  }

  return <div>Your Main App Here!</div>;
}

export default App;
```

### Step 5: Run! (30 seconds)

```bash
npm run dev
```

**That's it!** You should see:
1. Gears sliding in from both sides ✅
2. Gears meshing and locking together ✅
3. Lock mechanism unlocking with sparks ✅
4. Gears separating to reveal terminal ✅
5. Interactive terminal where you can type commands ✅

## 🎮 Try These Commands

Once the terminal appears, type:

- `void` - Complete the loading sequence
- `help` - See all commands
- `matrix` - Matrix reference
- `42` - Hitchhiker's Guide reference
- `exit vim` - Developer joke
- `ls` - List consciousness files

## 🎨 Quick Customizations

### Change Terminal Title

Edit `components/void-stages/void-stage-gears-unlocking.tsx` line 120:

```tsx
const terminalContent = {
  asciiLines: [
    "╔════════════════════════════════╗",
    "║      MY AWESOME APP v1.0       ║", // <-- Change this
    "╚════════════════════════════════╝",
  ],
```

### Skip Minigame & Portal (Gears + Terminal Only)

```tsx
import { VoidStageGearsUnlocking } from './components/void-stages/void-stage-gears-unlocking';

function App() {
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);

  if (loading) {
    return (
      <VoidStageGearsUnlocking
        onNext={() => setLoading(false)}
        progress={progress}
        setProgress={setProgress}
      />
    );
  }

  return <div>Your Main App Here!</div>;
}
```

### Make It Faster

Edit `void-stage-gears-unlocking.tsx` line 934-962, reduce all timing values by 50%:

```tsx
// Change from:
if (elapsed > 1200 && phase === "entrance") {
// To:
if (elapsed > 600 && phase === "entrance") {

// Apply to all timing thresholds
```

## 🔧 Troubleshooting

### Problem: White screen / Component doesn't show

**Solution:** Make sure you added the CSS colors (Step 3)

### Problem: "Module not found: framer-motion"

**Solution:** Run `npm install framer-motion`

### Problem: Terminal text not visible

**Solution:** Check that `.text-retro-green { color: #00ff00; }` is in your CSS

### Problem: TypeScript errors about missing types

**Solution:** Install type definitions:
```bash
npm install --save-dev @types/react @types/react-dom
```

## 📱 Mobile Responsive?

Yes! The component automatically adapts to mobile screens with:
- Smaller gears on narrow screens
- Touch-friendly terminal input
- Responsive font sizes
- Mobile-optimized animations

## 🎵 Want Sound Effects?

1. Download mechanical sound effects (or use your own)
2. Place in `/public/sounds/heavy-gears.mp3`
3. The component will automatically play them!

Or skip audio entirely - it works fine without sound.

## 📚 Next Steps

- **Full Documentation:** See `README.md`
- **Customization Guide:** See `CUSTOMIZATION_GUIDE.md`
- **Code Examples:** See `USAGE_EXAMPLE.tsx`

## 💡 Pro Tips

1. **Test Commands:** Try typing `matrix`, `42`, `sudo void`, `exit vim` in the terminal
2. **Skip Button:** Hold ESC key or click "SKIP" button during minigame stage
3. **Progress Tracking:** Use the `progress` prop to track loading progress
4. **Custom Commands:** Easy to add your own terminal commands (see CUSTOMIZATION_GUIDE.md)

## 🎯 Common Use Cases

**Loading Screen:** Show while app initializes
```tsx
{!appReady && <VoidSplashScreen onComplete={() => setAppReady(true)} />}
```

**Authentication Flow:** Use terminal for login
```tsx
{!authenticated && <VoidStageGearsUnlocking onNext={handleAuth} />}
```

**Game Intro:** Cinematic intro for games
```tsx
{!gameStarted && <VoidSplashScreen onComplete={startGame} />}
```

**Product Launch:** Dramatic reveal for product launches
```tsx
{showLaunchSequence && <VoidSplashScreen onComplete={showProduct} />}
```

---

**Questions?** Check the full docs or dive into the component code - it's well-commented!

Enjoy your cyberpunk loading screen! 🌌
