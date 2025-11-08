import * as BABYLON from '@babylonjs/core';

export type CameraMode = 'follow' | 'free' | 'firstPerson';

interface CameraSettings {
  followDistance: number;
  followHeight: number;
  followAngle: number;
  firstPersonHeight: number;
  firstPersonDistance: number;
  smoothness: number;
  zoomSpeed: number;
  rotationSpeed: number;
}

export class CameraController {
  private camera: BABYLON.ArcRotateCamera;
  private scene: BABYLON.Scene;
  private canvas: HTMLCanvasElement;
  private mode: CameraMode = 'follow';
  
  private settings: CameraSettings = {
    followDistance: 150,  // Much closer for immersion!
    followHeight: 1.35,  // Tilted up to see the environment (closer to horizon)
    followAngle: Math.PI / 4,
    firstPersonHeight: Math.PI / 2.1,  // Eye level
    firstPersonDistance: 2,  // Very close for FPS feel
    smoothness: 0.12,
    zoomSpeed: 50,
    rotationSpeed: 0.005
  };

  // Mouse sensitivity multiplier (adjustable via settings)
  private mouseSensitivity = 1.0;
  
  private targetPosition: BABYLON.Vector3 = BABYLON.Vector3.Zero();
  private currentVelocity: BABYLON.Vector3 = BABYLON.Vector3.Zero();
  
  private isPointerDown = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  
  private userAlpha: number;
  private userBeta: number;
  private userRadius: number;
  
  private modeChangeCallbacks: Array<(mode: CameraMode) => void> = [];
  
  // Pointer lock for first-person mode
  private isPointerLocked = false;
  
  // Bound event handlers for proper cleanup
  private boundPointerDown: (event: PointerEvent) => void;
  private boundPointerMove: (event: PointerEvent) => void;
  private boundPointerUp: () => void;
  private boundWheel: (event: WheelEvent) => void;
  private boundPointerLockChange: () => void;
  private boundMouseMove: (event: MouseEvent) => void;
  
  // Head bobble for first-person immersion
  private bobbleTime = 0;
  private currentSpeed = 0;
  
  constructor(camera: BABYLON.ArcRotateCamera, scene: BABYLON.Scene, canvas: HTMLCanvasElement) {
    this.camera = camera;
    this.scene = scene;
    this.canvas = canvas;
    
    // Store initial camera settings for free mode
    this.userAlpha = camera.alpha;
    this.userBeta = camera.beta;
    this.userRadius = camera.radius;
    
    // Bind event handlers once for proper cleanup
    this.boundPointerDown = this.onPointerDown.bind(this);
    this.boundPointerMove = this.onPointerMove.bind(this);
    this.boundPointerUp = this.onPointerUp.bind(this);
    this.boundWheel = this.onWheel.bind(this);
    this.boundPointerLockChange = this.onPointerLockChange.bind(this);
    this.boundMouseMove = this.onMouseMove.bind(this);
    
    this.setupCameraControls();
    this.setupInputHandlers();
  }
  
  private setupCameraControls() {
    // Disable Babylon's default keyboard controls
    this.camera.inputs.removeByType('ArcRotateCameraKeyboardMoveInput');
    
    // Configure camera behavior
    this.camera.inertia = 0.7;
    this.camera.angularSensibilityX = 1000;
    this.camera.angularSensibilityY = 1000;
    this.camera.wheelPrecision = 20;
    this.camera.pinchPrecision = 50;
  }
  
  private setupInputHandlers() {
    // Mouse/touch controls for free camera mode
    this.canvas.addEventListener('pointerdown', this.boundPointerDown);
    this.canvas.addEventListener('pointermove', this.boundPointerMove);
    this.canvas.addEventListener('pointerup', this.boundPointerUp);
    this.canvas.addEventListener('wheel', this.boundWheel, { passive: false });
    
    // Pointer lock for first-person mode
    document.addEventListener('pointerlockchange', this.boundPointerLockChange);
    document.addEventListener('mousemove', this.boundMouseMove);
  }
  
