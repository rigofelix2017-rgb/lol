import * as BABYLON from '@babylonjs/core';
import { AudioPlayer } from './audio-player';
import { GameStateManager } from './game-state-manager';
import { EffectManager } from './effect-manager';
import { PLAYER } from '@shared/constants';
import type { GamePlayer, Position } from './game';
import type { Pseudo3DObject } from './object-3d-renderer';

export class BabylonGameEngine {
  private canvas: HTMLCanvasElement;
  private engine: BABYLON.Engine;
  private scene: BABYLON.Scene;
  private camera: BABYLON.ArcRotateCamera;
  private animationId: number | null = null;
  
  private audioPlayer: AudioPlayer;
  private gameStateManager: GameStateManager;
  private effectManager: EffectManager;
  
  private world3DObjects: Pseudo3DObject[] = [];
  private objectMeshes: Map<string, BABYLON.Mesh> = new Map();
  private playerMeshes: Map<string, BABYLON.Mesh> = new Map();
  
  private readonly worldWidth = 2000;
  private readonly worldHeight = 2000;
  
  private jukeboxModalVisible = false;
  private jukeboxModalListener: ((visible: boolean) => void) | null = null;
  
  private ringBlastMeshes: Map<string, BABYLON.Mesh> = new Map();
  private tipAnimationMeshes: Map<string, BABYLON.Mesh> = new Map();
  
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    
    this.engine = new BABYLON.Engine(canvas, true, {
      preserveDrawingBuffer: true,
      stencil: true
    });
    
    this.scene = new BABYLON.Scene(this.engine);
    this.scene.clearColor = new BABYLON.Color4(0.13, 0.55, 0.13, 1); // Green grass background
    
    this.camera = new BABYLON.ArcRotateCamera(
      'camera',
      Math.PI / 4, // Alpha: horizontal rotation (45 degrees)
      Math.PI / 3, // Beta: vertical rotation (60 degrees for isometric-like view)
      800, // Radius: distance from target
      new BABYLON.Vector3(0, 0, 0), // Target position
      this.scene
    );
    this.camera.lowerRadiusLimit = 400;
    this.camera.upperRadiusLimit = 1200;
    this.camera.lowerBetaLimit = Math.PI / 6;
    this.camera.upperBetaLimit = Math.PI / 2.5;
    
    const light = new BABYLON.HemisphericLight(
      'light',
      new BABYLON.Vector3(1, 1, 1),
      this.scene
    );
    light.intensity = 1.2;
    
    const dirLight = new BABYLON.DirectionalLight(
      'dirLight',
      new BABYLON.Vector3(-1, -2, -1),
      this.scene
    );
    dirLight.intensity = 0.5;
    
    this.audioPlayer = new AudioPlayer();
    this.gameStateManager = new GameStateManager();
    this.effectManager = new EffectManager();
    
    this.setupEffectCallbacks();
    this.initialize3DObjects();
    this.createWorldMeshes();
    this.createGround();
    this.createWorldBorder();
    
    window.addEventListener('resize', () => {
      this.engine.resize();
    });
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
    const ground = BABYLON.MeshBuilder.CreateGround(
      'ground',
      { width: this.worldWidth, height: this.worldHeight },
      this.scene
    );
    ground.position.y = 0;
    
    const groundMaterial = new BABYLON.StandardMaterial('groundMat', this.scene);
    groundMaterial.diffuseColor = new BABYLON.Color3(0.13, 0.55, 0.13);
    groundMaterial.specularColor = new BABYLON.Color3(0, 0, 0);
    ground.material = groundMaterial;
    ground.receiveShadows = true;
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
  
  private createWorldMeshes() {
    this.world3DObjects.forEach(obj => {
      const mesh = this.createObjectMesh(obj);
      this.objectMeshes.set(obj.id, mesh);
    });
  }
  
