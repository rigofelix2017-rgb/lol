import * as BABYLON from '@babylonjs/core';
import '@babylonjs/loaders';
import { AnimationStateMachine, AnimationState, StateTransitionContext } from './animation-state-machine';

interface CharacterAnimationAssets {
  walk: string;
  run: string;
  jump: string;
}

const CHARACTER_ASSETS: CharacterAnimationAssets = {
  walk: 'Character Rig_Walk_1_1762209988600.glb',
  run: 'Character Rig_Run_1_1762209988599.glb',
  jump: 'Character Rig_Jump_1_1762209988600.glb'
};

const ASSET_BASE_PATH = '/attached_assets/';

const VELOCITY_SAMPLE_INTERVAL_MS = 80; // Sample velocity ~12.5 times per second instead of 60fps

export class AnimatedCharacter {
  private id: string;
  private scene: BABYLON.Scene;
  private rootMesh: BABYLON.Mesh;
  private animationGroups: Map<AnimationState, BABYLON.AnimationGroup> = new Map();
  private previousLocomotionState: 'idle' | 'walk' | 'run' = 'idle';
  private loadedModels: Map<AnimationState, BABYLON.AbstractMesh> = new Map();
  private isLoaded = false;
  
  // State machine for handling transitions
  private stateMachine: AnimationStateMachine | null = null;
  
  // Velocity debouncing
  private lastVelocityUpdate: number = 0;
  private lastDesiredState: AnimationState | null = null;

  constructor(id: string, scene: BABYLON.Scene, color: BABYLON.Color3) {
    this.id = id;
    this.scene = scene;
    this.rootMesh = new BABYLON.Mesh(`player-${id}`, scene);
    
    // DON'T create fallback mesh here - wait for GLB models to load first
    // If GLB loading fails, load() will create the fallback
    this.isLoaded = false; // Not loaded until GLB models finish
    console.log(`✅ Created character root mesh for ${id} - waiting for GLB models...`);
  }

  async load(): Promise<void> {
    try {
      console.log('🎮 Loading GLB character models...');
      
      // Create ONE shared simple material for ALL character meshes (to avoid uniform buffer issues)
      const sharedMaterial = new BABYLON.StandardMaterial('shared-char-mat', this.scene);
      sharedMaterial.diffuseColor = new BABYLON.Color3(0.7, 0.7, 0.7);
      sharedMaterial.specularColor = new BABYLON.Color3(0, 0, 0);
      sharedMaterial.maxSimultaneousLights = 0; // NO LIGHTS - avoid uniform buffer overflow
      sharedMaterial.backFaceCulling = true;
      sharedMaterial.freeze(); // Freeze to prevent recompilation
      
      // Load all animation GLB files
      const loadPromises = Object.entries(CHARACTER_ASSETS).map(async ([state, filename]) => {
        try {
          console.log(`🔄 Loading ${state} animation from ${filename}...`);
          
          const result = await BABYLON.SceneLoader.ImportMeshAsync(
            '', 
            ASSET_BASE_PATH, 
            filename, 
            this.scene
          );
          
          console.log(`✅ Loaded ${state}: ${result.meshes.length} meshes, ${result.skeletons.length} skeletons`);
          
          // Get the root mesh (first mesh in the array)
          const model = result.meshes[0];
          
          // CRITICAL FIX: Enable texture-based bone storage to avoid uniform buffer overflow
          result.skeletons.forEach((skeleton) => {
            skeleton.useTextureToStoreBoneMatrices = true;
            skeleton.prepare();
            console.log(`✅ Skeleton configured for ${state}: ${skeleton.bones.length} bones, texture-based storage enabled`);
          });
          
          // Apply the shared simple material to ALL meshes
          result.meshes.forEach((mesh) => {
            mesh.material = sharedMaterial;
          });
          
          console.log(`✅ Replaced materials for ${state} with shared simple material (no lights)`);
          
          // Parent to root
          model.parent = this.rootMesh;
          
          // Store the model
          this.loadedModels.set(state as AnimationState, model);
          
          // Store animation groups
          if (result.animationGroups.length > 0) {
            const animGroup = result.animationGroups[0];
            animGroup.stop();
            // CRITICAL: Jump should NOT loop - it needs to fire onAnimationGroupEndObservable
            // All other animations (idle, walk, run) should loop continuously
            animGroup.loopAnimation = state !== 'jump';
            this.animationGroups.set(state as AnimationState, animGroup);
            console.log(`✅ Animation loaded for ${state}: ${animGroup.targetedAnimations.length} animations, loop: ${animGroup.loopAnimation}`);
          }
        } catch (innerError) {
          console.error(`❌ Error loading ${state} animation:`, innerError);
          throw innerError; // Re-throw to trigger outer catch
        }
      });

      await Promise.all(loadPromises);
      
      console.log(`✅ Character animations loaded successfully. Models: ${this.loadedModels.size}, Animations: ${this.animationGroups.size}`);
      
      // Log details about loaded models
      this.loadedModels.forEach((model, state) => {
        const meshCount = model.getChildMeshes().length;
        console.log(`   - ${state}: ${meshCount} child meshes`);
      });
      
      // CRITICAL: First, hide ALL models completely using setEnabled
      // Use setEnabled() consistently - never touch isVisible directly
      console.log('🔄 Hiding all models before initializing state machine...');
      this.loadedModels.forEach((model, state) => {
        model.setEnabled(false); // This cascades to all children automatically
        console.log(`   ✓ Hid ${state} model using setEnabled(false)`);
      });
      
      console.log('🎯 LOAD COMPLETE - Initializing state machine...');
      
      // Initialize the state machine with the context
      const context: StateTransitionContext = {
        scene: this.scene,
        loadedModels: this.loadedModels,
        animationGroups: this.animationGroups,
        previousLocomotionState: this.previousLocomotionState,
        // Callback to keep AnimatedCharacter.previousLocomotionState in sync
        onPreviousLocomotionStateChange: (newState) => {
          this.previousLocomotionState = newState;
        }
      };
      
      this.stateMachine = new AnimationStateMachine('idle', context, this.id);
      
      // Initialize to idle state
      this.stateMachine.requestTransition('idle', true);
      
      this.isLoaded = true;
      console.log(`✅ Character initialized in idle state - using GLB models with FSM`);
    } catch (error) {
      console.error('❌ Failed to load character animations:', error);
      // Create fallback simple mesh
      this.createFallbackMesh();
    }
  }

