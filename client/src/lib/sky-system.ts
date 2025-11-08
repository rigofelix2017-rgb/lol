import * as BABYLON from '@babylonjs/core';

export interface SkyConfig {
  turbidity: number;         // Atmospheric haze/pollution (0-20, higher = more haze)
  rayleigh: number;          // Atmospheric scattering intensity (0-4)
  mieCoefficient: number;    // Particle scattering (0-0.1)
  mieDirectionalG: number;   // Scattering directionality (0-1)
  luminance: number;         // Overall brightness (0-1)
  inclination: number;       // Sun height (0-1, 0.5 = horizon)
  azimuth: number;           // Sun rotation (0-1)
  sunColor: BABYLON.Color3;  // Sun color tint
  skyColor: BABYLON.Color3;  // Sky base color
}

export class SkySystem {
  private scene: BABYLON.Scene;
  private skybox: BABYLON.Mesh | null = null;
  private skyMaterial: BABYLON.ShaderMaterial | null = null;
  private config: SkyConfig;

  constructor(scene: BABYLON.Scene) {
    this.scene = scene;
    
    // Cyberpunk dystopian sky configuration
    // Dark, polluted atmosphere with hints of neon colors
    this.config = {
      turbidity: 15,           // Heavy pollution/haze
      rayleigh: 1.2,           // Moderate atmospheric scattering
      mieCoefficient: 0.045,   // Strong particle scattering (smog)
      mieDirectionalG: 0.92,   // Forward scattering (haze effect)
      luminance: 0.35,         // Dim, overcast lighting
      inclination: 0.15,       // Sun low on horizon (perpetual dusk)
      azimuth: 0.25,           // Sun position
      sunColor: new BABYLON.Color3(1.0, 0.4, 0.3),   // Orange/pink polluted sun
      skyColor: new BABYLON.Color3(0.15, 0.1, 0.25)  // Deep purple/black base
    };
  }

  public initialize(): void {
    // Create large skybox dome
    this.skybox = BABYLON.MeshBuilder.CreateSphere(
      'skybox',
      { 
        diameter: 4000,      // Large enough to encompass the entire world
        segments: 32,
        sideOrientation: BABYLON.Mesh.BACKSIDE  // Render inside
      },
      this.scene
    );
    
    // Sky should not cast shadows or be affected by lights
    this.skybox.infiniteDistance = true;
    this.skybox.isPickable = false;
    this.skybox.renderingGroupId = 0;  // Render first (background)
    
    // Create procedural sky material
    this.createSkyMaterial();
  }

