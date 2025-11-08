import * as BABYLON from '@babylonjs/core';

export interface WeatherConfig {
  scene: BABYLON.Scene;
  worldWidth: number;
  worldHeight: number;
}

export class WeatherSystem {
  private scene: BABYLON.Scene;
  private worldWidth: number;
  private worldHeight: number;
  
  private rainParticleSystem: BABYLON.ParticleSystem | null = null;
  private puddles: BABYLON.Mesh[] = [];
  private rainIntensity: number = 0.5; // 0 = no rain, 1 = heavy rain
  
  constructor(config: WeatherConfig) {
    this.scene = config.scene;
    this.worldWidth = config.worldWidth;
    this.worldHeight = config.worldHeight;
  }
  
  initializeWeather() {
    console.log('🌧️ Initializing cyberpunk weather system...');
    
    this.createRainSystem();
    this.createPuddles();
    
    console.log('✅ Weather system initialized');
  }
  
  private createRainSystem() {
    // Create rain particle system
    this.rainParticleSystem = new BABYLON.ParticleSystem(
      'rain',
      4000, // Max particles
      this.scene
    );
    
    // Use procedural texture for raindrops
    this.rainParticleSystem.particleTexture = new BABYLON.Texture(
      'https://raw.githubusercontent.com/BabylonJS/Assets/master/textures/flare.png',
      this.scene
    );
    
    // Position emitter high above the world
    const emitterBox = BABYLON.MeshBuilder.CreateBox(
      'rainEmitter',
      { width: this.worldWidth, height: 1, depth: this.worldHeight },
      this.scene
    );
    emitterBox.position.y = 300;
    emitterBox.isVisible = false;
    this.rainParticleSystem.emitter = emitterBox;
    
    // Rain properties
    this.rainParticleSystem.minEmitBox = new BABYLON.Vector3(-this.worldWidth / 2, 0, -this.worldHeight / 2);
    this.rainParticleSystem.maxEmitBox = new BABYLON.Vector3(this.worldWidth / 2, 0, this.worldHeight / 2);
    
    this.rainParticleSystem.color1 = new BABYLON.Color4(0.6, 0.7, 0.9, 0.8); // Slightly blue rain
    this.rainParticleSystem.color2 = new BABYLON.Color4(0.7, 0.8, 1.0, 0.6);
    this.rainParticleSystem.colorDead = new BABYLON.Color4(0.5, 0.6, 0.7, 0);
    
    this.rainParticleSystem.minSize = 0.3;
    this.rainParticleSystem.maxSize = 0.6;
    
    this.rainParticleSystem.minLifeTime = 1.5;
    this.rainParticleSystem.maxLifeTime = 2.5;
    
    this.rainParticleSystem.emitRate = 2000 * this.rainIntensity;
    
    // Rain falls straight down (slight wind drift)
    this.rainParticleSystem.direction1 = new BABYLON.Vector3(-2, -50, -1);
    this.rainParticleSystem.direction2 = new BABYLON.Vector3(2, -60, 1);
    
    this.rainParticleSystem.gravity = new BABYLON.Vector3(0, -20, 0);
    
    this.rainParticleSystem.blendMode = BABYLON.ParticleSystem.BLENDMODE_STANDARD;
    
    this.rainParticleSystem.start();
  }
  
  private puddleObservers: BABYLON.Observer<BABYLON.Scene>[] = [];
  
  private createPuddles() {
    console.log('💧 Creating reflective puddles...');
    
    const gridSize = 200; // Puddles every 200 units
    const MAX_PUDDLES = 40;
    let puddleCount = 0;
    
    for (let z = -this.worldHeight / 2; z <= this.worldHeight / 2; z += gridSize) {
      for (let x = -this.worldWidth / 2; x <= this.worldWidth / 2; x += gridSize) {
        if (puddleCount >= MAX_PUDDLES) break;
        if (Math.random() < 0.6) { // 60% chance of puddle in each grid cell
          
          // Random puddle position within grid
          const posX = x + Math.random() * gridSize - gridSize / 2;
          const posZ = z + Math.random() * gridSize - gridSize / 2;
          
          // Create puddle mesh
          const puddleSize = 15 + Math.random() * 25; // 15-40 units wide
          const puddle = BABYLON.MeshBuilder.CreateGround(
            `puddle-${puddleCount}`,
            { width: puddleSize, height: puddleSize },
            this.scene
          );
          puddle.position.set(posX, 0.2, posZ); // Slightly above ground
          puddle.rotation.y = Math.random() * Math.PI * 2; // Random rotation
          
          // Create reflective puddle material
          const puddleMat = new BABYLON.StandardMaterial(`puddle-mat-${puddleCount}`, this.scene);
          puddleMat.diffuseColor = new BABYLON.Color3(0.1, 0.15, 0.2); // Dark water
          puddleMat.specularColor = new BABYLON.Color3(0.8, 0.8, 0.9); // Shiny reflections
          puddleMat.specularPower = 128; // High shininess
          puddleMat.emissiveColor = new BABYLON.Color3(0.05, 0.08, 0.12); // Slight glow from neon reflections
          puddleMat.alpha = 0.7; // Semi-transparent
          
          puddle.material = puddleMat;
          
          // Animate ripples
          this.animatePuddleRipples(puddle, puddleCount);
          
          this.puddles.push(puddle);
          puddleCount++;
        }
      }
    }
    
    console.log(`✅ Created ${puddleCount} reflective puddles`);
  }
  
  private animatePuddleRipples(puddle: BABYLON.Mesh, index: number) {
    // Create subtle ripple animation using UV offset
    const material = puddle.material as BABYLON.StandardMaterial;
    if (!material) return;
    
    const rippleSpeed = 0.5 + Math.random() * 0.5;
    const ripplePhase = Math.random() * Math.PI * 2;
    
    const observer = this.scene.onBeforeRenderObservable.add(() => {
      const time = performance.now() / 1000;
      const ripple = Math.sin(time * rippleSpeed + ripplePhase) * 0.05 + 0.95;
      
      // Subtle size pulsing for ripple effect
      puddle.scaling.x = ripple;
      puddle.scaling.z = ripple;
      
      // Vary specular power for shimmer effect
      material.specularPower = 100 + Math.sin(time * rippleSpeed * 2 + ripplePhase) * 30;
    });
    
    if (observer) this.puddleObservers.push(observer);
  }
  
  setRainIntensity(intensity: number) {
    this.rainIntensity = Math.max(0, Math.min(1, intensity));
    
    if (this.rainParticleSystem) {
      this.rainParticleSystem.emitRate = 2000 * this.rainIntensity;
      
      if (this.rainIntensity === 0) {
        this.rainParticleSystem.stop();
      } else if (!this.rainParticleSystem.isStarted()) {
        this.rainParticleSystem.start();
      }
    }
  }
  
  getRainIntensity(): number {
    return this.rainIntensity;
  }
  
  dispose() {
    // Remove all animation observers
    this.puddleObservers.forEach(observer => {
      this.scene.onBeforeRenderObservable.remove(observer);
    });
    this.puddleObservers = [];
    
    // Dispose particle system
    if (this.rainParticleSystem) {
      this.rainParticleSystem.dispose();
    }
    
    // Dispose puddles
    this.puddles.forEach(p => p.dispose());
    this.puddles = [];
    
    console.log('✅ Weather system disposed (cleaned up observers and particles)');
  }
}
