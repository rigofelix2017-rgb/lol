import * as BABYLON from '@babylonjs/core';
import type { Portal } from '@shared/schema';

interface PortalVisualization {
  portal: Portal;
  mesh: BABYLON.Mesh;
  particleSystem: BABYLON.ParticleSystem;
  light: BABYLON.PointLight;
  glowLayer?: BABYLON.Mesh;
  audioSource?: BABYLON.Sound;
}

export class PortalManager {
  private scene: BABYLON.Scene;
  private portals: Map<string, PortalVisualization> = new Map();
  private playerPosition: { x: number; y: number } = { x: 0, y: 0 };
  private nearestPortal: Portal | null = null;
  private onPortalProximity: ((portal: Portal | null) => void) | null = null;

  constructor(scene: BABYLON.Scene) {
    this.scene = scene;
  }

  async loadPortals(): Promise<void> {
    try {
      const response = await fetch('/api/portals');
      if (!response.ok) {
        console.error('Failed to fetch portals:', response.status);
        return;
      }

      const portals: Portal[] = await response.json();
      console.log(`🌀 Loaded ${portals.length} portals from server`);

      for (const portal of portals) {
        this.createPortalVisualization(portal);
      }
    } catch (error) {
      console.error('Error loading portals:', error);
    }
  }

  private createPortalVisualization(portal: Portal): void {
    const existingPortal = this.portals.get(portal.id);
    if (existingPortal) {
      return;
    }

    const worldX = portal.positionX;
    const worldZ = portal.positionY;
    const height = 30;

    // Create vortex ring mesh
    const vortexMesh = this.createVortexMesh(portal, worldX, worldZ, height);
    
    // Create particle system
    const particleSystem = this.createParticleSystem(portal, worldX, worldZ, height);
    
    // Create dynamic point light
    const light = new BABYLON.PointLight(
      `portalLight_${portal.id}`,
      new BABYLON.Vector3(worldX, height / 2, worldZ),
      this.scene
    );
    
    const color = this.hexToColor3(portal.glowColor);
    light.diffuse = color;
    light.specular = color;
    light.intensity = 2.0;
    light.range = portal.interactionRadius * 2;

    // Create glow layer (outer aura)
    const glowLayer = this.createGlowLayer(portal, worldX, worldZ, height);

    // Store visualization
    this.portals.set(portal.id, {
      portal,
      mesh: vortexMesh,
      particleSystem,
      light,
      glowLayer
    });

    console.log(`🌀 Portal "${portal.name}" created at (${worldX}, ${worldZ})`);
  }

  private createVortexMesh(portal: Portal, x: number, z: number, height: number): BABYLON.Mesh {
    // Create torus (ring) for vortex
    const torus = BABYLON.MeshBuilder.CreateTorus(
      `portalVortex_${portal.id}`,
      {
        diameter: 20,
        thickness: 2,
        tessellation: 32
      },
      this.scene
    );

    torus.position = new BABYLON.Vector3(x, height / 2, z);
    torus.rotation.x = Math.PI / 2; // Rotate to vertical orientation

    // Create emissive material
    const material = new BABYLON.StandardMaterial(`portalMaterial_${portal.id}`, this.scene);
    const color = this.hexToColor3(portal.particleColor);
    
    material.emissiveColor = color;
    material.diffuseColor = color;
    material.specularColor = new BABYLON.Color3(0, 0, 0);
    material.alpha = 0.8;
    
    torus.material = material;

    // Animate rotation
    this.scene.registerBeforeRender(() => {
      if (torus && !torus.isDisposed()) {
        torus.rotation.z += 0.01; // Spinning vortex effect
      }
    });

    return torus;
  }

  private createParticleSystem(portal: Portal, x: number, z: number, height: number): BABYLON.ParticleSystem {
    const particleSystem = new BABYLON.ParticleSystem(
      `portalParticles_${portal.id}`,
      2000,
      this.scene
    );

    // Particle texture (create a simple glowing circle)
    const texture = new BABYLON.Texture('https://assets.babylonjs.com/textures/flare.png', this.scene);
    particleSystem.particleTexture = texture;

    // Position
    particleSystem.emitter = new BABYLON.Vector3(x, height / 2, z);
    
    // Emit from a box around the vortex
    particleSystem.minEmitBox = new BABYLON.Vector3(-12, -12, -12);
    particleSystem.maxEmitBox = new BABYLON.Vector3(12, 12, 12);

    // Colors
    const color = this.hexToColor3(portal.particleColor);
    particleSystem.color1 = new BABYLON.Color4(color.r, color.g, color.b, 1.0);
    particleSystem.color2 = new BABYLON.Color4(color.r, color.g, color.b, 0.8);
    particleSystem.colorDead = new BABYLON.Color4(color.r, color.g, color.b, 0.0);

    // Size
    particleSystem.minSize = 0.5;
    particleSystem.maxSize = 2.0;

    // Lifetime
    particleSystem.minLifeTime = 1.0;
    particleSystem.maxLifeTime = 2.0;

    // Emission rate
    particleSystem.emitRate = 100;

    // Blend mode
    particleSystem.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;

    // Speed and direction (spiral into vortex)
    particleSystem.direction1 = new BABYLON.Vector3(-1, 0.5, -1);
    particleSystem.direction2 = new BABYLON.Vector3(1, 0.5, 1);
    particleSystem.minEmitPower = 1;
    particleSystem.maxEmitPower = 3;
    particleSystem.updateSpeed = 0.01;

    // Gravity effect (pull towards center)
    particleSystem.gravity = new BABYLON.Vector3(0, -2, 0);

    // Start the particle system
    particleSystem.start();

    return particleSystem;
  }