  private createSkyMaterial(): void {
    // Custom shader for cyberpunk atmospheric sky
    const vertexShader = `
      precision highp float;
      
      attribute vec3 position;
      uniform mat4 worldViewProjection;
      varying vec3 vPosition;
      
      void main(void) {
        vPosition = position;
        gl_Position = worldViewProjection * vec4(position, 1.0);
      }
    `;

    const fragmentShader = `
      precision highp float;
      
      varying vec3 vPosition;
      uniform vec3 sunDirection;
      uniform vec3 skyColor;
      uniform vec3 sunColor;
      uniform vec3 horizonColor;
      uniform vec3 groundColor;
      uniform float turbidity;
      uniform float rayleigh;
      uniform float mieCoefficient;
      uniform float luminance;
      uniform vec3 cameraPosition;
      
      const float pi = 3.141592653589793238462643383279502884197169;
      const vec3 up = vec3(0.0, 1.0, 0.0);
      
      // Rayleigh phase function
      float rayleighPhase(float cosTheta) {
        return (3.0 / (16.0 * pi)) * (1.0 + cosTheta * cosTheta);
      }
      
      // Mie phase function
      float miePhase(float cosTheta, float g) {
        float g2 = g * g;
        float num = (1.0 - g2) * (1.0 + cosTheta * cosTheta);
        float denom = pow(1.0 + g2 - 2.0 * g * cosTheta, 1.5);
        return (3.0 / (8.0 * pi)) * num / (2.0 + g2) / denom;
      }
      
      void main(void) {
        vec3 direction = normalize(vPosition);
        float altitude = direction.y;
        
        // Sun angle calculation
        float sunAngle = dot(direction, sunDirection);
        float cosTheta = sunAngle;
        
        // Base atmospheric scattering
        vec3 rayleighColor = skyColor * rayleighPhase(cosTheta) * rayleigh;
        vec3 mieColor = sunColor * miePhase(cosTheta, 0.92) * mieCoefficient;
        
        // Gradient from horizon to zenith
        float horizonBlend = smoothstep(-0.1, 0.3, altitude);
        vec3 horizonGradient = mix(horizonColor, skyColor, horizonBlend);
        
        // Add pollution haze near horizon
        float hazeIntensity = exp(-altitude * 2.0) * turbidity * 0.15;
        vec3 hazeColor = vec3(0.4, 0.3, 0.25); // Brown-orange smog
        
        // Combine atmospheric effects
        vec3 atmosphere = horizonGradient + rayleighColor + mieColor;
        atmosphere = mix(atmosphere, hazeColor, hazeIntensity);
        
        // Sun disc glow
        float sunDisc = smoothstep(0.9995, 0.9998, sunAngle);
        vec3 sunGlow = sunColor * sunDisc * 2.0;
        
        // Sun halo (bloom effect)
        float sunHalo = smoothstep(0.96, 0.9995, sunAngle);
        vec3 haloGlow = sunColor * sunHalo * 0.6;
        
        // Add cyberpunk color tinting
        vec3 cyberpunkTint = vec3(0.9, 0.7, 1.2); // Purple/magenta shift
        atmosphere *= cyberpunkTint;
        
        // Ground/below horizon darkening
        if (altitude < 0.0) {
          float groundBlend = smoothstep(0.0, -0.3, altitude);
          atmosphere = mix(atmosphere, groundColor, groundBlend);
        }
        
        // Combine all elements
        vec3 finalColor = atmosphere + sunGlow + haloGlow;
        
        // Apply luminance adjustment
        finalColor *= luminance;
        
        // Subtle star field for upper atmosphere (very faint)
        if (altitude > 0.5) {
          float starNoise = fract(sin(dot(direction.xz * 100.0, vec2(12.9898, 78.233))) * 43758.5453);
          if (starNoise > 0.998) {
            float starBrightness = (starNoise - 0.998) * 500.0;
            finalColor += vec3(starBrightness * 0.3);
          }
        }
        
        gl_FragColor = vec4(finalColor, 1.0);
      }
    `;

    // Create shader material
    this.skyMaterial = new BABYLON.ShaderMaterial(
      'skyMaterial',
      this.scene,
      {
        vertex: 'custom',
        fragment: 'custom'
      },
      {
        attributes: ['position'],
        uniforms: [
          'worldViewProjection',
          'sunDirection',
          'skyColor',
          'sunColor',
          'horizonColor',
          'groundColor',
          'turbidity',
          'rayleigh',
          'mieCoefficient',
          'luminance',
          'cameraPosition'
        ]
      }
    );

    // Set shader sources
    BABYLON.Effect.ShadersStore['customVertexShader'] = vertexShader;
    BABYLON.Effect.ShadersStore['customFragmentShader'] = fragmentShader;

    // Calculate sun direction from inclination and azimuth
    const theta = Math.PI * (this.config.inclination - 0.5);
    const phi = 2 * Math.PI * (this.config.azimuth - 0.5);
    const sunDirection = new BABYLON.Vector3(
      Math.sin(theta) * Math.cos(phi),
      Math.cos(theta),
      Math.sin(theta) * Math.sin(phi)
    );

    // Set shader uniforms
    this.skyMaterial.setVector3('sunDirection', sunDirection);
    this.skyMaterial.setColor3('skyColor', this.config.skyColor);
    this.skyMaterial.setColor3('sunColor', this.config.sunColor);
    this.skyMaterial.setColor3('horizonColor', new BABYLON.Color3(0.5, 0.3, 0.4)); // Pink/purple horizon
    this.skyMaterial.setColor3('groundColor', new BABYLON.Color3(0.05, 0.05, 0.08)); // Very dark below horizon
    this.skyMaterial.setFloat('turbidity', this.config.turbidity);
    this.skyMaterial.setFloat('rayleigh', this.config.rayleigh);
    this.skyMaterial.setFloat('mieCoefficient', this.config.mieCoefficient);
    this.skyMaterial.setFloat('luminance', this.config.luminance);

    // Apply material to skybox
    if (this.skybox) {
      this.skybox.material = this.skyMaterial;
    }

    // Shader materials don't respond to scene lighting by default
    this.skyMaterial.backFaceCulling = false;
  }

  public updateCameraPosition(cameraPosition: BABYLON.Vector3): void {
    // Keep skybox centered on camera for infinite distance effect
    if (this.skybox) {
      this.skybox.position.copyFrom(cameraPosition);
    }
  }

  public setTimeOfDay(inclination: number): void {
    // Allow dynamic time-of-day changes (0 = night, 0.5 = noon, 1 = night again)
    this.config.inclination = inclination;
    
    if (this.skyMaterial) {
      const theta = Math.PI * (inclination - 0.5);
      const phi = 2 * Math.PI * (this.config.azimuth - 0.5);
      const sunDirection = new BABYLON.Vector3(
        Math.sin(theta) * Math.cos(phi),
        Math.cos(theta),
        Math.sin(theta) * Math.sin(phi)
      );
      this.skyMaterial.setVector3('sunDirection', sunDirection);
    }
  }

  public dispose(): void {
    if (this.skybox) {
      this.skybox.dispose();
      this.skybox = null;
    }
    if (this.skyMaterial) {
      this.skyMaterial.dispose();
      this.skyMaterial = null;
    }
  }
}