  private onPointerDown(event: PointerEvent) {
    // In first-person mode, request pointer lock on click
    if (this.mode === 'firstPerson' && event.button === 0) {
      this.canvas.requestPointerLock();
      return;
    }
    
    // In other modes, use click-and-drag
    if (event.button === 0) {
      this.isPointerDown = true;
      this.lastPointerX = event.clientX;
      this.lastPointerY = event.clientY;
      this.canvas.style.cursor = 'grabbing';
    }
  }
  
  private onPointerMove(event: PointerEvent) {
    // Click-and-drag camera control for follow/free modes (not first-person)
    if (this.isPointerDown && !this.isPointerLocked) {
      const deltaX = event.clientX - this.lastPointerX;
      const deltaY = event.clientY - this.lastPointerY;
      
      // Fix inverted controls: subtract for correct direction
      this.userAlpha -= deltaX * this.settings.rotationSpeed * this.mouseSensitivity;
      this.userBeta -= deltaY * this.settings.rotationSpeed * this.mouseSensitivity;
      
      // Beta clamping: prevent looking through ground or too far up
      // Beta: 0=down, π/2=horizon, π=up
      // Range: 0.2 (can look down at ground) to 2.8 (can look up at sky)
      this.userBeta = Math.max(0.2, Math.min(2.8, this.userBeta));
      
      this.lastPointerX = event.clientX;
      this.lastPointerY = event.clientY;
    }
  }
  
  private onPointerUp() {
    this.isPointerDown = false;
    this.canvas.style.cursor = 'default';
  }
  
  private onMouseMove(event: MouseEvent) {
    // Pointer lock mouse movement for first-person mode (Minecraft-style)
    if (this.isPointerLocked && this.mode === 'firstPerson') {
      const deltaX = event.movementX;
      const deltaY = event.movementY;
      
      // Mouse sensitivity for pointer lock (adjustable via settings)
      const sensitivity = 0.002 * this.mouseSensitivity;
      
      // Fix inverted controls: subtract for correct direction
      this.userAlpha -= deltaX * sensitivity;
      this.userBeta -= deltaY * sensitivity;
      
      // Beta clamping: prevent looking through ground or too far up
      this.userBeta = Math.max(0.2, Math.min(2.8, this.userBeta));
    }
  }
  
  private onPointerLockChange() {
    this.isPointerLocked = document.pointerLockElement === this.canvas;
    
    // If user exits pointer lock while in first-person, they can click again to re-enable
    if (!this.isPointerLocked && this.mode === 'firstPerson') {
      this.canvas.style.cursor = 'default';
    }
  }
  
  private onWheel(event: WheelEvent) {
    if (this.mode === 'free') {
      event.preventDefault();
      
      const delta = event.deltaY > 0 ? this.settings.zoomSpeed : -this.settings.zoomSpeed;
      this.userRadius = Math.max(
        this.camera.lowerRadiusLimit || 200,
        Math.min(this.camera.upperRadiusLimit || 1500, this.userRadius + delta)
      );
    }
  }
  
  // Critically damped spring interpolation for smooth following
  private smoothDamp(
    current: BABYLON.Vector3,
    target: BABYLON.Vector3,
    currentVelocity: BABYLON.Vector3,
    smoothTime: number,
    deltaTime: number
  ): { position: BABYLON.Vector3; velocity: BABYLON.Vector3 } {
    const omega = 2.0 / smoothTime;
    const x = omega * deltaTime;
    const exp = 1.0 / (1.0 + x + 0.48 * x * x + 0.235 * x * x * x);
    
    const change = current.subtract(target);
    const temp = currentVelocity.add(change.scale(omega)).scale(deltaTime);
    
    const newVelocity = currentVelocity.subtract(temp.scale(omega)).scale(exp);
    const newPosition = target.add(change.add(temp).scale(exp));
    
    return { position: newPosition, velocity: newVelocity };
  }
  
