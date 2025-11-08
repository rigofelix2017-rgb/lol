import * as BABYLON from '@babylonjs/core';

export type AnimationState = 'idle' | 'walk' | 'run' | 'jump';

export interface StateTransitionContext {
  scene: BABYLON.Scene;
  loadedModels: Map<AnimationState, BABYLON.AbstractMesh>;
  animationGroups: Map<AnimationState, BABYLON.AnimationGroup>;
  previousLocomotionState: 'idle' | 'walk' | 'run';
  onPreviousLocomotionStateChange?: (newState: 'idle' | 'walk' | 'run') => void;
}

export interface StateLifecycleHooks {
  onExit?: (context: StateTransitionContext) => Promise<void> | void;
  onEnter?: (context: StateTransitionContext) => Promise<void> | void;
}

// Transition validation matrix
const VALID_TRANSITIONS: Record<AnimationState, AnimationState[]> = {
  'idle': ['walk', 'run', 'jump'],
  'walk': ['idle', 'run', 'jump'],
  'run': ['idle', 'walk', 'jump'],
  'jump': ['idle', 'walk', 'run'] // Can land in any locomotion state
};

export class AnimationStateMachine {
  private currentState: AnimationState;
  private transitionInProgress: boolean = false;
  private pendingTransition: AnimationState | null = null;
  private context: StateTransitionContext;
  private characterId: string;
  
  // Track if jump is in progress to prevent locomotion state overwrites
  private jumpInProgress: boolean = false;
  private jumpReturnState: 'idle' | 'walk' | 'run' | null = null;
  
  // Transition metrics for debugging
  private transitionCount: number = 0;
  private lastTransitionTime: number = 0;

  constructor(
    initialState: AnimationState,
    context: StateTransitionContext,
    characterId: string
  ) {
    this.currentState = initialState;
    this.context = context;
    this.characterId = characterId;
  }

  getCurrentState(): AnimationState {
    return this.currentState;
  }

  isTransitioning(): boolean {
    return this.transitionInProgress;
  }

  requestTransition(newState: AnimationState, force: boolean = false): void {
    const timeSinceLastTransition = Date.now() - this.lastTransitionTime;
    console.log(`🎯 [FSM ${this.characterId}] Transition #${this.transitionCount} requested: ${this.currentState} → ${newState}`);
    console.log(`   force=${force}, inProgress=${this.transitionInProgress}, jumpInProgress=${this.jumpInProgress}, timeSince=${timeSinceLastTransition}ms`);
    
    // Skip if same state and not forcing
    if (newState === this.currentState && !force) {
      console.log(`   ⏭️ [FSM] Skipping: same state`);
      return;
    }

    // Validate transition (unless forced)
    if (!force && !this.isValidTransition(this.currentState, newState)) {
      console.warn(`   ⚠️ [FSM] Invalid transition attempted: ${this.currentState} → ${newState} (blocked)`);
      return;
    }

    // If jump is in progress, update the return state but don't transition yet
    if (this.jumpInProgress && newState !== 'jump') {
      console.log(`   🦘 [FSM] Jump in progress - updating return state to ${newState}`);
      this.jumpReturnState = newState as 'idle' | 'walk' | 'run';
      return;
    }

    // If a transition is already in progress (including jump requests)
    if (this.transitionInProgress) {
      // Queue/override the pending transition
      console.log(`   ⏳ [FSM] Transition in progress - queueing: ${newState}`);
      this.pendingTransition = newState;
      return;
    }

    // Special handling for jump state - but AFTER transition lock check
    if (newState === 'jump') {
      // Capture current locomotion state before initiating jump
      if (this.currentState !== 'jump') {
        this.jumpReturnState = this.currentState as 'idle' | 'walk' | 'run';
        this.context.previousLocomotionState = this.jumpReturnState;
        // Notify listener if present
        if (this.context.onPreviousLocomotionStateChange) {
          this.context.onPreviousLocomotionStateChange(this.jumpReturnState);
        }
      }
      this.jumpInProgress = true;
      console.log(`   🦘 [FSM] Jump initiated - will return to: ${this.jumpReturnState}`);
      
      // Set up the jump animation end callback
      const jumpAnim = this.context.animationGroups.get('jump');
      if (jumpAnim) {
        jumpAnim.onAnimationGroupEndObservable.addOnce(() => {
          console.log(`   🦘 [FSM] Jump completed - returning to: ${this.jumpReturnState}`);
          this.jumpInProgress = false;
          
          if (this.jumpReturnState) {
            this.requestTransition(this.jumpReturnState, true);
          }
        });
      }
    }

    // Execute the transition
    this.executeTransition(newState, force);
  }

  private isValidTransition(from: AnimationState, to: AnimationState): boolean {
    const validTargets = VALID_TRANSITIONS[from];
    return validTargets.includes(to);
  }