  private createObjectMesh(obj: Pseudo3DObject): BABYLON.Mesh {
    let mesh: BABYLON.Mesh;
    
    if (obj.type === 'crystal') {
      mesh = BABYLON.MeshBuilder.CreatePolyhedron(
        obj.id,
        { type: 1, size: obj.width / 2 },
        this.scene
      );
      mesh.scaling.y = obj.height / obj.width;
    } else if (obj.type === 'jukebox') {
      mesh = BABYLON.MeshBuilder.CreateBox(
        obj.id,
        { width: obj.width, height: obj.height, depth: obj.depth },
        this.scene
      );
      mesh.position.y = obj.height / 2;
    } else {
      mesh = BABYLON.MeshBuilder.CreateBox(
        obj.id,
        { width: obj.width, height: obj.height, depth: obj.depth },
        this.scene
      );
      mesh.position.y = obj.height / 2;
    }
    
    mesh.position.x = obj.position.x - this.worldWidth / 2;
    mesh.position.z = obj.position.y - this.worldHeight / 2;
    
    const material = new BABYLON.StandardMaterial(`${obj.id}-mat`, this.scene);
    const color = this.hexToRgb(obj.color);
    material.diffuseColor = new BABYLON.Color3(color.r, color.g, color.b);
    
    if (obj.type === 'crystal') {
      material.emissiveColor = new BABYLON.Color3(color.r * 0.3, color.g * 0.3, color.b * 0.3);
      material.alpha = 0.8;
    }
    
    mesh.material = material;
    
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
    
    Array.from(this.playerMeshes.keys()).forEach(id => {
      if (!currentPlayerIds.has(id)) {
        const mesh = this.playerMeshes.get(id);
        if (mesh) {
          mesh.dispose();
          this.playerMeshes.delete(id);
        }
      }
    });
    
    players.forEach((player, id) => {
      let mesh = this.playerMeshes.get(id);
      
      if (!mesh) {
        const isVoidMonk = player.walletAddress === '0x0000000000000000000000000000000000000001';
        
        if (isVoidMonk) {
          mesh = BABYLON.MeshBuilder.CreateSphere(
            `player-${id}`,
            { diameter: 24 },
            this.scene
          );
          
          const material = new BABYLON.StandardMaterial(`player-${id}-mat`, this.scene);
          const color = this.hexToRgb(player.color);
          material.diffuseColor = new BABYLON.Color3(color.r, color.g, color.b);
          material.emissiveColor = new BABYLON.Color3(color.r * 0.5, color.g * 0.5, color.b * 0.5);
          mesh.material = material;
        } else {
          mesh = BABYLON.MeshBuilder.CreateBox(
            `player-${id}`,
            { width: 24, height: 24, depth: 24 },
            this.scene
          );
          
          const material = new BABYLON.StandardMaterial(`player-${id}-mat`, this.scene);
          const color = this.hexToRgb(player.color);
          material.diffuseColor = new BABYLON.Color3(color.r, color.g, color.b);
          mesh.material = material;
        }
        
        this.playerMeshes.set(id, mesh);
      }
      
      mesh.position.x = player.position.x - this.worldWidth / 2;
      mesh.position.y = 12;
      mesh.position.z = player.position.y - this.worldHeight / 2;
    });
  }
  
  updateGameState(players: GamePlayer[], currentPlayer: GamePlayer | null) {
    this.gameStateManager.updatePlayers(players, currentPlayer);
    
    if (currentPlayer) {
      const targetX = currentPlayer.position.x - this.worldWidth / 2;
      const targetZ = currentPlayer.position.y - this.worldHeight / 2;
      
      this.camera.target = BABYLON.Vector3.Lerp(
        this.camera.target,
        new BABYLON.Vector3(targetX, 0, targetZ),
        0.1
      );
    }
  }
  
  render() {
    this.updatePlayerMeshes();
    this.updateEffects();
    this.scene.render();
  }
  
  private updateEffects() {
    // Effects are managed by EffectManager and drawn on 2D overlay
    // For 3D version, we'll skip ring blasts in 3D space for now
    // and rely on the 2D overlay system that already works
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
    this.effectManager.triggerRingBlast(
      position,
      walletAddress,
      this.world3DObjects,
      this.gameStateManager.getPlayers()
    );
  }
  
  handleNetworkRingBlast(position: Position, walletAddress?: string) {
    this.effectManager.handleNetworkRingBlast(
      position,
      this.gameStateManager.getPlayers(),
      walletAddress,
      this.world3DObjects
    );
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
  
  destroy() {
    this.stopRenderLoop();
    this.audioPlayer.destroy();
    this.effectManager.destroy();
    
    this.playerMeshes.forEach(mesh => mesh.dispose());
    this.objectMeshes.forEach(mesh => mesh.dispose());
    this.ringBlastMeshes.forEach(mesh => mesh.dispose());
    this.tipAnimationMeshes.forEach(mesh => mesh.dispose());
    
    this.scene.dispose();
    this.engine.dispose();
  }
}