  update(targetWorldPosition: BABYLON.Vector3 | null, deltaTime: number, playerSpeed?: number) {
    if (!targetWorldPosition) return;
    
    // Update current speed for head bobble effect
    if (playerSpeed !== undefined) {
      this.currentSpeed = playerSpeed;
    }
    
    if (this.mode === 'follow') {
      this.updateFollowMode(targetWorldPosition, deltaTime);
    } else if (this.mode === 'free') {
      this.updateFreeMode(targetWorldPosition, deltaTime);
    } else if (this.mode === 'firstPerson') {
      this.updateFirstPersonMode(targetWorldPosition, deltaTime);
    }
  }
  
  private updateFollowMode(targetWorldPosition: BABYLON.Vector3, deltaTime: number) {
    // Smooth camera target following with critically damped spring
    const smoothResult = this.smoothDamp(
      this.camera.target,
      targetWorldPosition,
      this.currentVelocity,
      this.settings.smoothness,
      deltaTime
    );
    
    this.camera.target = smoothResult.position;
    this.currentVelocity = smoothResult.velocity;
    
    // Use user-controlled angles (Minecraft-style third-person)
    this.camera.alpha = BABYLON.Scalar.Lerp(this.camera.alpha, this.userAlpha, 0.15);
    
    // Apply beta with clamping
    const targetBeta = BABYLON.Scalar.Lerp(this.camera.beta, this.userBeta, 0.15);
    this.camera.beta = Math.max(
      this.camera.lowerBetaLimit || 0.1,
      Math.min(this.camera.upperBetaLimit || 2.8, targetBeta)
    );
    
    this.camera.radius = BABYLON.Scalar.Lerp(
      this.camera.radius,
      this.settings.followDistance,
      0.1
    );
  }
  
  private updateFreeMode(targetWorldPosition: BABYLON.Vector3, deltaTime: number) {
    // In free mode, camera still targets the player but user controls angles
    const smoothResult = this.smoothDamp(
      this.camera.target,
      targetWorldPosition,
      this.currentVelocity,
      this.settings.smoothness,
      deltaTime
    );
    
    this.camera.target = smoothResult.position;
    this.currentVelocity = smoothResult.velocity;
    
    // Apply user-controlled camera angles
    this.camera.alpha = BABYLON.Scalar.Lerp(this.camera.alpha, this.userAlpha, 0.15);
    
    // Apply beta with lerp and FORCE clamp to hard limits
    const targetBeta = BABYLON.Scalar.Lerp(this.camera.beta, this.userBeta, 0.15);
    this.camera.beta = Math.max(
      this.camera.lowerBetaLimit || 0.1,
      Math.min(this.camera.upperBetaLimit || 1.87, targetBeta)
    );
    
    this.camera.radius = BABYLON.Scalar.Lerp(this.camera.radius, this.userRadius, 0.15);
  }
  
