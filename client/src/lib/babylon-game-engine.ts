import * as BABYLON from '@babylonjs/core';
import '@babylonjs/loaders'; // GLB/GLTF loader
import { AudioPlayer } from './audio-player';
import { GameStateManager } from './game-state-manager';
import { EffectManager } from './effect-manager';
import { CameraController, type CameraMode } from './camera-controller';
import { PLAYER } from '@shared/constants';
import type { GamePlayer, Position } from './game';
import type { Pseudo3DObject } from './object-3d-renderer';
import { createRetroPostProcess } from './retro-post-process';
import { 
  createGroundMaterial, 
  createWoodMaterial, 
  createBrickMaterial,
  createCrystalMaterial,
  createPlayerMaterial 
} from './enhanced-materials';
import {
  createHumanoidPlayerMesh,
  createVoidMonkMesh,
  createDetailedBuildingMesh
} from './character-meshes';
import { CyberpunkCityGenerator } from './cyberpunk-city-generator';
import { AnimatedCharacter } from './animated-character';
import { WeatherSystem } from './weather-system';
import { SkySystem } from './sky-system';

export class BabylonGameEngine {
  private canvas: HTMLCanvasElement;
  private engine: BABYLON.Engine;
  private scene: BABYLON.Scene;
  private camera: BABYLON.ArcRotateCamera;
  private animationId: number | null = null;
  
  private audioPlayer: AudioPlayer;
  private gameStateManager: GameStateManager;
  private effectManager: EffectManager;
  private cameraController: CameraController;
  
  private world3DObjects: Pseudo3DObject[] = [];
  private objectMeshes: Map<string, BABYLON.Mesh> = new Map();
  private playerMeshes: Map<string, BABYLON.Mesh> = new Map();
  private animatedCharacters: Map<string, AnimatedCharacter> = new Map();
  private playerVelocities: Map<string, {prev: Position, time: number}> = new Map();
  private forSaleSigns: BABYLON.Mesh[] = [];
  private forSaleSignModel: BABYLON.Mesh | null = null;
  
  private readonly worldWidth = 2000;
  private readonly worldHeight = 2000;
  
  private jukeboxModalVisible = false;
  private jukeboxModalListener: ((visible: boolean) => void) | null = null;
  
  private ringBlastMeshes: Map<string, BABYLON.Mesh> = new Map();
  private tipAnimationMeshes: Map<string, BABYLON.Mesh> = new Map();
  private activeRingBlasts: Array<{
    id: string;
    mesh: BABYLON.Mesh;
    startTime: number;
    duration: number;
    maxRadius: number;
    position: Position;
  }> = [];
  
  // Retro 90's post-processing pipeline
  private retroPostProcess: BABYLON.PostProcess | null = null;
  
  // Movement system
  private ground: BABYLON.Mesh | null = null;
  private targetPosition: Position | null = null;
  private onPositionChange: ((position: Position) => void) | null = null;
  private lastPositionUpdate = 0;
  private readonly POSITION_UPDATE_THROTTLE = 50; // ms - same as keyboard throttle
  
  // First-person hands (Minecraft-style)
  private firstPersonHands: BABYLON.Mesh | null = null;
  
  // Cyberpunk city generator
  private cityGenerator: CyberpunkCityGenerator | null = null;
  
  // Weather system
  private weatherSystem: WeatherSystem | null = null;
  
  // Sky system
  private skySystem: SkySystem | null = null;
  
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    
    // Enable high-performance WebGL2 with antialiasing to prevent edge shimmer
    this.engine = new BABYLON.Engine(canvas, true, {
      preserveDrawingBuffer: true,
      stencil: true,
      antialias: true, // Enabled to prevent aliasing artifacts on thin edges
      powerPreference: 'high-performance'
    });
    
    this.scene = new BABYLON.Scene(this.engine);
    
    // Initialize realistic procedural sky system
    this.skySystem = new SkySystem(this.scene);
    this.skySystem.initialize();
    
    // Cyberpunk atmospheric fog - purple/cyan haze
    this.scene.fogMode = BABYLON.Scene.FOGMODE_EXP2;
    this.scene.fogDensity = 0.0005; // Denser for cyberpunk atmosphere
    this.scene.fogColor = new BABYLON.Color3(0.15, 0.1, 0.25); // Purple dystopian haze
    
    this.camera = new BABYLON.ArcRotateCamera(
      'camera',
      Math.PI / 4, // Alpha: horizontal rotation (45 degrees)
      1.45, // Beta: More horizontal - looks into distance (1.45 radians ≈ 83°, closer to horizon)
      30, // Radius: Third-person distance (Minecraft style)
      new BABYLON.Vector3(0, 0, 0), // Target position
      this.scene
    );
    this.camera.lowerRadiusLimit = 2; // Allow very close for first-person
    this.camera.upperRadiusLimit = 600; // Reduced max distance
    
    // CRITICAL: HARD LIMITS prevent looking through ground
    // Beta angles: 0=straight down, π/2=horizon, π=straight up
    this.camera.lowerBetaLimit = 0.1; // Can look down at ground (but not straight down)
    this.camera.upperBetaLimit = Math.PI / 2 + 0.3; // Slightly past horizon (1.87), CANNOT go further
    
    // Alpha limits: Allow full 360-degree rotation (no horizontal limits)
    this.camera.lowerAlphaLimit = null;
    this.camera.upperAlphaLimit = null;
    
    this.camera.fov = 1.0; // Wider FOV for immersion
    
    // CYBERPUNK LIGHTING SYSTEM
    // Total scene lights: 2 base + 6 streetlights = 8 (safe limit)
    
    // Main directional light - cool cyan tint for cyberpunk
    const mainLight = new BABYLON.DirectionalLight(
      'mainLight',
      new BABYLON.Vector3(-0.3, -1, -0.5),
      this.scene
    );
    mainLight.intensity = 1.8; // Dimmer for nighttime cyberpunk
    mainLight.diffuse = new BABYLON.Color3(0.4, 0.6, 0.9); // Cyan/blue light
    mainLight.specular = new BABYLON.Color3(0.3, 0.5, 0.7);
    
    // Hemisphere light with cyberpunk colors
    const ambientLight = new BABYLON.HemisphericLight(
      'ambient',
      new BABYLON.Vector3(0, 1, 0),
      this.scene
    );
    ambientLight.intensity = 1.2;
    ambientLight.diffuse = new BABYLON.Color3(0.3, 0.2, 0.5); // Purple ambient
    ambientLight.groundColor = new BABYLON.Color3(0.1, 0.3, 0.4); // Cyan ground reflection
    
    // REMOVED rimLight to stay under WebGL limit (was causing 11-light shader compilation error)
    // REMOVED warmFillLight to stay under WebGL limit - rely on emissive materials instead
    