  private async executeTransition(newState: AnimationState, force: boolean): Promise<void> {
    this.transitionInProgress = true;
    const oldState = this.currentState;
    const transitionStartTime = Date.now();
    this.transitionCount++;

    try {
      console.log(`   🔄 [FSM] Executing transition #${this.transitionCount}: ${oldState} → ${newState}`);

      // Phase 1: Exit old state
      const exitStart = Date.now();
      await this.exitState(oldState);
      console.log(`      ⏱️ Exit phase took ${Date.now() - exitStart}ms`);

      // Phase 2: Perform the transition
      const transitionStart = Date.now();
      await this.performTransition(oldState, newState);
      console.log(`      ⏱️ Transition phase took ${Date.now() - transitionStart}ms`);

      // Phase 3: Enter new state
      const enterStart = Date.now();
      await this.enterState(newState);
      console.log(`      ⏱️ Enter phase took ${Date.now() - enterStart}ms`);

      // Update current state AFTER successful transition
      this.currentState = newState;
      
      // Update previousLocomotionState if not jump
      if (oldState !== 'jump' && newState !== 'jump') {
        const newLocomotionState = newState as 'idle' | 'walk' | 'run';
        this.context.previousLocomotionState = newLocomotionState;
        // Notify listener if present
        if (this.context.onPreviousLocomotionStateChange) {
          this.context.onPreviousLocomotionStateChange(newLocomotionState);
        }
      }

      this.lastTransitionTime = Date.now();
      const totalTime = this.lastTransitionTime - transitionStartTime;
      console.log(`   ✅ [FSM] Transition #${this.transitionCount} complete: ${oldState} → ${newState} (${totalTime}ms total)`);
    } catch (error) {
      console.error(`   ❌ [FSM] Transition #${this.transitionCount} failed: ${oldState} → ${newState}`, error);
    } finally {
      this.transitionInProgress = false;

      // Process pending transition if exists
      if (this.pendingTransition !== null) {
        const nextState = this.pendingTransition;
        this.pendingTransition = null;
        console.log(`   ⏭️ [FSM] Processing pending transition: ${nextState}`);
        this.requestTransition(nextState, false);
      }
    }
  }

  private async exitState(state: AnimationState): Promise<void> {
    console.log(`      🚪 [FSM] Exiting state: ${state}`);
    
    // Stop all animations
    this.context.animationGroups.forEach((anim, key) => {
      anim.stop();
    });

    // DON'T hide models here - we'll do that atomically in performTransition
    // to prevent blank-out effect
  }

  private async performTransition(oldState: AnimationState, newState: AnimationState): Promise<void> {
    console.log(`      ⚡ [FSM] Performing transition: ${oldState} → ${newState}`);
    
    // TEMPORARY FIX: Use walk model for all locomotion states (idle, walk, run)
    // Jump uses its own model
    // This keeps the character visible while we debug why walk/run animations aren't loading
    const oldModelKey = (oldState === 'idle' || oldState === 'walk' || oldState === 'run') ? 'walk' : oldState;
    const newModelKey = (newState === 'idle' || newState === 'walk' || newState === 'run') ? 'walk' : newState;
    const animKey = (newState === 'idle' || newState === 'walk' || newState === 'run') ? 'walk' : newState;

    // ATOMIC VISIBILITY SWITCH: Show new model FIRST, then hide old
    // This ensures there's always a visible mesh (no blank frames)
    const targetModel = this.context.loadedModels.get(newModelKey);
    if (targetModel) {
      // setEnabled() on root node cascades to hierarchy
      targetModel.setEnabled(true);
      // CRITICAL FIX: Also explicitly enable all child meshes (GLB skinned meshes)
      targetModel.getChildMeshes().forEach(child => {
        child.setEnabled(true);
      });
      console.log(`      👁️ [FSM] Showed new model: ${newModelKey} (${targetModel.getChildMeshes().length} children)`);
    } else {
      console.error(`      ❌ [FSM] Model not found: ${newModelKey}`);
    }

    // Now hide the old model (if different)
    if (oldModelKey !== newModelKey) {
      const oldModel = this.context.loadedModels.get(oldModelKey);
      if (oldModel) {
        oldModel.setEnabled(false);
        // CRITICAL FIX: Also explicitly disable all child meshes
        oldModel.getChildMeshes().forEach(child => {
          child.setEnabled(false);
        });
        console.log(`      👁️ [FSM] Hid old model: ${oldModelKey} (${oldModel.getChildMeshes().length} children)`);
      }
    }

    // Start the target animation
    const targetAnim = this.context.animationGroups.get(animKey);
    if (targetAnim) {
      let speedRatio = 1.0;
      let loop = true; // Default to loop
      
      if (newState === 'idle') {
        speedRatio = 0.001; // Almost frozen for idle
      } else if (newState === 'run') {
        speedRatio = 1.5; // Faster for running
      } else if (newState === 'jump') {
        // CRITICAL FIX: Jump should NOT loop and should reset to frame 0
        loop = false;
        targetAnim.reset(); // Reset to beginning so end observable fires
      }
      
      targetAnim.start(loop, speedRatio, targetAnim.from, targetAnim.to, false);
      console.log(`      🎬 [FSM] Started animation: ${animKey} at ${speedRatio}x speed, loop: ${loop}`);
    } else {
      console.error(`      ❌ [FSM] Animation not found: ${animKey}`);
    }
  }

  private async enterState(state: AnimationState): Promise<void> {
    console.log(`      🚪 [FSM] Entering state: ${state}`);
    // State-specific initialization could go here
  }

  dispose(): void {
    // Clean up any pending transitions
    this.pendingTransition = null;
    this.transitionInProgress = false;
    this.jumpInProgress = false;
  }
}
