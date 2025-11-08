# Customization Guide

## Table of Contents
1. [Terminal Customization](#terminal-customization)
2. [Animation Timing](#animation-timing)
3. [Visual Styling](#visual-styling)
4. [Stage Configuration](#stage-configuration)
5. [Audio Customization](#audio-customization)

---

## Terminal Customization

### Change Terminal Header

Edit `void-stage-gears-unlocking.tsx` around line 118:

```tsx
const terminalContent = {
  asciiLines: [
    "╔══════════════════════════════════════════════════════════════╗",
    "║                  YOUR APP NAME v1.0.0                       ║",
    "║                   SYSTEM ONLINE                              ║",
    "╚══════════════════════════════════════════════════════════════╝",
    "",
  ],
  initialOutput: [
    "",
    "> WELCOME TO YOUR APPLICATION",
    "> STATUS: READY",
    "",
    "Type 'help' for commands.",
    "",
  ],
};
```

### Add Custom Commands

In `processTerminalCommand` function (line ~142), add new cases:

```tsx
case "login":
  output.push(
    "Authentication required.",
    "Please connect your wallet...",
    "",
  );
  // Trigger auth flow
  setTimeout(() => {
    onNext(); // Or call custom handler
  }, 1500);
  break;

case "demo":
  output.push(
    "Loading demo environment...",
    "Demo mode activated.",
    "",
  );
  break;

case "pricing":
  output.push(
    "PRICING PLANS:",
    "━━━━━━━━━━━━━",
    "Free:     $0/month",
    "Pro:     $10/month",
    "Enterprise: Contact us",
    "",
  );
  break;
```

### Modify Welcome Message

Change what appears when terminal first reveals (line ~128):

```tsx
initialOutput: [
  "",
  "> INITIALIZING SYSTEM...",
  "> LOADING MODULES...",
  "> READY",
  "",
  "Type 'start' to begin, or 'help' for commands.",
  "",
],
```

---

## Animation Timing

### Phase Durations

Edit `updateAnimation` function (line ~932) to change timing:

```tsx
// Default timings
if (elapsed > 1200 && phase === "entrance") {     // Entrance: 1.2s
if (elapsed > 3000 && phase === "meshing") {      // Meshing: 1.8s
if (elapsed > 4500 && phase === "locking") {      // Locking: 1.5s
if (elapsed > 6000 && phase === "unlocking") {    // Unlocking: 1.5s
if (elapsed > 7200 && phase === "separation") {   // Separation: 1.2s
if (elapsed > 9000 && phase === "terminalReveal") { // Reveal: 1.8s

// Example: Make it faster (cut all times in half)
if (elapsed > 600 && phase === "entrance") {      // 0.6s instead of 1.2s
if (elapsed > 1500 && phase === "meshing") {      // 0.9s instead of 1.8s
// ... continue pattern
```

### Gear Rotation Speed

Change gear speeds (line ~987):

```tsx
// Default: Slow, heavy gears
const baseMeshSpeed = 0.008;  // Increase for faster rotation

// Make gears spin 2x faster
const baseMeshSpeed = 0.016;  // 2x speed

// Make gears spin slower
const baseMeshSpeed = 0.004;  // 0.5x speed
```

---

## Visual Styling

### Color Scheme

Replace all occurrences of:
- `#00FF00` (retro green) → Your primary color
- `#00FFFF` (cyan) → Your accent color

Or use CSS variables:

```css
:root {
  --void-primary: #00ff00;
  --void-accent: #00ffff;
  --void-bg: #000000;
}
```

Then update the code:
```tsx
ctx.strokeStyle = "var(--void-primary)";  // Instead of "#00FF00"
```

### Line Thickness

Make gears thicker/thinner (line ~690):

```tsx
ctx.lineWidth = 4;  // Default wireframe thickness

// Thicker (more bold)
ctx.lineWidth = 6;

// Thinner (more delicate)
ctx.lineWidth = 2;
```

### Background

Change from black to another color (line ~1135):

```tsx
ctx.fillStyle = "#000000";  // Default black

// Dark blue void
ctx.fillStyle = "#000818";

// Deep purple
ctx.fillStyle = "#0a0014";
```

### Terminal Styling

Edit terminal component (line ~1364):

```tsx
className="bg-black/95 border-2 border-retro-green"
style={{
  boxShadow: "0 0 100px rgba(0, 255, 0, 0.4)",  // Glow effect
  background: "linear-gradient(135deg, rgba(0, 10, 0, 0.95) 0%, rgba(0, 20, 0, 0.98) 100%)",
}}

// Example: Blue terminal
className="bg-black/95 border-2 border-blue-500"
style={{
  boxShadow: "0 0 100px rgba(0, 100, 255, 0.4)",
  background: "linear-gradient(135deg, rgba(0, 0, 20, 0.95) 0%, rgba(0, 10, 30, 0.98) 100%)",
}}
```

---

## Stage Configuration

### Skip Stages

In `void-splash-screen.tsx`, customize the stage flow:

**Skip Minigame:**
```tsx
const nextStage = useCallback(() => {
  const stages: VoidStage[] = ['gears', 'portal'];  // Removed 'minigame'
  // ... rest of logic
}, [currentStage]);
```

**Skip Everything, Just Terminal:**
```tsx
// Use VoidStageGearsUnlocking directly instead of VoidSplashScreen
<VoidStageGearsUnlocking onNext={handleComplete} />
```

**Custom Stage Order:**
```tsx
const stages: VoidStage[] = ['minigame', 'gears', 'portal'];  // Minigame first!
```

### Auto-Skip Terminal

Make terminal auto-advance after 5 seconds (line ~962):

```tsx
else if (elapsed > 9000 && phaseRef.current === "terminalReveal") {
  phaseRef.current = "terminalInteractive";
  setCurrentPhase("terminalInteractive");
  
  // Auto-skip after 5 seconds
  setTimeout(() => {
    onNext();
  }, 5000);
}
```

---

## Audio Customization

### Add Your Own Sounds

Replace the sound files in `/public/sounds/`:

```tsx
playSound("/sounds/your-gear-sound.mp3", 0.4);  // Line ~949
```

### Disable All Audio

Comment out or remove:

```tsx
// playSound("/sounds/heavy-gears.mp3", 0.4);  // Line ~949
```

### Adjust Volume

Change the second parameter (0.0 to 1.0):

```tsx
playSound("/sounds/heavy-gears.mp3", 0.4);  // 40% volume
playSound("/sounds/heavy-gears.mp3", 0.8);  // 80% volume
playSound("/sounds/heavy-gears.mp3", 0.1);  // 10% volume (very quiet)
```

---

## Number of Gears

### Add More Gears

In `initializeGearAssembly` (line ~473), add to arrays:

```tsx
const majorGears = [
  // ... existing gears
  { x: centerX + 800, y: centerY + 200, radius: 200, direction: "left" as const },
];
```

### Remove Gears

Reduce the arrays or comment out specific gears:

```tsx
const mediumGears = [
  // { x: centerX - 900, y: centerY, radius: 175, direction: "right" as const },  // Commented out
];
```

---

## Quick Presets

### Preset 1: Fast & Minimal
```tsx
// Timing: Cut all times in half
// Gears: baseMeshSpeed = 0.016
// Stages: ['gears'] only
```

### Preset 2: Cinematic & Slow
```tsx
// Timing: Double all times
// Gears: baseMeshSpeed = 0.004
// Terminal: Add more ASCII art
```

### Preset 3: Gaming Theme
```tsx
// Colors: Red (#ff0000) and orange (#ff8800)
// Terminal commands: Add game-specific commands
// Skip minigame, add custom loading messages
```

### Preset 4: Corporate/Professional
```tsx
// Colors: Blue (#0066ff) and white
// Remove Easter eggs from terminal
// Professional language in outputs
// Auto-skip after brief animation
```

---

## Need Help?

Check the main README.md for basic setup, or examine the component files directly for the full implementation details.