    // Total lights in scene: 2 (here) + 6 (streetlights) + 1 (cyberpunk hemisphere) = 9 lights max
    console.log('✅ Scene initialized with minimal lighting (2 base lights + up to 7 from city)');
    
    this.audioPlayer = new AudioPlayer();
    this.gameStateManager = new GameStateManager();
    this.effectManager = new EffectManager();
    this.cameraController = new CameraController(this.camera, this.scene, canvas);
    
    this.setupEffectCallbacks();
    this.setupRetroPostProcessing();
    this.initialize3DObjects();
    this.createGround();
    this.createWorldBorder();
    this.addEnvironmentalDetails();
    this.createFirstPersonHands();
    
    // Load world meshes asynchronously (including GLB models)
    this.createWorldMeshes().catch(err => {
      console.error('Error loading world meshes:', err);
    });
    
    // Set up camera mode change callback to show/hide hands
    this.cameraController.onModeChange((mode) => {
      if (this.firstPersonHands) {
        this.firstPersonHands.setEnabled(mode === 'firstPerson');
      }
    });
    
    window.addEventListener('resize', () => {
      this.engine.resize();
    });
  }
  
  // Setup cyberpunk post-processing effects
  private setupRetroPostProcessing() {
    // Create bloom effect for neon glow
    const bloomEffect = new BABYLON.BloomEffect(this.scene, 1.0, 2.0, 256, BABYLON.Texture.BILINEAR_SAMPLINGMODE);
    bloomEffect.threshold = 0.3; // Glow threshold
    bloomEffect.weight = 0.6; // Bloom intensity
    bloomEffect.kernel = 64; // Blur kernel size
    
    // Attach bloom to default rendering pipeline
    const pipeline = new BABYLON.DefaultRenderingPipeline(
      'defaultPipeline',
      true, // HDR
      this.scene,
      [this.camera]
    );
    
    pipeline.bloomEnabled = true;
    pipeline.bloomThreshold = 0.4; // What brightness triggers bloom
    pipeline.bloomWeight = 0.5; // Bloom strength
    pipeline.bloomKernel = 64; // Blur quality
    pipeline.bloomScale = 0.7; // Bloom size
    
    // Add chromatic aberration for cyberpunk distortion
    pipeline.chromaticAberrationEnabled = true;
    pipeline.chromaticAberration.aberrationAmount = 8; // Subtle color separation
    
    // Add subtle vignette for atmosphere
    pipeline.imageProcessingEnabled = true;
    pipeline.imageProcessing.vignetteEnabled = true;
    pipeline.imageProcessing.vignetteWeight = 0.8;
    pipeline.imageProcessing.vignetteColor = new BABYLON.Color4(0.1, 0.05, 0.2, 1); // Purple vignette
    
    // Color grading for cyberpunk look
    pipeline.imageProcessing.contrast = 1.2; // More contrast
    pipeline.imageProcessing.exposure = 1.1; // Slightly brighter
    
    // Enable FXAA to prevent aliasing artifacts on thin edges
    pipeline.fxaaEnabled = true;
    pipeline.samples = 4; // MSAA samples for smoother edges
    
    console.log('✅ Cyberpunk post-processing pipeline enabled (bloom, chromatic aberration, vignette, FXAA)');
  }
  
  // Generate cyberpunk city with buildings, roads, lights, and neon signs
  private addEnvironmentalDetails() {
    console.log('🌃 Creating cyberpunk city environment...');
    
    this.cityGenerator = new CyberpunkCityGenerator({
      worldWidth: this.worldWidth,
      worldHeight: this.worldHeight,
      scene: this.scene,
      buildingDensity: 0.6 // 60% of blocks filled with buildings
    });
    
    this.cityGenerator.generateCity();
    
    // Initialize weather system
    this.weatherSystem = new WeatherSystem({
      scene: this.scene,
      worldWidth: this.worldWidth,
      worldHeight: this.worldHeight
    });
    
    this.weatherSystem.initializeWeather();
  }
  
  private setupEffectCallbacks() {
    this.effectManager.setMonkAscensionCallback(() => {
      this.audioPlayer.playMonkAscension();
    });
    
    this.effectManager.setRingBlastCallback((collaboratorCount?: number) => {
      this.audioPlayer.playRingBlastWithCollaboration(collaboratorCount || 1);
    });
    
    this.effectManager.setTipSoundCallback((amount: number) => {
      this.audioPlayer.playTipSound(amount);
    });
    
    this.effectManager.setCrystalResonanceCallback(() => {
      this.audioPlayer.playCrystalResonance();
    });
  }
  
  private initialize3DObjects() {
    this.world3DObjects = [
      {
        id: 'central-tower',
        position: { x: 1000, y: 1000 },
        type: 'tower',
        width: 60,
        height: 150,
        depth: 60,
        color: '#4A5D23',
        name: 'Central Tower'
      },
      {
        id: 'town-hall',
        position: { x: 800, y: 800 },
        type: 'building',
        width: 120,
        height: 80,
        depth: 80,
        color: '#8B4513',
        name: 'Town Hall'
      },
      {
        id: 'crystal-formation',
        position: { x: 1200, y: 600 },
        type: 'crystal',
        width: 80,
        height: 100,
        depth: 80,
        color: '#00AAFF',
        name: 'Energy Crystal'
      },
      {
        id: 'void-monument',
        position: { x: 200, y: 200 },
        type: 'monument',
        width: 40,
        height: 120,
        depth: 40,
        color: '#2F4F4F',
        name: 'Void Monument'
      },
      {
        id: 'corner-building',
        position: { x: 1800, y: 1800 },
        type: 'building',
        width: 100,
        height: 70,
        depth: 60,
        color: '#654321',
        name: 'Corner Market'
      },
      {
        id: 'small-crystal-1',
        position: { x: 300, y: 1200 },
        type: 'crystal',
        width: 40,
        height: 60,
        depth: 40,
        color: '#FF6B6B'
      },
      {
        id: 'small-crystal-2',
        position: { x: 1500, y: 1200 },
        type: 'crystal',
        width: 35,
        height: 55,
        depth: 35,
        color: '#4ECDC4'
      },
      {
        id: 'watchtower',
        position: { x: 100, y: 1000 },
        type: 'tower',
        width: 40,
        height: 100,
        depth: 40,
        color: '#36454F',
        name: 'Watchtower'
      },
      {
        id: 'jukebox',
        position: { x: 500, y: 500 },
        type: 'jukebox',
        width: 80,
        height: 100,
        depth: 60,
        color: '#2C1810',
        name: 'Jukebox',
        interactive: true
      },
      {
        id: 'housing-hallway',
        position: { x: 1200, y: 250 },
        type: 'building',
        width: 120,
        height: 90,
        depth: 80,
        color: '#D4A76A',
        name: 'Housing District Entrance',
        interactive: true
      }
    ];
    
    const housingDistrictStart = { x: 1300, y: 80 };
    const houseSpacing = 130;
    const rows = 4;
    const cols = 5;
    
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const houseId = `house-${row}-${col}`;
        const houseIndex = row * cols + col;
        this.world3DObjects.push({
          id: houseId,
          position: {
            x: housingDistrictStart.x + (col * houseSpacing),
            y: housingDistrictStart.y + (row * houseSpacing)
          },
          type: 'house',
          width: 70,
          height: 80,
          depth: 60,
          color: '#8B7355',
          name: `House ${houseIndex + 1}`,
          interactive: true,
          metadata: {
            houseSlot: houseIndex,
            accountId: null,
            ownerName: null
          }
        });
      }
    }
  }
  
  private createGround() {
    this.ground = BABYLON.MeshBuilder.CreateGround(
      'ground',
      { width: this.worldWidth, height: this.worldHeight, subdivisions: 64 }, // More subdivisions for detail
      this.scene
    );
    this.ground.position.y = 0;
    
    // Create cyberpunk neon grid ground material
    const groundMat = new BABYLON.PBRMaterial('cyberpunkGround', this.scene);
    
    // Dark base color
    groundMat.albedoColor = new BABYLON.Color3(0.05, 0.05, 0.08);
    groundMat.metallic = 0.8; // Highly reflective
    groundMat.roughness = 0.3; // Smooth surface
    
    // Create procedural grid texture
    const gridTexture = new BABYLON.DynamicTexture('gridTexture', 512, this.scene);
    const ctx = gridTexture.getContext();
    const size = 512;
    
    // Dark background
    ctx.fillStyle = '#080812';
    ctx.fillRect(0, 0, size, size);
    
    // Neon cyan grid lines
    ctx.strokeStyle = '#00ffff';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.6;
    
    const gridSize = 32;
    for (let i = 0; i <= size; i += gridSize) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
    
    // Thicker magenta accent lines
    ctx.strokeStyle = '#ff00ff';
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.4;
    
    const accentGrid = gridSize * 4;
    for (let i = 0; i <= size; i += accentGrid) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
    
    gridTexture.update();
    
    // Apply grid texture as emissive for glow
    groundMat.emissiveTexture = gridTexture;
    groundMat.emissiveColor = new BABYLON.Color3(0.3, 0.5, 0.7); // Cyan tint
    groundMat.emissiveIntensity = 0.4; // Visible glow
    
    // UV scaling to repeat grid
    gridTexture.uScale = this.worldWidth / 100;
    gridTexture.vScale = this.worldHeight / 100;
    
    this.ground.material = groundMat;
    this.ground.receiveShadows = true;
    
    // Enable click-to-move
    this.ground.isPickable = true;
    this.setupClickToMove();
    
    console.log('✅ Cyberpunk neon grid ground created');
  }
  
  private setupClickToMove() {
    this.scene.onPointerDown = (evt, pickResult) => {
      // Left click only
      if (evt.button !== 0) return;
      
      // Don't move if camera controller is handling the click (free/firstPerson drag)
      const cameraMode = this.cameraController.getMode();
      if (cameraMode === 'free' || cameraMode === 'firstPerson') return;
      
      if (pickResult.hit && pickResult.pickedMesh === this.ground && pickResult.pickedPoint) {
        const pickedPoint = pickResult.pickedPoint;
        
        // Convert 3D world position back to 2D game position
        const worldX = pickedPoint.x + this.worldWidth / 2;
        const worldZ = pickedPoint.z + this.worldHeight / 2;
        
        // Clamp to world bounds
        const clampedX = Math.max(0, Math.min(this.worldWidth, worldX));
        const clampedZ = Math.max(0, Math.min(this.worldHeight, worldZ));
        
        this.targetPosition = { x: clampedX, y: clampedZ };
      }
    };
  }
  
  private createFirstPersonHands() {
    // Create HYPER-REALISTIC RETRO hands with detailed geometry
    
    // Create hand geometry with palm + fingers
    const handContainer = new BABYLON.Mesh('firstPersonHands', this.scene);
    
    // PALM - Organic curved shape
    const palm = BABYLON.MeshBuilder.CreateBox('palm', {
      width: 5,
      height: 8,
      depth: 2
    }, this.scene);
    palm.scaling = new BABYLON.Vector3(1, 0.9, 1.1); // Organic shape
    
    // THUMB
    const thumb = BABYLON.MeshBuilder.CreateCylinder('thumb', {
      height: 4,
      diameterTop: 1.5,
      diameterBottom: 1.8,
      tessellation: 12
    }, this.scene);
    thumb.position = new BABYLON.Vector3(-3, -2, 1.5);
    thumb.rotation.z = 0.5;
    thumb.rotation.y = 0.3;
    
    // INDEX FINGER
    const index = BABYLON.MeshBuilder.CreateCylinder('index', {
      height: 6,
      diameterTop: 1.2,
      diameterBottom: 1.5,
      tessellation: 12
    }, this.scene);
    index.position = new BABYLON.Vector3(-2, -6, 0.5);
    index.rotation.x = -0.1;
    
    // MIDDLE FINGER
    const middle = BABYLON.MeshBuilder.CreateCylinder('middle', {
      height: 6.5,
      diameterTop: 1.2,
      diameterBottom: 1.5,
      tessellation: 12
    }, this.scene);
    middle.position = new BABYLON.Vector3(0, -6.5, 0.3);
    
    // RING FINGER
    const ring = BABYLON.MeshBuilder.CreateCylinder('ring', {
      height: 6,
      diameterTop: 1.2,
      diameterBottom: 1.5,
      tessellation: 12
    }, this.scene);
    ring.position = new BABYLON.Vector3(2, -6, 0.5);
    ring.rotation.x = 0.1;
    
    // HYPER-REALISTIC RETRO MATERIAL - matches game aesthetic
    const handMaterial = new BABYLON.StandardMaterial('handMaterial', this.scene);
    handMaterial.diffuseColor = new BABYLON.Color3(0.92, 0.72, 0.58); // Natural skin tone
    handMaterial.specularColor = new BABYLON.Color3(0.3, 0.25, 0.2);  // Subtle shine
    handMaterial.specularPower = 32; // Smooth skin specular
    handMaterial.emissiveColor = new BABYLON.Color3(0.08, 0.06, 0.04); // Warm ambient glow
    
    // Apply material to all parts
    palm.material = handMaterial;
    thumb.material = handMaterial;
    index.material = handMaterial;
    middle.material = handMaterial;
    ring.material = handMaterial;
    
    // Parent all fingers to palm
    thumb.parent = palm;
    index.parent = palm;
    middle.parent = palm;
    ring.parent = palm;
    
    // Position hand in camera view (natural FPS position)
    palm.position.x = 8;    // To the right
    palm.position.y = -10;  // Below center
    palm.position.z = 12;   // In front of camera
    palm.rotation.y = -0.4; // Natural angle
    palm.rotation.x = 0.2;  // Slight upward tilt
    palm.rotation.z = -0.15; // Natural wrist angle
    
    // Parent to camera so it follows view
    palm.parent = this.camera;
    
    // Store reference
    this.firstPersonHands = palm;
    
    // Start hidden (only show in first-person mode)
    this.firstPersonHands.setEnabled(false);
  }
  
  private createWorldBorder() {
    const borderMaterial = new BABYLON.StandardMaterial('borderMat', this.scene);
    borderMaterial.emissiveColor = new BABYLON.Color3(0, 1, 0);
    borderMaterial.disableLighting = true;
    
    const thickness = 2;
    const height = 20;
    
    const borders = [
      { x: 0, z: 0, width: this.worldWidth, depth: thickness },
      { x: 0, z: this.worldHeight, width: this.worldWidth, depth: thickness },
      { x: 0, z: 0, width: thickness, depth: this.worldHeight },
      { x: this.worldWidth, z: 0, width: thickness, depth: this.worldHeight }
    ];
    
    borders.forEach((border, i) => {
      const box = BABYLON.MeshBuilder.CreateBox(
        `border-${i}`,
        { width: border.width, height: height, depth: border.depth },
        this.scene
      );
      box.position = new BABYLON.Vector3(
        border.x - this.worldWidth / 2,
        height / 2,
        border.z - this.worldHeight / 2
      );
      box.material = borderMaterial;
    });
  }
  
  private async createWorldMeshes() {
    this.world3DObjects.forEach(obj => {
      const mesh = this.createObjectMesh(obj);
      this.objectMeshes.set(obj.id, mesh);
    });
    
    await this.createForSaleSigns();
  }
  
  private async loadForSaleSignModel(): Promise<void> {
    try {
      console.log('Loading for sale sign model...');
      const result = await BABYLON.SceneLoader.ImportMeshAsync(
        '',
        '/attached_assets/',
        'modern_real_estate_sign_1762112319156.glb',
        this.scene
      );
      
      console.log('For sale sign model loaded successfully', result.meshes.length, 'meshes');
      
      // Create a parent for all meshes
      const modelParent = new BABYLON.Mesh(`for-sale-model-template`, this.scene);
      
      result.meshes.forEach((mesh, index) => {
        if (index === 0) return; // Skip root node
        mesh.parent = modelParent;
      });
      
      // Scale the model appropriately
      modelParent.scaling = new BABYLON.Vector3(15, 15, 15);
      
      // Hide the template
      modelParent.setEnabled(false);
      
      this.forSaleSignModel = modelParent;
    } catch (error) {
      console.error('Failed to load for sale sign model:', error);
      this.forSaleSignModel = null;
    }
  }
  
  private createForSaleSign(position: { x: number; z: number }, signId: string): BABYLON.Mesh {
    if (this.forSaleSignModel) {
      // Clone the loaded model
      const signClone = this.forSaleSignModel.clone(`${signId}`, null, false, true);
      if (signClone) {
        signClone.position = new BABYLON.Vector3(position.x, 0, position.z);
        signClone.setEnabled(true);
        return signClone;
      }
    }
    
    // Fallback to simple sign if model not loaded
    return this.createFallbackForSaleSign(position, signId);
  }
  
  private createFallbackForSaleSign(position: { x: number; z: number }, signId: string): BABYLON.Mesh {
    const signPost = BABYLON.MeshBuilder.CreateBox(
      `${signId}-post`,
      { width: 3, height: 30, depth: 3 },
      this.scene
    );
    signPost.position = new BABYLON.Vector3(position.x, 15, position.z);
    
    const postMaterial = new BABYLON.StandardMaterial(`${signId}-post-mat`, this.scene);
    postMaterial.diffuseColor = new BABYLON.Color3(0.4, 0.3, 0.2);
    signPost.material = postMaterial;
    
    const signBoard = BABYLON.MeshBuilder.CreateBox(
      `${signId}-board`,
      { width: 40, height: 25, depth: 2 },
      this.scene
    );
    signBoard.position = new BABYLON.Vector3(position.x, 30, position.z);
    
    const textTexture = new BABYLON.DynamicTexture(
      `${signId}-text`,
      { width: 512, height: 256 },
      this.scene
    );
    const ctx = textTexture.getContext() as any;
    ctx.fillStyle = '#F0E6D2';
    ctx.fillRect(0, 0, 512, 256);
    
    ctx.fillStyle = '#8B0000';
    ctx.font = 'bold 80px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FOR SALE', 256, 100);
    
    ctx.fillStyle = '#2F4F4F';
    ctx.font = '40px monospace';
    ctx.fillText('Coming Soon!', 256, 180);
    
    textTexture.update();
    
    const textMaterial = new BABYLON.StandardMaterial(`${signId}-text-mat`, this.scene);
    textMaterial.diffuseTexture = textTexture;
    textMaterial.emissiveColor = new BABYLON.Color3(0.1, 0.1, 0.08);
    signBoard.material = textMaterial;
    
    const signGroup = BABYLON.Mesh.CreateBox(`${signId}-group`, 1, this.scene);
    signGroup.isVisible = false;
    signPost.parent = signGroup;
    signBoard.parent = signGroup;
    
    return signGroup;
  }
  
  private async createForSaleSigns() {
    // Load the model once
    await this.loadForSaleSignModel();
    
    const buildings = this.world3DObjects.filter(obj => 
      obj.type === 'building' || obj.type === 'house'
    );
    
    const numSigns = Math.floor(buildings.length * 0.3);
    const selectedBuildings = buildings
      .sort(() => Math.random() - 0.5)
      .slice(0, numSigns);
    
    // Create signs by cloning the loaded model
    selectedBuildings.forEach((building, index) => {
      const signX = building.position.x - this.worldWidth / 2;
      const signZ = building.position.y - this.worldHeight / 2 - (building.depth || building.width) / 2 - 25;
      
      const sign = this.createForSaleSign(
        { x: signX, z: signZ },
        `for-sale-${index}`
      );
      
      this.forSaleSigns.push(sign);
    });
  }
  
  private createObjectMesh(obj: Pseudo3DObject): BABYLON.Mesh {
    let mesh: BABYLON.Mesh;
    const color = this.hexToRgb(obj.color);
    const babylonColor = new BABYLON.Color3(color.r, color.g, color.b);
    
    if (obj.type === 'crystal') {
      // Detailed crystal polyhedron
      mesh = BABYLON.MeshBuilder.CreatePolyhedron(
        obj.id,
        { type: 1, size: obj.width / 2 },
        this.scene
      );
      mesh.scaling.y = obj.height / obj.width;
      mesh.material = createCrystalMaterial(this.scene, babylonColor);
    } else if (obj.type === 'tower') {
      // Detailed brick tower
      mesh = createDetailedBuildingMesh(
        obj.id,
        obj.width,
        obj.height,
        obj.depth || obj.width,
        this.scene
      );
      mesh.material = createBrickMaterial(this.scene, babylonColor);
    } else if (obj.type === 'building' || obj.type === 'house') {
      // Detailed buildings with windows
      mesh = createDetailedBuildingMesh(
        obj.id,
        obj.width,
        obj.height,
        obj.depth || obj.width,
        this.scene
      );
      mesh.material = createWoodMaterial(this.scene, babylonColor);
    } else if (obj.type === 'jukebox') {
      // Jukebox with wood material
      mesh = BABYLON.MeshBuilder.CreateBox(
        obj.id,
        { width: obj.width, height: obj.height, depth: obj.depth || obj.width },
        this.scene
      );
      mesh.position.y = obj.height / 2;
      mesh.material = createWoodMaterial(this.scene, new BABYLON.Color3(0.2, 0.12, 0.08));
    } else {
      // Default objects
      mesh = BABYLON.MeshBuilder.CreateBox(
        obj.id,
        { width: obj.width, height: obj.height, depth: obj.depth || obj.width },
        this.scene
      );
      mesh.position.y = obj.height / 2;
      
      const defaultMat = new BABYLON.StandardMaterial(`${obj.id}-mat`, this.scene);
      defaultMat.diffuseColor = babylonColor;
      defaultMat.specularPower = 16;
      mesh.material = defaultMat;
    }
    
    mesh.position.x = obj.position.x - this.worldWidth / 2;
    mesh.position.z = obj.position.y - this.worldHeight / 2;
    
    return mesh;
  }
  
  private hexToRgb(hex: string): { r: number; g: number; b: number } {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result
      ? {
          r: parseInt(result[1], 16) / 255,
          g: parseInt(result[2], 16) / 255,
          b: parseInt(result[3], 16) / 255
        }
      : { r: 1, g: 1, b: 1 };
  }
  
  private updatePlayerMeshes() {
    const players = this.gameStateManager.getPlayers();
    const currentPlayerIds = new Set(Array.from(players.keys()));
    const currentPlayer = this.gameStateManager.getCurrentPlayer();
    const isFirstPerson = this.cameraController.getMode() === 'firstPerson';
    const deltaTime = this.engine.getDeltaTime() / 1000;
    
    // DEBUG: Log player count
    if (players.size > 0) {
      console.log(`🔍 updatePlayerMeshes: ${players.size} players, ${this.playerMeshes.size} meshes, ${this.animatedCharacters.size} characters`);
    }
    
    // Clean up disconnected players
    Array.from(this.playerMeshes.keys()).forEach(id => {
      if (!currentPlayerIds.has(id)) {
        const mesh = this.playerMeshes.get(id);
        if (mesh) {
          // Hide the mesh but don't dispose it - player might reconnect
          mesh.setEnabled(false);
          // Don't delete from playerMeshes - keep it cached
        }
        const animChar = this.animatedCharacters.get(id);
        if (animChar) {
          // Hide the character but DON'T dispose it
          // This preserves the FSM and loaded animations
          animChar.getMesh().setEnabled(false);
          // Don't delete from animatedCharacters - keep it cached for reconnection
        }
        // Clear velocity data since player is inactive
        this.playerVelocities.delete(id);
      }
    });
    
    players.forEach((player, id) => {
      const isVoidMonk = player.walletAddress === '0x0000000000000000000000000000000000000001';
      const color = this.hexToRgb(player.color);
      const babylonColor = new BABYLON.Color3(color.r, color.g, color.b);
      
      // DEBUG: Log each player
      console.log(`🔍 Processing player: ${id}, isVoidMonk: ${isVoidMonk}, hasAnimChar: ${this.animatedCharacters.has(id)}`);
      
      if (isVoidMonk) {
        // Void Monk uses simple sphere mesh
        let mesh = this.playerMeshes.get(id);
        if (!mesh) {
          mesh = createVoidMonkMesh(id, this.scene);
          
          const coreMat = createPlayerMaterial(this.scene, babylonColor, true);
          const auraMat = createPlayerMaterial(this.scene, babylonColor, true);
          auraMat.alpha = 0.3;
          auraMat.transparencyMode = BABYLON.Material.MATERIAL_ALPHABLEND;
          
          const meshChildren = mesh.getChildren();
          meshChildren.forEach((child, idx) => {
            if (child instanceof BABYLON.Mesh) {
              child.material = idx === 0 ? coreMat : auraMat;
            }
          });
          
          this.playerMeshes.set(id, mesh);
        }
        
        const worldX = player.position.x - this.worldWidth / 2;
        const worldZ = player.position.y - this.worldHeight / 2;
        
        mesh.position.x = worldX;
        mesh.position.y = 0;
        mesh.position.z = worldZ;
        
        const isCurrentPlayer = currentPlayer && player.id === currentPlayer.id;
        mesh.setEnabled(!(isFirstPerson && isCurrentPlayer));
        
      } else {
        // Regular players use animated GLB characters
        let animChar = this.animatedCharacters.get(id);
        
        if (!animChar) {
          // Create new animated character
          console.log(`🎮 Creating new animated character for player: ${id}`);
          animChar = new AnimatedCharacter(id, this.scene, babylonColor);
          this.animatedCharacters.set(id, animChar);
          
          // CRITICAL FIX: Register the root mesh in playerMeshes so update loop can find it!
          const mesh = animChar.getMesh();
          this.playerMeshes.set(id, mesh);
          console.log(`✅ Registered character mesh for ${id} in playerMeshes map`);
          
          // Load GLB models asynchronously (will replace fallback mesh when done)
          const char = animChar;
          animChar.load().then(() => {
            console.log(`✅ Animated character GLB models loaded successfully for player: ${id}`);
            char.setColor(babylonColor);
          }).catch((error) => {
            console.error(`❌ Failed to load animated character GLB models for player: ${id}`, error);
          });
        } else {
          // Character already exists - just ensure it's positioned correctly
          const mesh = animChar.getMesh();
          
          // CRITICAL: Always ensure the character is enabled and visible
          if (!mesh.isEnabled()) {
            console.log(`⚠️ Character ${id} was disabled - re-enabling...`);
            mesh.setEnabled(true);
          }
          
          // Color update (GLB models or fallback)
          animChar.setColor(babylonColor);
        }
        
        const mesh = animChar.getMesh();
        
        // Only update if character has loaded (has children or is fallback)
        // If not loaded yet, meshes will be positioned next frame
        const worldX = player.position.x - this.worldWidth / 2;
        const worldZ = player.position.y - this.worldHeight / 2;
        
        mesh.position.x = worldX;
        mesh.position.y = 0;
        mesh.position.z = worldZ;
        
        // Calculate velocity for animation
        const velocityData = this.playerVelocities.get(id);
        if (velocityData) {
          const dt = Date.now() - velocityData.time;
          if (dt > 0) {
            const dx = player.position.x - velocityData.prev.x;
            const dy = player.position.y - velocityData.prev.y;
            const velocity = new BABYLON.Vector2(dx / dt * 1000, dy / dt * 1000);
            const speed = velocity.length();
            
            // Debug velocity calculation - ALWAYS LOG to verify code is running
            console.log(`🏃 Player ${id} velocity: dx=${dx.toFixed(2)}, dy=${dy.toFixed(2)}, dt=${dt}ms, speed=${speed.toFixed(2)}`);
            
            animChar.updateFromVelocity(velocity);
            
            // Rotate character to face movement direction
            if (Math.abs(dx) > 0.1 || Math.abs(dy) > 0.1) {
              const angle = Math.atan2(dx, dy);
              mesh.rotation.y = angle;
            }
          }
        }
        
        // Store current position for next velocity calculation (CRITICAL: Create a copy!)
        this.playerVelocities.set(id, {
          prev: { x: player.position.x, y: player.position.y },
          time: Date.now()
        });
        
        // Hide current player's mesh in first-person mode
        const isCurrentPlayer = currentPlayer && player.id === currentPlayer.id;
        mesh.setEnabled(!(isFirstPerson && isCurrentPlayer));
        
        // Keep reference in playerMeshes for compatibility
        if (!this.playerMeshes.has(id)) {
          this.playerMeshes.set(id, mesh);
        }
      }
    });
  }
  
  updateGameState(players: GamePlayer[], currentPlayer: GamePlayer | null) {
    this.gameStateManager.updatePlayers(players, currentPlayer);
  }
  
  updatePlayerPosition(playerId: string, position: { x: number; y: number }) {
    this.gameStateManager.updatePlayerPosition(playerId, position);
  }
  
  render() {
    const currentPlayer = this.gameStateManager.getCurrentPlayer();
    const deltaTime = this.engine.getDeltaTime() / 1000; // Convert to seconds
    
    // Update player movement towards target
    if (currentPlayer && this.targetPosition) {
      const dx = this.targetPosition.x - currentPlayer.position.x;
      const dy = this.targetPosition.y - currentPlayer.position.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      
      if (distance > 2) { // Movement threshold
        const speed = PLAYER.MOVEMENT_SPEED * 100 * deltaTime; // Scale to pixels per second
        const moveDistance = Math.min(speed, distance);
        
        const newX = currentPlayer.position.x + (dx / distance) * moveDistance;
        const newY = currentPlayer.position.y + (dy / distance) * moveDistance;
        
        const newPosition = { x: newX, y: newY };
        
        // Check collision before applying movement (same as keyboard controls)
        if (!this.checkWorldObjectCollision(newPosition)) {
          this.gameStateManager.updatePlayerPosition(currentPlayer.id, newPosition);
          
          // Throttle position updates to prevent flooding server (same as keyboard movement)
          const now = Date.now();
          if (this.onPositionChange && now - this.lastPositionUpdate >= this.POSITION_UPDATE_THROTTLE) {
            this.onPositionChange(newPosition);
            this.lastPositionUpdate = now;
          }
        } else {
          // Collision detected - stop moving
          this.targetPosition = null;
        }
      } else {
        // Reached target
        this.targetPosition = null;
      }
    }
    
    // Update camera with smooth following or free mode
    if (currentPlayer) {
      const targetX = currentPlayer.position.x - this.worldWidth / 2;
      const targetZ = currentPlayer.position.y - this.worldHeight / 2;
      const targetPosition = new BABYLON.Vector3(targetX, 0, targetZ);
      
      // Calculate player speed for camera head bobble effect
      const velocityData = this.playerVelocities.get(currentPlayer.walletAddress);
      let playerSpeed = 0;
      if (velocityData) {
        const dt = Date.now() - velocityData.time;
        if (dt > 0 && dt < 200) {
          const dx = currentPlayer.position.x - velocityData.prev.x;
          const dy = currentPlayer.position.y - velocityData.prev.y;
          const velocity = new BABYLON.Vector2(dx / dt * 1000, dy / dt * 1000);
          playerSpeed = velocity.length(); // Speed in units/second
        }
      }
      
      this.cameraController.update(targetPosition, deltaTime, playerSpeed);
    }
    
    this.updatePlayerMeshes();
    this.updateEffects();
    
    // Update sky system with camera position for infinite distance effect
    if (this.skySystem) {
      this.skySystem.updateCameraPosition(this.camera.position);
    }
    
    this.scene.render();
  }
  
  setOnPositionChange(callback: (position: Position) => void) {
    this.onPositionChange = callback;
  }
  
  private updateEffects() {
    const now = Date.now();
    
    // Update and remove finished ring blasts
    this.activeRingBlasts = this.activeRingBlasts.filter(ringBlast => {
      const elapsed = now - ringBlast.startTime;
      const progress = elapsed / ringBlast.duration;
      
      if (progress >= 1.0) {
        // Ring blast finished - remove it
        ringBlast.mesh.dispose();
        return false;
      }
      
      // Update ring blast appearance
      const currentRadius = ringBlast.maxRadius * progress;
      const alpha = 1.0 - progress;
      
      // Update scale to expand the ring
      const scale = currentRadius / 10; // Base size is 10
      ringBlast.mesh.scaling = new BABYLON.Vector3(scale, 1, scale);
      
      // Update alpha for fade out
      if (ringBlast.mesh.material instanceof BABYLON.StandardMaterial) {
        ringBlast.mesh.material.alpha = alpha * 0.8;
      }
      
      return true;
    });
  }
  
  private create3DRingBlast(position: Position): BABYLON.Mesh {
    // Create a torus (donut shape) for the ring blast
    const ring = BABYLON.MeshBuilder.CreateTorus(
      `ringblast_${Date.now()}`,
      {
        diameter: 20,
        thickness: 2,
        tessellation: 32
      },
      this.scene
    );
    
    // Position the ring at ground level
    const worldX = position.x - this.worldWidth / 2;
    const worldZ = position.y - this.worldHeight / 2;
    ring.position = new BABYLON.Vector3(worldX, 2, worldZ); // Slightly above ground
    ring.rotation.x = Math.PI / 2; // Lay flat on the ground
    
    // Create glowing cyan material
    const ringMaterial = new BABYLON.StandardMaterial(`ringblast_mat_${Date.now()}`, this.scene);
    ringMaterial.diffuseColor = new BABYLON.Color3(0, 0.67, 1); // Cyan
    ringMaterial.emissiveColor = new BABYLON.Color3(0, 0.67, 1); // Self-illuminated
    ringMaterial.alpha = 0.8;
    ringMaterial.transparencyMode = BABYLON.Material.MATERIAL_ALPHABLEND;
    ring.material = ringMaterial;
    
    return ring;
  }
  
  startWalkingSound() {
    this.audioPlayer.startWalkingSound();
  }
  
  stopWalkingSound() {
    this.audioPlayer.stopWalkingSound();
  }
  
  onPlayerMove() {
    this.audioPlayer.onPlayerMove();
  }
  
  checkJukeboxCollision(position: Position): boolean {
    const jukebox = this.world3DObjects.find(obj => obj.id === 'jukebox');
    if (!jukebox) return false;
    
    return position.x >= jukebox.position.x - jukebox.width / 2 &&
           position.x <= jukebox.position.x + jukebox.width / 2 &&
           position.y >= jukebox.position.y - jukebox.height / 2 &&
           position.y <= jukebox.position.y + jukebox.height / 2;
  }
  
  checkHouseCollision(position: Position): boolean {
    return this.getNearbyHouse(position) !== null;
  }
  
  getNearbyHouse(position: Position): Pseudo3DObject | null {
    const interactionRange = 60;
    
    for (const obj of this.world3DObjects) {
      if (obj.type === 'house') {
        const dx = position.x - obj.position.x;
        const dy = position.y - obj.position.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance <= interactionRange) {
          return obj;
        }
      }
    }
    
    return null;
  }
  
  getNearbyBuilding(position: Position): Pseudo3DObject | null {
    const interactionRange = 80; // Larger range for buildings
    
    for (const obj of this.world3DObjects) {
      // Check all building types including crystals, towers, monuments
      if (obj.type === 'building' || obj.type === 'crystal' || obj.type === 'tower' || obj.type === 'monument') {
        const dx = position.x - obj.position.x;
        const dy = position.y - obj.position.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance <= interactionRange) {
          return obj;
        }
      }
    }
    
    return null;
  }
  
  setCurrentPlayerId(playerId: string | null) {
  }
  
  checkWorldObjectCollision(newPos: Position, playerSize: number = 24): boolean {
    const playerHalfSize = playerSize / 2;
    
    for (const obj of this.world3DObjects) {
      if (this.isObjectWalkable(obj)) {
        continue;
      }
      
      const objHalfWidth = obj.width / 2;
      const objHalfDepth = (obj.depth || obj.width) / 2;
      
      const playerLeft = newPos.x - playerHalfSize;
      const playerRight = newPos.x + playerHalfSize;
      const playerTop = newPos.y - playerHalfSize;
      const playerBottom = newPos.y + playerHalfSize;
      
      const objLeft = obj.position.x - objHalfWidth;
      const objRight = obj.position.x + objHalfWidth;
      const objTop = obj.position.y - objHalfDepth;
      const objBottom = obj.position.y + objHalfDepth;
      
      if (playerLeft < objRight && playerRight > objLeft &&
          playerTop < objBottom && playerBottom > objTop) {
        return true;
      }
    }
    
    return false;
  }
  
  private isObjectWalkable(obj: Pseudo3DObject): boolean {
    switch (obj.type) {
      case 'platform':
      case 'house':
        return true;
      case 'building':
      case 'tower':
      case 'crystal':
      case 'monument':
      case 'jukebox':
        return false;
      default:
        return false;
    }
  }
  
  setJukeboxModalListener(listener: (visible: boolean) => void) {
    this.jukeboxModalListener = listener;
  }
  
  showJukeboxModal() {
    this.jukeboxModalVisible = true;
    this.jukeboxModalListener?.(true);
  }
  
  hideJukeboxModal() {
    this.jukeboxModalVisible = false;
    this.jukeboxModalListener?.(false);
  }
  
  isJukeboxModalVisible(): boolean {
    return this.jukeboxModalVisible;
  }
  
  toggleJukeboxModal() {
    this.jukeboxModalVisible = !this.jukeboxModalVisible;
    this.jukeboxModalListener?.(this.jukeboxModalVisible);
  }
  
  checkPathwayCollision(position: Position): boolean {
    const pathwayX = 2000;
    const pathwayY = 1000;
    const pathwayWidth = 100;
    const pathwayHeight = 200;
    
    return position.x >= pathwayX - pathwayWidth / 2 &&
           position.x <= pathwayX + pathwayWidth / 2 &&
           position.y >= pathwayY - pathwayHeight / 2 &&
           position.y <= pathwayY + pathwayHeight / 2;
  }
  
  startRenderLoop() {
    this.engine.runRenderLoop(() => {
      this.render();
    });
  }
  
  stopRenderLoop() {
    this.engine.stopRenderLoop();
  }
  
  triggerRingBlast(position: Position, walletAddress?: string) {
    // Trigger audio and collision detection via EffectManager
    this.effectManager.triggerRingBlast(
      position,
      walletAddress,
      this.world3DObjects,
      this.gameStateManager.getPlayers()
    );
    
    // Create 3D visual effect
    const ringMesh = this.create3DRingBlast(position);
    this.activeRingBlasts.push({
      id: ringMesh.name,
      mesh: ringMesh,
      startTime: Date.now(),
      duration: 1500,
      maxRadius: 120,
      position
    });
    
    // Check for crystal collision and trigger glow
    this.checkCrystalCollisionAndGlow(position);
  }
  
  triggerJump(playerId: string) {
    const animChar = this.animatedCharacters.get(playerId);
    if (animChar) {
      console.log(`🦘 Triggering jump for player: ${playerId}`);
      animChar.jump();
    } else {
      console.warn(`⚠️ Cannot trigger jump - AnimatedCharacter not found for player: ${playerId}`);
      console.warn(`   Available character IDs:`, Array.from(this.animatedCharacters.keys()));
    }
  }
  
  handleNetworkRingBlast(position: Position, walletAddress?: string) {
    // Trigger audio and collision detection via EffectManager
    this.effectManager.handleNetworkRingBlast(
      position,
      this.gameStateManager.getPlayers(),
      walletAddress,
      this.world3DObjects
    );
    
    // Create 3D visual effect
    const ringMesh = this.create3DRingBlast(position);
    this.activeRingBlasts.push({
      id: ringMesh.name,
      mesh: ringMesh,
      startTime: Date.now(),
      duration: 1500,
      maxRadius: 120,
      position
    });
    
    // Check for crystal collision and trigger glow
    this.checkCrystalCollisionAndGlow(position);
  }
  
  private checkCrystalCollisionAndGlow(ringPosition: Position) {
    const CRYSTAL_DETECTION_DISTANCE = 150;
    
    this.world3DObjects.forEach(obj => {
      if (obj.type !== 'crystal') return;
      
      const distance = Math.sqrt(
        Math.pow(ringPosition.x - obj.position.x, 2) +
        Math.pow(ringPosition.y - obj.position.y, 2)
      );
      
      if (distance <= CRYSTAL_DETECTION_DISTANCE) {
        this.triggerCrystalGlow(obj.id);
      }
    });
  }
  
  private triggerCrystalGlow(crystalId: string) {
    const crystalMesh = this.objectMeshes.get(crystalId);
    if (!crystalMesh || !(crystalMesh.material instanceof BABYLON.StandardMaterial)) return;
    
    // Boost emissive intensity for glow effect
    const originalEmissive = crystalMesh.material.emissiveColor.clone();
    const glowEmissive = originalEmissive.scale(3);
    crystalMesh.material.emissiveColor = glowEmissive;
    
    // Restore original emissive after 2 seconds
    setTimeout(() => {
      if (crystalMesh.material instanceof BABYLON.StandardMaterial) {
        crystalMesh.material.emissiveColor = originalEmissive;
      }
    }, 2000);
  }
  
  getPlayerAtScreenPosition(screenX: number, screenY: number): GamePlayer | null {
    const pickResult = this.scene.pick(screenX, screenY, (mesh) => {
      return mesh.name.startsWith('player-');
    });
    
    if (pickResult.hit && pickResult.pickedMesh) {
      const meshName = pickResult.pickedMesh.name;
      if (meshName.startsWith('player-')) {
        const playerId = meshName.replace('player-', '');
        const player = this.gameStateManager.getPlayers().get(playerId);
        if (player) {
          return player;
        }
      }
    }
    
    const players = Array.from(this.gameStateManager.getPlayers().values());
    const tolerance = 30;
    
    for (const player of players) {
      const mesh = this.playerMeshes.get(player.id);
      if (!mesh) continue;
      
      const screenPos = BABYLON.Vector3.Project(
        mesh.position,
        BABYLON.Matrix.Identity(),
        this.scene.getTransformMatrix(),
        this.camera.viewport.toGlobal(
          this.engine.getRenderWidth(),
          this.engine.getRenderHeight()
        )
      );
      
      const distance = Math.sqrt(
        Math.pow(screenPos.x - screenX, 2) + 
        Math.pow(screenPos.y - screenY, 2)
      );
      
      if (distance <= tolerance) {
        return player;
      }
    }
    
    return null;
  }
  
  getBuildingAtScreenPosition(screenX: number, screenY: number): Pseudo3DObject | null {
    const pickResult = this.scene.pick(screenX, screenY, (mesh) => {
      return this.world3DObjects.some(obj => obj.id === mesh.name);
    });
    
    if (pickResult.hit && pickResult.pickedMesh) {
      const meshName = pickResult.pickedMesh.name;
      const building = this.world3DObjects.find(obj => obj.id === meshName);
      if (building) {
        return building;
      }
    }
    
    const ray = this.scene.createPickingRay(screenX, screenY, BABYLON.Matrix.Identity(), this.camera);
    
    for (const obj of this.world3DObjects) {
      const mesh = this.objectMeshes.get(obj.id);
      if (!mesh) continue;
      
      const pickInfo = ray.intersectsMesh(mesh);
      if (pickInfo.hit) {
        return obj;
      }
    }
    
    const tolerance = 50;
    
    for (const obj of this.world3DObjects) {
      const mesh = this.objectMeshes.get(obj.id);
      if (!mesh) continue;
      
      const screenPos = BABYLON.Vector3.Project(
        mesh.position,
        BABYLON.Matrix.Identity(),
        this.scene.getTransformMatrix(),
        this.camera.viewport.toGlobal(
          this.engine.getRenderWidth(),
          this.engine.getRenderHeight()
        )
      );
      
      const distance = Math.sqrt(
        Math.pow(screenPos.x - screenX, 2) + 
        Math.pow(screenPos.y - screenY, 2)
      );
      
      if (distance <= tolerance) {
        return obj;
      }
    }
    
    return null;
  }
  
  triggerTipAnimation(fromPlayer: string, toPlayer: string, amount: string, position: Position) {
    this.effectManager.triggerTipAnimation(fromPlayer, toPlayer, amount, position);
  }
  
  handleJukeboxSongStart(songData: any) {
    console.log('🎵 BabylonGameEngine: Jukebox song started globally');
    this.audioPlayer.startJukeboxSong(songData);
  }
  
  handleJukeboxSongEnd(songData: any) {
    console.log('🎵 BabylonGameEngine: Jukebox song ended globally');
    this.audioPlayer.stopJukeboxSong();
  }
  
  handleJukeboxQueueUpdate(queueData: any) {
    console.log('🎵 BabylonGameEngine: Jukebox queue updated globally', queueData);
  }
  
  getHouseObjects(): Pseudo3DObject[] {
    return this.world3DObjects.filter(obj => obj.type === 'house');
  }
  
  updateHouseMetadata(houseSlot: number, accountId: string | null, ownerName: string | null) {
    const house = this.world3DObjects.find(
      obj => obj.type === 'house' && obj.metadata?.houseSlot === houseSlot
    );
    if (house && house.metadata) {
      house.metadata.accountId = accountId;
      house.metadata.ownerName = ownerName;
    }
  }
  
  // Camera control methods
  toggleCameraMode() {
    this.cameraController.toggleMode();
  }
  
  toggleFirstPersonMode() {
    this.cameraController.toggleFirstPerson();
  }
  
  getCameraMode(): CameraMode {
    return this.cameraController.getMode();
  }
  
  getCameraAlpha(): number {
    return this.camera.alpha;
  }
  
  onCameraModeChange(callback: (mode: CameraMode) => void) {
    this.cameraController.onModeChange(callback);
  }

  // Settings methods
  setMouseSensitivity(sensitivity: number) {
    this.cameraController.setMouseSensitivity(sensitivity);
  }

  setFOV(fov: number) {
    // Convert FOV to Babylon.js field of view (in radians)
    this.camera.fov = (fov * Math.PI) / 180;
  }

  setMasterVolume(volume: number) {
    this.audioPlayer.setMasterVolume(volume);
  }

  setSFXVolume(volume: number) {
    this.audioPlayer.setSFXVolume(volume);
  }
  
  destroy() {
    this.stopRenderLoop();
    this.audioPlayer.destroy();
    this.effectManager.destroy();
    this.cameraController.dispose();
    
    // Dispose sky system
    if (this.skySystem) {
      this.skySystem.dispose();
      this.skySystem = null;
    }
    
    // Dispose city generator (removes animation observers and meshes)
    if (this.cityGenerator) {
      this.cityGenerator.dispose();
    }
    
    // Dispose weather system (removes animation observers and particles)
    if (this.weatherSystem) {
      this.weatherSystem.dispose();
    }
    
    this.playerMeshes.forEach(mesh => mesh.dispose());
    this.objectMeshes.forEach(mesh => mesh.dispose());
    this.ringBlastMeshes.forEach(mesh => mesh.dispose());
    this.tipAnimationMeshes.forEach(mesh => mesh.dispose());
    this.forSaleSigns.forEach(sign => sign.dispose());
    this.activeRingBlasts.forEach(ringBlast => ringBlast.mesh.dispose());
    
    this.scene.dispose();
    this.engine.dispose();
  }
}