  private updateFirstPersonMode(targetWorldPosition: BABYLON.Vector3, deltaTime: number) {
    // Minecraft-style first-person: camera at eye level (24 units tall, eyes at ~22 units)
    const baseEyeHeight = 22; // Minecraft player eye level
    
    // Apply user rotation directly without any smoothing for instant FPS response
    this.camera.alpha = this.userAlpha;
    this.camera.beta = Math.max(
      this.camera.lowerBetaLimit || 0.1,
      Math.min(this.camera.upperBetaLimit || 1.87, this.userBeta)
    );
    
    // HEAD BOBBLE EFFECT - immersive walking/running animation
    let bobbleOffsetY = 0;
    let bobbleOffsetX = 0;
    
    if (this.currentSpeed > 0.1) {
      // Update bobble timer based on speed (faster movement = faster bobble)
      const bobbleSpeed = this.currentSpeed < 50 ? 8.0 : 12.0; // Walking vs running speed
      this.bobbleTime += deltaTime * bobbleSpeed;
      
      // Vertical bobble (sine wave for up/down motion)
      const bobbleIntensityY = this.currentSpeed < 50 ? 0.4 : 0.7; // Gentle walk vs energetic run
      bobbleOffsetY = Math.abs(Math.sin(this.bobbleTime)) * bobbleIntensityY;
      
      // Horizontal bobble (cosine wave for left/right sway)
      const bobbleIntensityX = this.currentSpeed < 50 ? 0.15 : 0.25;
      bobbleOffsetX = Math.cos(this.bobbleTime * 0.5) * bobbleIntensityX; // Half frequency for sway
    } else {
      // When stopped, gradually reset bobble timer
      this.bobbleTime *= 0.9;
    }
    
    // Set camera target with bobble offset
    this.camera.target.x = targetWorldPosition.x + bobbleOffsetX;
    this.camera.target.y = baseEyeHeight + bobbleOffsetY;
    this.camera.target.z = targetWorldPosition.z;
    
    // Very small radius for true first-person feel
    this.camera.radius = 0.1;
  }
  
  setMode(mode: CameraMode) {
    if (this.mode === mode) return;
    
    const previousMode = this.mode;
    this.mode = mode;
    
    // Exit pointer lock when leaving first-person mode
    if (previousMode === 'firstPerson' && this.isPointerLocked) {
      document.exitPointerLock();
    }
    
    if (mode === 'free') {
      // Entering free mode - store current camera state
      this.userAlpha = this.camera.alpha;
      this.userBeta = this.camera.beta;
      this.userRadius = this.camera.radius;
      this.canvas.style.cursor = 'default';
    } else if (mode === 'firstPerson') {
      // Entering first-person - keep current look direction
      this.userAlpha = this.camera.alpha;
      this.userBeta = this.camera.beta;
      this.userRadius = 0.001;
      // Request pointer lock immediately
      this.canvas.requestPointerLock();
    } else if (mode === 'follow') {
      // Entering follow mode - keep current look direction
      this.userAlpha = this.camera.alpha;
      this.userBeta = this.camera.beta;
      this.userRadius = this.settings.followDistance;
      this.isPointerDown = false;
      this.canvas.style.cursor = 'default';
    }
    
    // Notify callbacks
    this.modeChangeCallbacks.forEach(callback => callback(mode));
  }
  
  toggleMode() {
    // Cycle through: follow -> free -> firstPerson -> follow
    if (this.mode === 'follow') {
      this.setMode('free');
    } else if (this.mode === 'free') {
      this.setMode('firstPerson');
    } else {
      this.setMode('follow');
    }
  }
  
  toggleFirstPerson() {
    // V key: toggle between follow and first-person
    this.setMode(this.mode === 'firstPerson' ? 'follow' : 'firstPerson');
  }
  
  getMode(): CameraMode {
    return this.mode;
  }
  
  onModeChange(callback: (mode: CameraMode) => void) {
    this.modeChangeCallbacks.push(callback);
  }
  
  setFollowDistance(distance: number) {
    this.settings.followDistance = distance;
  }
  
  setFollowHeight(height: number) {
    this.settings.followHeight = height;
  }

  setMouseSensitivity(sensitivity: number) {
    this.mouseSensitivity = Math.max(0.1, Math.min(5.0, sensitivity));
  }
  
  dispose() {
    // Exit pointer lock if active
    if (this.isPointerLocked) {
      document.exitPointerLock();
    }
    
    this.canvas.removeEventListener('pointerdown', this.boundPointerDown);
    this.canvas.removeEventListener('pointermove', this.boundPointerMove);
    this.canvas.removeEventListener('pointerup', this.boundPointerUp);
    this.canvas.removeEventListener('wheel', this.boundWheel);
    document.removeEventListener('pointerlockchange', this.boundPointerLockChange);
    document.removeEventListener('mousemove', this.boundMouseMove);
    this.modeChangeCallbacks = [];
  }
}
