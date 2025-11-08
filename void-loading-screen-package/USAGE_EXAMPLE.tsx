import { useState } from 'react';
import { VoidSplashScreen } from './components/void-splash-screen';

/**
 * EXAMPLE 1: Basic Usage - Full Sequence
 * Shows all stages: gears → minigame → portal
 */
export function Example1_FullSequence() {
  const [showLoading, setShowLoading] = useState(true);

  return (
    <div className="w-full h-screen">
      {showLoading ? (
        <VoidSplashScreen 
          onComplete={() => {
            console.log('Loading complete!');
            setShowLoading(false);
          }} 
        />
      ) : (
        <div className="flex items-center justify-center h-full">
          <h1 className="text-4xl">Welcome to Your App!</h1>
        </div>
      )}
    </div>
  );
}

/**
 * EXAMPLE 2: Gears + Terminal Only
 * Skip minigame and portal, just show the core gear/terminal animation
 */
import { VoidStageGearsUnlocking } from './components/void-stages/void-stage-gears-unlocking';

export function Example2_GearsOnly() {
  const [showGears, setShowGears] = useState(true);
  const [progress, setProgress] = useState(0);

  return (
    <div className="w-full h-screen">
      {showGears ? (
        <VoidStageGearsUnlocking
          onNext={() => {
            console.log('Gears animation complete!');
            setShowGears(false);
          }}
          progress={progress}
          setProgress={setProgress}
        />
      ) : (
        <div className="flex items-center justify-center h-full">
          <h1 className="text-4xl">Main Application</h1>
        </div>
      )}
    </div>
  );
}

/**
 * EXAMPLE 3: With Auth Integration
 * Use terminal as interactive authentication screen
 */
export function Example3_AuthFlow() {
  const [authStage, setAuthStage] = useState<'loading' | 'auth' | 'complete'>('loading');

  const handleTerminalComplete = () => {
    console.log('User authenticated via terminal!');
    setAuthStage('complete');
  };

  return (
    <div className="w-full h-screen">
      {authStage === 'loading' && (
        <VoidStageGearsUnlocking
          onNext={handleTerminalComplete}
          progress={0}
          setProgress={() => {}}
        />
      )}
      
      {authStage === 'complete' && (
        <div className="flex items-center justify-center h-full">
          <h1 className="text-4xl">Authenticated!</h1>
        </div>
      )}
    </div>
  );
}

/**
 * EXAMPLE 4: Custom Terminal Commands
 * Modify the terminal to have your own commands
 */
// In void-stage-gears-unlocking.tsx, find processTerminalCommand function:
// 
// case "start":  // Add this
//   output.push(
//     "Starting your application...",
//     "Initializing systems...",
//     "",
//   );
//   setTimeout(() => {
//     onNext();
//   }, 2000);
//   break;

/**
 * EXAMPLE 5: Skip Button
 * The loading screen already has a skip button that appears during the minigame stage.
 * It's automatically shown and styled with glowing green effects.
 */

/**
 * EXAMPLE 6: Loading Screen with Progress Tracking
 */
export function Example6_ProgressTracking() {
  const [showLoading, setShowLoading] = useState(true);
  const [loadProgress, setLoadProgress] = useState(0);

  return (
    <div className="w-full h-screen relative">
      {showLoading && (
        <>
          <VoidSplashScreen 
            onComplete={() => setShowLoading(false)} 
          />
          <div className="absolute bottom-4 left-0 right-0 text-center">
            <div className="text-green-500 font-mono">
              Loading: {Math.round(loadProgress)}%
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/**
 * TAILWIND CSS REQUIREMENTS
 * 
 * Add these color classes to your tailwind.config.js:
 */
/*
module.exports = {
  theme: {
    extend: {
      colors: {
        'retro-green': '#00ff00',
        'retro-cyan': '#00ffff',
      },
    },
  },
}
*/

/**
 * OR define in your CSS:
 */
/*
.text-retro-green { color: #00ff00; }
.text-retro-cyan { color: #00ffff; }
.border-retro-green { border-color: #00ff00; }
.bg-retro-green { background-color: #00ff00; }
*/

/**
 * OPTIONAL: Add Audio Sounds
 * 
 * Place these files in /public/sounds/:
 * - heavy-gears.mp3 (plays when gears mesh)
 * - mechanical-click.mp3
 * - unlock-mechanism.mp3
 * 
 * Or remove audio calls from the code to disable sound
 */

/**
 * INTEGRATION CHECKLIST:
 * 
 * 1. ✅ Copy /components folder to your project
 * 2. ✅ Install framer-motion: npm install framer-motion
 * 3. ✅ Add Tailwind colors (see above)
 * 4. ✅ Import VoidSplashScreen component
 * 5. ✅ Add to your app's entry point
 * 6. ⚠️ Optional: Add audio files to /public/sounds/
 * 7. ⚠️ Optional: Customize terminal commands
 * 8. ✅ Test on mobile and desktop
 */