  private createGlowLayer(portal: Portal, x: number, z: number, height: number): BABYLON.Mesh {
    // Create outer glow sphere
    const glowSphere = BABYLON.MeshBuilder.CreateSphere(
      `portalGlow_${portal.id}`,
      {
        diameter: 25,
        segments: 16
      },
      this.scene
    );

    glowSphere.position = new BABYLON.Vector3(x, height / 2, z);

    // Create transparent glowing material
    const glowMaterial = new BABYLON.StandardMaterial(`portalGlowMat_${portal.id}`, this.scene);
    const color = this.hexToColor3(portal.glowColor);
    
    glowMaterial.emissiveColor = color;
    glowMaterial.diffuseColor = new BABYLON.Color3(0, 0, 0);
    glowMaterial.specularColor = new BABYLON.Color3(0, 0, 0);
    glowMaterial.alpha = 0.15;
    glowMaterial.alphaMode = BABYLON.Engine.ALPHA_ADD;

    glowSphere.material = glowMaterial;

    // Pulse animation
    let pulseTime = 0;
    this.scene.registerBeforeRender(() => {
      if (glowSphere && !glowSphere.isDisposed()) {
        pulseTime += 0.02;
        const scale = 1.0 + Math.sin(pulseTime) * 0.1;
        glowSphere.scaling = new BABYLON.Vector3(scale, scale, scale);
        
        // Fade alpha in and out
        if (glowMaterial) {
          glowMaterial.alpha = 0.15 + Math.sin(pulseTime * 1.5) * 0.05;
        }
      }
    });

    return glowSphere;
  }

  private hexToColor3(hex: string): BABYLON.Color3 {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    if (!result) return new BABYLON.Color3(0, 1, 1); // Default cyan
    
    return new BABYLON.Color3(
      parseInt(result[1], 16) / 255,
      parseInt(result[2], 16) / 255,
      parseInt(result[3], 16) / 255
    );
  }

  updatePlayerPosition(x: number, y: number): void {
    this.playerPosition = { x, y };
    this.checkPortalProximity();
  }

  private checkPortalProximity(): void {
    let nearestPortal: Portal | null = null;
    let nearestDistance = Infinity;

    Array.from(this.portals.values()).forEach(viz => {
      const portal = viz.portal;
      const dx = this.playerPosition.x - portal.positionX;
      const dy = this.playerPosition.y - portal.positionY;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance <= portal.interactionRadius && distance < nearestDistance) {
        nearestPortal = portal;
        nearestDistance = distance;
      }
    });

    // Only trigger callback if nearest portal changed
    if (nearestPortal?.id !== this.nearestPortal?.id) {
      this.nearestPortal = nearestPortal;
      if (this.onPortalProximity) {
        this.onPortalProximity(nearestPortal);
      }
    }

    // Update glow intensity based on proximity
    this.updateProximityEffects(nearestPortal, nearestDistance);
  }

  private updateProximityEffects(nearestPortal: Portal | null, distance: number): void {
    Array.from(this.portals.entries()).forEach(([portalId, viz]) => {
      const isNearest = nearestPortal?.id === portalId;
      
      if (isNearest && nearestPortal) {
        // Intensify effects as player approaches
        const proximityFactor = 1 - (distance / nearestPortal.interactionRadius);
        const intensity = 2.0 + proximityFactor * 3.0; // 2.0 to 5.0
        
        viz.light.intensity = intensity;
        
        // Increase particle emission rate
        viz.particleSystem.emitRate = 100 + proximityFactor * 200;
      } else {
        // Default state
        viz.light.intensity = 2.0;
        viz.particleSystem.emitRate = 100;
      }
    });
  }

  setPortalProximityCallback(callback: (portal: Portal | null) => void): void {
    this.onPortalProximity = callback;
  }

  getNearestPortal(): Portal | null {
    return this.nearestPortal;
  }

  async enterPortal(portalId: string): Promise<{ success: boolean; targetUrl?: string; error?: string }> {
    try {
      const response = await fetch(`/api/portals/${portalId}/use`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });

      if (!response.ok) {
        const error = await response.json();
        return { success: false, error: error.error || 'Failed to enter portal' };
      }

      const result = await response.json();
      return { 
        success: true, 
        targetUrl: result.portal.targetUrl 
      };
    } catch (error) {
      console.error('Error entering portal:', error);
      return { success: false, error: 'Network error' };
    }
  }

  dispose(): void {
    Array.from(this.portals.values()).forEach(viz => {
      viz.mesh.dispose();
      viz.particleSystem.dispose();
      viz.light.dispose();
      viz.glowLayer?.dispose();
      viz.audioSource?.dispose();
    });
    this.portals.clear();
  }
}