  private createFallbackMesh() {
    // Simple box as fallback - make it EXTRA LARGE and SUPER BRIGHT so it's unmissable
    const body = BABYLON.MeshBuilder.CreateBox('fallback-body', { width: 30, height: 60, depth: 20 }, this.scene);
    body.parent = this.rootMesh;
    body.position.y = 30; // Half of height to sit on ground
    
    // Create a SUPER bright colored material so it's impossible to miss
    const mat = new BABYLON.StandardMaterial('fallback-mat', this.scene);
    mat.diffuseColor = new BABYLON.Color3(1, 0, 1); // Bright magenta
    mat.emissiveColor = new BABYLON.Color3(1, 0, 1); // SUPER bright magenta glow
    mat.disableLighting = true; // Make it always visible regardless of lights
    body.material = mat;
    
    // Add a cylinder on top as "head" for extra visibility
    const head = BABYLON.MeshBuilder.CreateCylinder('fallback-head', { diameter: 15, height: 15 }, this.scene);
    head.parent = this.rootMesh;
    head.position.y = 67; // On top of body
    head.material = mat;
    
    // Explicitly enable everything
    this.rootMesh.setEnabled(true);
    body.setEnabled(true);
    head.setEnabled(true);
    
    this.isLoaded = true;
    console.log(`✅ Created SUPER BRIGHT magenta fallback character: 30x60x20 units + head`);
  }

  setState(newState: AnimationState, playFromStart = false) {
    console.log(`🚨 setState (DEPRECATED - using FSM): ${newState}, force=${playFromStart}`);
    if (this.stateMachine) {
      this.stateMachine.requestTransition(newState, playFromStart);
    }
  }

  getCurrentState(): AnimationState {
    return this.stateMachine ? this.stateMachine.getCurrentState() : 'idle';
  }

  updateFromVelocity(velocity: BABYLON.Vector2) {
    if (!this.stateMachine) {
      // FSM not loaded yet - this is normal during async load()
      return;
    }

    // Debounce velocity updates to reduce state thrashing
    const now = Date.now();
    const timeSinceLastUpdate = now - this.lastVelocityUpdate;
    if (timeSinceLastUpdate < VELOCITY_SAMPLE_INTERVAL_MS) {
      return; // Skip this update, too soon
    }

    const speed = velocity.length();
    
    let desiredState: AnimationState;
    if (speed < 0.1) {
      desiredState = 'idle';
    } else if (speed < 6) {
      desiredState = 'walk';
    } else {
      desiredState = 'run';
    }
    
    // Only request transition if desired state actually changed
    if (desiredState !== this.lastDesiredState) {
      this.stateMachine.requestTransition(desiredState);
      this.lastDesiredState = desiredState;
    }
    
    this.lastVelocityUpdate = now;
  }

  jump() {
    if (!this.stateMachine) {
      return; // Not initialized yet
    }
    
    // State machine handles jump logic internally (capture return state, etc.)
    this.stateMachine.requestTransition('jump');
  }

  getMesh(): BABYLON.Mesh {
    return this.rootMesh;
  }

  setColor(color: BABYLON.Color3) {
    // Apply color to all loaded models
    this.loadedModels.forEach(model => {
      model.getChildMeshes().forEach(mesh => {
        if (mesh.material) {
          if (mesh.material instanceof BABYLON.PBRMaterial || mesh.material instanceof BABYLON.StandardMaterial) {
            mesh.material = mesh.material.clone(`colored-${mesh.name}`);
            if ('albedoColor' in mesh.material) {
              (mesh.material as BABYLON.PBRMaterial).albedoColor = color;
            } else if ('diffuseColor' in mesh.material) {
              (mesh.material as BABYLON.StandardMaterial).diffuseColor = color;
            }
          }
        }
      });
    });
  }

  dispose() {
    if (this.stateMachine) {
      this.stateMachine.dispose();
    }
    this.animationGroups.forEach(anim => anim.dispose());
    this.loadedModels.forEach(model => model.dispose());
    this.rootMesh.dispose();
  }
}
