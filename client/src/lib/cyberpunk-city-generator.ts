import * as BABYLON from '@babylonjs/core';

export interface CyberpunkCityConfig {
  worldWidth: number;
  worldHeight: number;
  scene: BABYLON.Scene;
  buildingDensity: number;
}

// Building Archetype System
export enum BuildingArchetype {
  CORPORATE_TOWER = 'corporate',
  RESIDENTIAL_HIVE = 'residential',
  INDUSTRIAL_COMPLEX = 'industrial',
  DATA_CENTER = 'datacenter',
  ABANDONED_SHELL = 'abandoned'
}

export interface ColorScheme {
  base: BABYLON.Color3;
  accent: BABYLON.Color3;
  secondary?: BABYLON.Color3;
  name: string;
}

export interface ArchetypeSpec {
  type: BuildingArchetype;
  heightRange: [number, number];
  widthRange: [number, number];
  shapeComplexity: number; // 0-1, affects how complex the geometry is
  lightingDensity: number; // 0-1, affects window/lighting coverage
  decayLevel: number; // 0-1, pristine to heavily deteriorated
  hasBalconies: boolean;
  hasPaneling: boolean;
  hasVents: boolean;
  hasDataScreens: boolean;
  colorSchemes: ColorScheme[];
  verticalFeatures: string[]; // 'spire', 'landing_pad', 'observation_deck'
}

export class CyberpunkCityGenerator {
  private scene: BABYLON.Scene;
  private worldWidth: number;
  private worldHeight: number;
  private buildings: BABYLON.Mesh[] = [];
  private roads: BABYLON.Mesh[] = [];
  private streetLights: BABYLON.Mesh[] = [];
  private infrastructure: BABYLON.Mesh[] = [];
  private livingElements: BABYLON.Mesh[] = [];
  private animationObservers: BABYLON.Observer<BABYLON.Scene>[] = [];
  private archetypeSpecs: Map<BuildingArchetype, ArchetypeSpec>;
  private materialPool: Map<string, BABYLON.StandardMaterial> = new Map();
  
  constructor(config: CyberpunkCityConfig) {
    this.scene = config.scene;
    this.worldWidth = config.worldWidth;
    this.worldHeight = config.worldHeight;
    this.archetypeSpecs = this.initializeArchetypes();
  }
  
  private getMaterial(
    key: string,
    factory: () => BABYLON.StandardMaterial
  ): BABYLON.StandardMaterial {
    if (!this.materialPool.has(key)) {
      this.materialPool.set(key, factory());
    }
    return this.materialPool.get(key)!;
  }
  
  private initializeArchetypes(): Map<BuildingArchetype, ArchetypeSpec> {
    const archetypes = new Map<BuildingArchetype, ArchetypeSpec>();
    
    // Corporate Tower - Sleek, pristine, ultra-tall megastructures
    archetypes.set(BuildingArchetype.CORPORATE_TOWER, {
      type: BuildingArchetype.CORPORATE_TOWER,
      heightRange: [200, 350],
      widthRange: [70, 120],
      shapeComplexity: 0.8, // Complex stepped/modular shapes
      lightingDensity: 0.9, // Highly lit
      decayLevel: 0.1, // Pristine
      hasBalconies: false,
      hasPaneling: true,
      hasVents: false,
      hasDataScreens: true,
      colorSchemes: [
        { base: new BABYLON.Color3(0.05, 0.08, 0.15), accent: new BABYLON.Color3(0, 0.4, 1.0), secondary: new BABYLON.Color3(0.8, 0.9, 1.0), name: 'corp-blue' },
        { base: new BABYLON.Color3(0.08, 0.08, 0.12), accent: new BABYLON.Color3(0.2, 0.8, 0.9), secondary: new BABYLON.Color3(1.0, 1.0, 1.0), name: 'corp-cyan' }
      ],
      verticalFeatures: ['spire', 'observation_deck', 'landing_pad']
    });
    
    // Residential Hive - Dense, modular, lots of small units
    archetypes.set(BuildingArchetype.RESIDENTIAL_HIVE, {
      type: BuildingArchetype.RESIDENTIAL_HIVE,
      heightRange: [120, 220],
      widthRange: [80, 140],
      shapeComplexity: 0.6, // Moderately complex
      lightingDensity: 0.7, // Many small windows
      decayLevel: 0.4, // Moderate wear
      hasBalconies: true,
      hasPaneling: false,
      hasVents: true,
      hasDataScreens: false,
      colorSchemes: [
        { base: new BABYLON.Color3(0.15, 0.12, 0.1), accent: new BABYLON.Color3(0.9, 0.6, 0.2), name: 'res-warm' },
        { base: new BABYLON.Color3(0.1, 0.15, 0.12), accent: new BABYLON.Color3(0.3, 0.8, 0.5), name: 'res-green' },
        { base: new BABYLON.Color3(0.12, 0.1, 0.15), accent: new BABYLON.Color3(0.8, 0.3, 0.7), name: 'res-magenta' }
      ],
      verticalFeatures: []
    });
    
    // Industrial Complex - Heavy, chunky, lots of pipes and machinery
    archetypes.set(BuildingArchetype.INDUSTRIAL_COMPLEX, {
      type: BuildingArchetype.INDUSTRIAL_COMPLEX,
      heightRange: [100, 180],
      widthRange: [90, 160],
      shapeComplexity: 0.4, // Simpler, blockier shapes
      lightingDensity: 0.3, // Minimal windows
      decayLevel: 0.6, // Heavily worn
      hasBalconies: false,
      hasPaneling: false,
      hasVents: true,
      hasDataScreens: false,
      colorSchemes: [
        { base: new BABYLON.Color3(0.2, 0.18, 0.15), accent: new BABYLON.Color3(0.9, 0.4, 0.1), name: 'industrial-rust' },
        { base: new BABYLON.Color3(0.15, 0.18, 0.18), accent: new BABYLON.Color3(0.2, 0.9, 0.7), name: 'industrial-coolant' }
      ],
      verticalFeatures: []
    });
    
    // Data Center - Windowless, massive cooling, server lights
    archetypes.set(BuildingArchetype.DATA_CENTER, {
      type: BuildingArchetype.DATA_CENTER,
      heightRange: [140, 240],
      widthRange: [100, 180],
      shapeComplexity: 0.3, // Simple geometric blocks
      lightingDensity: 0.2, // Minimal windows, but lots of indicator lights
      decayLevel: 0.2, // Well-maintained
      hasBalconies: false,
      hasPaneling: true,
      hasVents: true,
      hasDataScreens: true,
      colorSchemes: [
        { base: new BABYLON.Color3(0.08, 0.1, 0.12), accent: new BABYLON.Color3(0.1, 0.8, 0.3), name: 'data-green' },
        { base: new BABYLON.Color3(0.1, 0.08, 0.12), accent: new BABYLON.Color3(0.6, 0.2, 0.9), name: 'data-purple' }
      ],
      verticalFeatures: ['spire']
    });
    
    // Abandoned Shell - Dark, broken, minimal lighting, structural decay
    archetypes.set(BuildingArchetype.ABANDONED_SHELL, {
      type: BuildingArchetype.ABANDONED_SHELL,
      heightRange: [110, 190],
      widthRange: [70, 130],
      shapeComplexity: 0.5,
      lightingDensity: 0.15, // Mostly dark with occasional flickering
      decayLevel: 0.9, // Heavily deteriorated
      hasBalconies: false,
      hasPaneling: false,
      hasVents: false,
      hasDataScreens: false,
      colorSchemes: [
        { base: new BABYLON.Color3(0.12, 0.12, 0.12), accent: new BABYLON.Color3(0.3, 0.2, 0.1), name: 'abandoned-rust' },
        { base: new BABYLON.Color3(0.1, 0.12, 0.12), accent: new BABYLON.Color3(0.2, 0.3, 0.3), name: 'abandoned-decay' }
      ],
      verticalFeatures: []
    });
    
    return archetypes;
  }
  
  generateCity() {
    console.log('🏙️ Generating immersive cyberpunk city...');
    
    // Create immersive cyberpunk environment
    this.createRoadNetwork();
    this.createCyberpunkBuildings();
    this.createStreetLights();
    this.createVerticalInfrastructure();
    this.createLivingCityElements();
    this.createStreetLevelDetails();
    this.createAtmosphericEffects();
    
    console.log('✅ Immersive cyberpunk city generated:', {
      buildings: this.buildings.length,
      roads: this.roads.length,
      streetLights: this.streetLights.length,
      infrastructure: this.infrastructure.length,
      livingElements: this.livingElements.length
    });
  }
  
  private createRoadNetwork() {
    const roadWidth = 40;
    const roadColor = new BABYLON.Color3(0.15, 0.15, 0.2);
    const gridSize = 400; // Doubled spacing - fewer roads
    
    // Create main roads (fewer than before)
    const numRoadsX = Math.floor(this.worldWidth / gridSize);
    const numRoadsZ = Math.floor(this.worldHeight / gridSize);
    
    // Horizontal roads
    for (let i = 0; i <= numRoadsZ; i++) {
      const z = -this.worldHeight / 2 + i * gridSize;
      const road = BABYLON.MeshBuilder.CreateGround(
        `road-h-${i}`,
        { width: this.worldWidth, height: roadWidth },
        this.scene
      );
      road.position.set(0, 0.1, z);
      
      const roadMat = new BABYLON.StandardMaterial(`roadMat-h-${i}`, this.scene);
      roadMat.diffuseColor = roadColor;
      roadMat.emissiveColor = new BABYLON.Color3(0.05, 0.05, 0.08);
      road.material = roadMat;
      
      this.roads.push(road);
    }
    
    // Vertical roads
    for (let i = 0; i <= numRoadsX; i++) {
      const x = -this.worldWidth / 2 + i * gridSize;
      const road = BABYLON.MeshBuilder.CreateGround(
        `road-v-${i}`,
        { width: roadWidth, height: this.worldHeight },
        this.scene
      );
      road.position.set(x, 0.1, 0);
      
      const roadMat = new BABYLON.StandardMaterial(`roadMat-v-${i}`, this.scene);
      roadMat.diffuseColor = roadColor;
      roadMat.emissiveColor = new BABYLON.Color3(0.05, 0.05, 0.08);
      road.material = roadMat;
      
      this.roads.push(road);
    }
  }
  
  private createCyberpunkBuildings() {
    const gridSize = 400;
    const buildingMargin = 80;
    
    // Building archetype distribution (weighted selection)
    const archetypePool: BuildingArchetype[] = [
      BuildingArchetype.CORPORATE_TOWER, // 15%
      BuildingArchetype.RESIDENTIAL_HIVE, BuildingArchetype.RESIDENTIAL_HIVE, BuildingArchetype.RESIDENTIAL_HIVE, // 30%
      BuildingArchetype.INDUSTRIAL_COMPLEX, BuildingArchetype.INDUSTRIAL_COMPLEX, // 20%
      BuildingArchetype.DATA_CENTER, BuildingArchetype.DATA_CENTER, // 20%
      BuildingArchetype.ABANDONED_SHELL // 15%
    ];
    
    // Create diverse architectural cityscape
    for (let x = -this.worldWidth / 2; x < this.worldWidth / 2; x += gridSize) {
      for (let z = -this.worldHeight / 2; z < this.worldHeight / 2; z += gridSize) {
        // 30% filled for performance
        if (Math.random() > 0.3) continue;
        
        const posX = x + buildingMargin + Math.random() * (gridSize - 2 * buildingMargin);
        const posZ = z + buildingMargin + Math.random() * (gridSize - 2 * buildingMargin);
        
        // Select random archetype from weighted pool
        const archetype = archetypePool[Math.floor(Math.random() * archetypePool.length)];
        const spec = this.archetypeSpecs.get(archetype)!;
        
        // Generate dimensions based on archetype
        const width = spec.widthRange[0] + Math.random() * (spec.widthRange[1] - spec.widthRange[0]);
        const depth = spec.widthRange[0] + Math.random() * (spec.widthRange[1] - spec.widthRange[0]);
        const height = spec.heightRange[0] + Math.random() * (spec.heightRange[1] - spec.heightRange[0]);
        
        const building = this.createArchetypeBuilding(
          new BABYLON.Vector3(posX, 0, posZ),
          width,
          height,
          depth,
          spec
        );
        
        this.buildings.push(building);
      }
    }
    
    console.log(`✅ Generated ${this.buildings.length} diverse buildings across 5 archetypes`);
  }
  
  private createArchetypeBuilding(
    position: BABYLON.Vector3,
    width: number,
    height: number,
    depth: number,
    spec: ArchetypeSpec
  ): BABYLON.Mesh {
    // Generate building shape based on archetype complexity
    const building = this.generateBuildingShape(position, width, height, depth, spec);
    
    // Select color scheme from archetype
    const scheme = spec.colorSchemes[Math.floor(Math.random() * spec.colorSchemes.length)];
    
    // Apply base material
    const buildingMat = new BABYLON.StandardMaterial(`buildingMat-${this.buildings.length}`, this.scene);
    buildingMat.diffuseColor = scheme.base;
    buildingMat.specularColor = new BABYLON.Color3(0.2, 0.2, 0.3);
    buildingMat.emissiveColor = scheme.accent.scale(0.1 + spec.decayLevel * 0.1);
    buildingMat.maxSimultaneousLights = 4;
    building.material = buildingMat;
    
    // Add surface architecture based on archetype
    if (spec.hasPaneling) {
      this.addProceduralPaneling(building, width, height, depth, scheme);
    }
    if (spec.hasBalconies) {
      this.addBalconies(building, width, height, depth, spec);
    }
    if (spec.hasVents) {
      this.addVentilationArrays(building, width, height, depth, scheme);
    }
    if (spec.hasDataScreens) {
      this.addDataScreens(building, width, height, depth, scheme);
    }
    
    // Add lighting based on archetype density
    this.addAdvancedLighting(building, width, height, depth, scheme, spec);
    
    // Add decay/weathering effects
    this.addDecayEffects(building, width, height, depth, spec);
    
    // Add edge strips (all buildings)
    this.addEmissiveEdgeStrips(building, width, height, depth, scheme.accent);
    
    // Add rooftop details
    this.addRooftopDetails(building, width, height, depth);
    
    // Add verticality features
    this.addVerticalityFeatures(building, width, height, depth, spec, scheme);
    
    // Add geometric complexity features (Enhancement 2)
    this.addGeometricComplexity(building, width, height, depth, spec, scheme);
    
    // Add gritty details and clutter (NEW - Enhancement 3)
    this.addGrittyDetailsAndClutter(building, width, height, depth, spec, scheme);
    
    // Add neon signs and billboards (reduced for some archetypes)
    if (Math.random() > spec.decayLevel * 0.5) {
      this.addNeonSigns(building, width, height, depth, scheme.accent);
    }
    if (Math.random() > spec.decayLevel * 0.3) {
      this.addHolographicBillboards(building, width, height, depth);
    }
    
    return building;
  }
  
  // ===== SHAPE GENERATION SYSTEM =====
  
  private generateBuildingShape(
    position: BABYLON.Vector3,
    width: number,
    height: number,
    depth: number,
    spec: ArchetypeSpec
  ): BABYLON.Mesh {
    // Select shape generation method based on archetype complexity and type
    if (spec.shapeComplexity > 0.7) {
      // Complex shapes: stepped/terraced buildings
      return this.createSteppedBuilding(position, width, height, depth, spec);
    } else if (spec.shapeComplexity > 0.5) {
      // Moderate: modular L/T shapes
      return this.createModularBuilding(position, width, height, depth, spec);
    } else if (spec.type === BuildingArchetype.DATA_CENTER || spec.type === BuildingArchetype.INDUSTRIAL_COMPLEX) {
      // Simple blocky shapes with angular cuts
      return this.createAngularBuilding(position, width, height, depth, spec);
    } else {
      // Simple box with variations
      return this.createBasicBuilding(position, width, height, depth, spec);
    }
  }
  
  private createSteppedBuilding(
    position: BABYLON.Vector3,
    width: number,
    height: number,
    depth: number,
    spec: ArchetypeSpec
  ): BABYLON.Mesh {
    // Create parent mesh
    const building = new BABYLON.Mesh(`building-${this.buildings.length}`, this.scene);
    building.position = position;
    
    // Create 3-5 stepped sections
    const numSteps = 3 + Math.floor(Math.random() * 3);
    const stepHeight = height / numSteps;
    
    let currentWidth = width;
    let currentDepth = depth;
    let currentY = 0;
    
    for (let i = 0; i < numSteps; i++) {
      const section = BABYLON.MeshBuilder.CreateBox(
        `${building.name}-step-${i}`,
        { width: currentWidth, height: stepHeight, depth: currentDepth },
        this.scene
      );
      section.position.set(0, currentY + stepHeight / 2, 0);
      section.parent = building;
      
      currentY += stepHeight;
      // Each step gets narrower (setback)
      currentWidth *= 0.85;
      currentDepth *= 0.85;
    }
    
    return building;
  }
  
  private createModularBuilding(
    position: BABYLON.Vector3,
    width: number,
    height: number,
    depth: number,
    spec: ArchetypeSpec
  ): BABYLON.Mesh {
    const building = new BABYLON.Mesh(`building-${this.buildings.length}`, this.scene);
    building.position = position;
    
    // Main tower
    const mainTower = BABYLON.MeshBuilder.CreateBox(
      `${building.name}-main`,
      { width: width * 0.7, height: height, depth: depth * 0.7 },
      this.scene
    );
    mainTower.position.set(0, height / 2, 0);
    mainTower.parent = building;
    
    // Add side wing (L-shape or T-shape)
    const wingHeight = height * (0.6 + Math.random() * 0.3);
    const wing = BABYLON.MeshBuilder.CreateBox(
      `${building.name}-wing`,
      { width: width * 0.5, height: wingHeight, depth: depth * 0.4 },
      this.scene
    );
    wing.position.set(width * 0.35, wingHeight / 2, 0);
    wing.parent = building;
    
    return building;
  }
  
  private createAngularBuilding(
    position: BABYLON.Vector3,
    width: number,
    height: number,
    depth: number,
    spec: ArchetypeSpec
  ): BABYLON.Mesh {
    // Simple box with corners cut at 45 degrees
    const parent = new BABYLON.Mesh(`building-${this.buildings.length}-parent`, this.scene);
    parent.position.set(position.x, 0, position.z);
    
    const building = BABYLON.MeshBuilder.CreateBox(
      `building-${this.buildings.length}`,
      { width, height, depth },
      this.scene
    );
    building.position.set(0, height / 2, 0);
    building.parent = parent;
    
    return parent;
  }
  
  private createBasicBuilding(
    position: BABYLON.Vector3,
    width: number,
    height: number,
    depth: number,
    spec: ArchetypeSpec
  ): BABYLON.Mesh {
    const parent = new BABYLON.Mesh(`building-${this.buildings.length}-parent`, this.scene);
    parent.position.set(position.x, 0, position.z);
    
    const building = BABYLON.MeshBuilder.CreateBox(
      `building-${this.buildings.length}`,
      { width, height, depth },
      this.scene
    );
    building.position.set(0, height / 2, 0);
    building.parent = parent;
    
    return parent;
  }
  
  // ===== SURFACE ARCHITECTURE SYSTEM =====
  
  private addProceduralPaneling(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number,
    scheme: ColorScheme
  ): void {
    // Add raised/recessed panel grid for visual depth
    const panelSize = 8;
    const panelDepth = 0.5;
    const cols = Math.floor(width / panelSize);
    const rows = Math.floor(height / panelSize);
    
    for (let row = 0; row < Math.min(rows, 15); row++) { // Limit for performance
      for (let col = 0; col < Math.min(cols, 8); col++) {
        if (Math.random() > 0.7) continue; // 70% coverage
        
        const panel = BABYLON.MeshBuilder.CreateBox(
          `${building.name}-panel-${row}-${col}`,
          { width: panelSize * 0.9, height: panelSize * 0.9, depth: panelDepth },
          this.scene
        );
        panel.position.set(
          -width / 2 + col * panelSize + panelSize / 2,
          row * panelSize + panelSize / 2,
          depth / 2 + panelDepth / 2
        );
        panel.parent = building;
        
        panel.material = this.getMaterial(`panel-${scheme.name}`, () => {
          const mat = new BABYLON.StandardMaterial(`panel-${scheme.name}`, this.scene);
          mat.diffuseColor = scheme.base.scale(1.2);
          mat.emissiveColor = scheme.accent.scale(0.05);
          return mat;
        });
      }
    }
  }
  
  private addBalconies(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number,
    spec: ArchetypeSpec
  ): void {
    // Add balconies at random floors
    const numBalconies = Math.floor(height / 40); // One every 40 units
    
    for (let i = 0; i < numBalconies; i++) {
      const yPos = (i + 1) * (height / (numBalconies + 1));
      
      const balcony = BABYLON.MeshBuilder.CreateBox(
        `${building.name}-balcony-${i}`,
        { width: width * 0.8, height: 1, depth: 4 },
        this.scene
      );
      balcony.position.set(0, yPos, depth / 2 + 2);
      balcony.parent = building;
      
      balcony.material = this.getMaterial('balcony-standard', () => {
        const mat = new BABYLON.StandardMaterial('balcony-standard', this.scene);
        mat.diffuseColor = new BABYLON.Color3(0.2, 0.2, 0.25);
        mat.emissiveColor = new BABYLON.Color3(0.05, 0.05, 0.08);
        return mat;
      });
    }
  }
  
  private addVentilationArrays(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number,
    scheme: ColorScheme
  ): void {
    // Add industrial ventilation grilles with glowing interiors
    const numVents = Math.floor((width + depth) / 50);
    
    for (let i = 0; i < numVents; i++) {
      const side = Math.random() > 0.5 ? 'front' : 'side';
      const xPos = side === 'front' ? -width / 2 + Math.random() * width : (Math.random() > 0.5 ? width / 2 : -width / 2);
      const yPos = height * (0.3 + Math.random() * 0.4);
      const zPos = side === 'front' ? depth / 2 + 0.5 : -depth / 2 + Math.random() * depth;
      
      const vent = BABYLON.MeshBuilder.CreateBox(
        `${building.name}-vent-${i}`,
        { width: 12, height: 8, depth: 1 },
        this.scene
      );
      vent.position.set(xPos, yPos, zPos);
      vent.parent = building;
      
      vent.material = this.getMaterial(`vent-${scheme.name}`, () => {
        const mat = new BABYLON.StandardMaterial(`vent-${scheme.name}`, this.scene);
        mat.diffuseColor = new BABYLON.Color3(0.15, 0.15, 0.15);
        mat.emissiveColor = scheme.accent.scale(0.3);
        return mat;
      });
    }
  }
  
  private addDataScreens(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number,
    scheme: ColorScheme
  ): void {
    // Large animated data displays on building facades
    const numScreens = 1 + Math.floor(Math.random() * 2);
    
    for (let i = 0; i < numScreens; i++) {
      const screenWidth = width * 0.6;
      const screenHeight = 20;
      
      const screen = BABYLON.MeshBuilder.CreatePlane(
        `${building.name}-datascreen-${i}`,
        { width: screenWidth, height: screenHeight },
        this.scene
      );
      screen.position.set(
        0,
        height * 0.3 * (i + 1),
        depth / 2 + 0.5
      );
      screen.parent = building;
      
      const screenMat = this.getMaterial(`datascreen-${scheme.name}`, () => {
        const mat = new BABYLON.StandardMaterial(`datascreen-${scheme.name}`, this.scene);
        mat.emissiveColor = scheme.accent.scale(0.8);
        mat.alpha = 0.9;
        mat.backFaceCulling = false;
        return mat;
      });
      screen.material = screenMat;
      
      // Animate data stream scrolling
      const scrollSpeed = 0.5 + Math.random() * 1.5;
      const observer = this.scene.onBeforeRenderObservable.add(() => {
        const time = performance.now() / 1000;
        const pulse = (Math.sin(time * scrollSpeed) + 1) / 2;
        screenMat.emissiveColor = scheme.accent.scale(0.5 + pulse * 0.4);
      });
      if (observer) this.animationObservers.push(observer);
    }
  }
  
  // ===== ADVANCED LIGHTING SYSTEM =====
  
  private addAdvancedLighting(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number,
    scheme: ColorScheme,
    spec: ArchetypeSpec
  ): void {
    // Floor-by-floor lighting variation
    this.addFloorLighting(building, width, height, depth, scheme, spec);
    
    // Ground-level neon underglow
    if (Math.random() > 0.5) {
      this.addNeonUnderglow(building, width, depth, scheme);
    }
    
    // Rooftop searchlight (corporate towers only)
    if (spec.type === BuildingArchetype.CORPORATE_TOWER && Math.random() > 0.6) {
      this.addSearchlight(building, width, height, depth);
    }
    
    // Hazard strobes (industrial/data centers)
    if ((spec.type === BuildingArchetype.INDUSTRIAL_COMPLEX || spec.type === BuildingArchetype.DATA_CENTER) && Math.random() > 0.4) {
      this.addHazardStrobes(building, width, height, depth);
    }
  }
  
  private addFloorLighting(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number,
    scheme: ColorScheme,
    spec: ArchetypeSpec
  ): void {
    // Create window/lighting pattern with floor-by-floor variation
    const floorHeight = 8;
    const numFloors = Math.floor(height / floorHeight);
    
    for (let floor = 1; floor < Math.min(numFloors, 25); floor++) {
      // Random floor lighting state: lit, dark, or flickering
      const floorState = Math.random();
      const isLit = floorState < spec.lightingDensity;
      const isFlickering = floorState >= spec.lightingDensity && floorState < spec.lightingDensity + 0.1;
      
      if (!isLit && !isFlickering) continue;
      
      const numWindows = Math.floor(width / 10);
      for (let w = 0; w < numWindows; w++) {
        const window = BABYLON.MeshBuilder.CreatePlane(
          `${building.name}-floor-${floor}-win-${w}`,
          { width: 6, height: 4 },
          this.scene
        );
        window.position.set(
          -width / 2 + w * 10 + 5,
          floor * floorHeight,
          depth / 2 + 0.1
        );
        window.parent = building;
        
        const materialKey = isFlickering ? `floor-light-flicker-${scheme.name}` : `floor-light-${scheme.name}`;
        const winMat = this.getMaterial(materialKey, () => {
          const mat = new BABYLON.StandardMaterial(materialKey, this.scene);
          mat.emissiveColor = scheme.accent.scale(isFlickering ? 0.3 : 0.6);
          mat.diffuseColor = new BABYLON.Color3(0, 0, 0);
          mat.backFaceCulling = false;
          return mat;
        });
        window.material = winMat;
        
        // Add flickering animation
        if (isFlickering) {
          const baseIntensity = scheme.accent.scale(0.3);
          const observer = this.scene.onBeforeRenderObservable.add(() => {
            if (Math.random() < 0.05) { // 5% chance each frame to flicker
              winMat.emissiveColor = Math.random() > 0.5 ? scheme.accent.scale(0.6) : baseIntensity;
            }
          });
          if (observer) this.animationObservers.push(observer);
        }
      }
    }
  }
  
  private addNeonUnderglow(
    building: BABYLON.Mesh,
    width: number,
    depth: number,
    scheme: ColorScheme
  ): void {
    // Ground-level accent lighting
    const underglow = BABYLON.MeshBuilder.CreateBox(
      `${building.name}-underglow`,
      { width: width * 1.1, height: 0.5, depth: depth * 1.1 },
      this.scene
    );
    underglow.position.set(0, -1, 0);
    underglow.parent = building;
    
    underglow.material = this.getMaterial(`underglow-${scheme.name}`, () => {
      const mat = new BABYLON.StandardMaterial(`underglow-${scheme.name}`, this.scene);
      mat.emissiveColor = scheme.accent.scale(0.7);
      mat.alpha = 0.8;
      return mat;
    });
  }
  
  private addSearchlight(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number
  ): void {
    // Rotating searchlight on roof
    const light = new BABYLON.SpotLight(
      `${building.name}-searchlight`,
      new BABYLON.Vector3(0, height, 0),
      new BABYLON.Vector3(1, -1, 0),
      Math.PI / 4,
      2,
      this.scene
    );
    light.intensity = 0.5;
    light.diffuse = new BABYLON.Color3(0.8, 0.9, 1.0);
    light.parent = building;
    
    // Rotate searchlight
    const rotationSpeed = 0.3;
    const observer = this.scene.onBeforeRenderObservable.add(() => {
      const time = performance.now() / 1000;
      light.direction = new BABYLON.Vector3(
        Math.cos(time * rotationSpeed),
        -1,
        Math.sin(time * rotationSpeed)
      );
    });
    if (observer) this.animationObservers.push(observer);
  }
  
  private addHazardStrobes(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number
  ): void {
    // Blinking hazard lights
    const numStrobes = 2 + Math.floor(Math.random() * 3);
    
    for (let i = 0; i < numStrobes; i++) {
      const strobe = BABYLON.MeshBuilder.CreateSphere(
        `${building.name}-strobe-${i}`,
        { diameter: 2 },
        this.scene
      );
      strobe.position.set(
        -width / 2 + (i / numStrobes) * width,
        height - 5,
        0
      );
      strobe.parent = building;
      
      const strobeMat = this.getMaterial('hazard-strobe-orange', () => {
        const mat = new BABYLON.StandardMaterial('hazard-strobe-orange', this.scene);
        mat.emissiveColor = new BABYLON.Color3(1, 0.3, 0);
        return mat;
      });
      strobe.material = strobeMat;
      
      // Strobe blink pattern
      let blinkState = true;
      const observer = this.scene.onBeforeRenderObservable.add(() => {
        if (Math.random() < 0.03) {
          blinkState = !blinkState;
          strobeMat.emissiveColor = blinkState ? new BABYLON.Color3(1, 0.3, 0) : new BABYLON.Color3(0.1, 0.03, 0);
        }
      });
      if (observer) this.animationObservers.push(observer);
    }
  }
  
  // ===== DECAY & WEATHERING SYSTEM =====
  
  private addDecayEffects(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number,
    spec: ArchetypeSpec
  ): void {
    if (spec.decayLevel < 0.3) return; // Skip for pristine buildings
    
    // Add weathering streaks (dark vertical stains)
    const numStreaks = Math.floor(spec.decayLevel * 5);
    for (let i = 0; i < numStreaks; i++) {
      const streak = BABYLON.MeshBuilder.CreatePlane(
        `${building.name}-streak-${i}`,
        { width: 2, height: height * 0.6 },
        this.scene
      );
      streak.position.set(
        -width / 2 + Math.random() * width,
        height * 0.1,
        depth / 2 + 0.05
      );
      streak.parent = building;
      
      const alphaKey = Math.floor((0.5 + spec.decayLevel * 0.3) * 10);
      streak.material = this.getMaterial(`weathering-streak-${alphaKey}`, () => {
        const mat = new BABYLON.StandardMaterial(`weathering-streak-${alphaKey}`, this.scene);
        mat.diffuseColor = new BABYLON.Color3(0.08, 0.06, 0.05);
        mat.alpha = 0.5 + spec.decayLevel * 0.3;
        mat.backFaceCulling = false;
        return mat;
      });
    }
    
    // Add graffiti tags (glowing spray paint style)
    if (spec.decayLevel > 0.6 && Math.random() > 0.5) {
      const numTags = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < numTags; i++) {
        const tag = BABYLON.MeshBuilder.CreatePlane(
          `${building.name}-graffiti-${i}`,
          { width: 8, height: 3 },
          this.scene
        );
        tag.position.set(
          -width / 2 + Math.random() * width,
          5 + Math.random() * 20,
          depth / 2 + 0.1
        );
        tag.parent = building;
        
        const graffitiColorNames = ['hotpink', 'neongreen', 'electricblue'];
        const graffitiColors = [
          new BABYLON.Color3(1, 0.2, 0.8), // Hot pink
          new BABYLON.Color3(0.2, 1, 0.3), // Neon green
          new BABYLON.Color3(0.3, 0.5, 1)  // Electric blue
        ];
        const colorIndex = Math.floor(Math.random() * graffitiColors.length);
        const graffitiColor = graffitiColors[colorIndex];
        const colorName = graffitiColorNames[colorIndex];
        
        tag.material = this.getMaterial(`graffiti-${colorName}`, () => {
          const mat = new BABYLON.StandardMaterial(`graffiti-${colorName}`, this.scene);
          mat.emissiveColor = graffitiColor.scale(0.6);
          mat.alpha = 0.7;
          mat.backFaceCulling = false;
          return mat;
        });
      }
    }
  }
  
  // ===== VERTICALITY FEATURES =====
  
  private addVerticalityFeatures(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number,
    spec: ArchetypeSpec,
    scheme: ColorScheme
  ): void {
    spec.verticalFeatures.forEach(feature => {
      if (feature === 'spire') {
        this.addAntennaSpire(building, width, height, depth, scheme);
      } else if (feature === 'landing_pad') {
        this.addLandingPad(building, width, height, depth);
      } else if (feature === 'observation_deck') {
        this.addObservationDeck(building, width, height, depth, scheme);
      }
    });
  }
  
  private addAntennaSpire(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number,
    scheme: ColorScheme
  ): void {
    // Extremely tall communication spire
    const spireHeight = 60 + Math.random() * 80;
    const spire = BABYLON.MeshBuilder.CreateCylinder(
      `${building.name}-spire`,
      { height: spireHeight, diameter: 2, diameterTop: 0.5 },
      this.scene
    );
    spire.position.set(0, height + spireHeight / 2, 0);
    spire.parent = building;
    
    spire.material = this.getMaterial(`spire-${scheme.name}`, () => {
      const mat = new BABYLON.StandardMaterial(`spire-${scheme.name}`, this.scene);
      mat.diffuseColor = new BABYLON.Color3(0.3, 0.3, 0.35);
      mat.emissiveColor = scheme.accent.scale(0.2);
      return mat;
    });
    
    // Blinking lights along spire
    for (let i = 0; i < 5; i++) {
      const light = BABYLON.MeshBuilder.CreateSphere(
        `${building.name}-spire-light-${i}`,
        { diameter: 1.5 },
        this.scene
      );
      light.position.set(0, height + (i + 1) * (spireHeight / 6), 0);
      light.parent = building;
      
      light.material = this.getMaterial('spire-warning-light-red', () => {
        const mat = new BABYLON.StandardMaterial('spire-warning-light-red', this.scene);
        mat.emissiveColor = new BABYLON.Color3(1, 0, 0);
        return mat;
      });
    }
  }
  
  private addLandingPad(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number
  ): void {
    // Circular platform jutting from building
    const padRadius = Math.min(width, depth) * 0.4;
    const pad = BABYLON.MeshBuilder.CreateCylinder(
      `${building.name}-landingpad`,
      { height: 2, diameter: padRadius * 2 },
      this.scene
    );
    pad.position.set(width / 2 + padRadius * 0.5, height * 0.7, 0);
    pad.parent = building;
    
    pad.material = this.getMaterial('landing-pad-standard', () => {
      const mat = new BABYLON.StandardMaterial('landing-pad-standard', this.scene);
      mat.diffuseColor = new BABYLON.Color3(0.2, 0.22, 0.25);
      mat.emissiveColor = new BABYLON.Color3(0.1, 0.3, 0.5);
      return mat;
    });
  }
  
  private addObservationDeck(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number,
    scheme: ColorScheme
  ): void {
    // Transparent glass section near top
    const deckHeight = 15;
    const deck = BABYLON.MeshBuilder.CreateBox(
      `${building.name}-obsdeck`,
      { width: width * 0.95, height: deckHeight, depth: depth * 0.95 },
      this.scene
    );
    deck.position.set(0, height * 0.4, 0);
    deck.parent = building;
    
    deck.material = this.getMaterial(`observation-deck-${scheme.name}`, () => {
      const mat = new BABYLON.StandardMaterial(`observation-deck-${scheme.name}`, this.scene);
      mat.diffuseColor = scheme.accent.scale(0.3);
      mat.emissiveColor = scheme.accent.scale(0.7);
      mat.alpha = 0.4;
      return mat;
    });
  }
  
  // ===== GEOMETRIC COMPLEXITY (Enhancement 2) =====
  
  private addGeometricComplexity(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number,
    spec: ArchetypeSpec,
    scheme: ColorScheme
  ): void {
    // Add various geometric complexity features based on archetype
    const complexityLevel = spec.shapeComplexity;
    
    // Overhangs and canopies (60% chance for moderate+ complexity)
    if (complexityLevel > 0.4 && Math.random() > 0.4) {
      this.addOverhangsAndCanopies(building, width, height, depth, scheme);
    }
    
    // External support beams (70% chance for industrial/brutalist)
    if ((spec.type === BuildingArchetype.INDUSTRIAL_COMPLEX || complexityLevel > 0.5) && Math.random() > 0.3) {
      this.addExternalSupportBeams(building, width, height, depth, scheme);
    }
    
    // Jutting platforms at various heights (50% chance)
    if (Math.random() > 0.5) {
      this.addJuttingPlatforms(building, width, height, depth, scheme);
    }
    
    // Brutalist architectural elements (corporate/industrial)
    if ((spec.type === BuildingArchetype.CORPORATE_TOWER || spec.type === BuildingArchetype.INDUSTRIAL_COMPLEX) && Math.random() > 0.4) {
      this.addBrutalistElements(building, width, height, depth, scheme);
    }
  }
  
  private addOverhangsAndCanopies(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number,
    scheme: ColorScheme
  ): void {
    // Add 2-4 large overhangs jutting from building facades
    const numOverhangs = 2 + Math.floor(Math.random() * 3);
    
    for (let i = 0; i < numOverhangs; i++) {
      const overhangWidth = width * (0.8 + Math.random() * 0.3);
      const overhangDepth = 8 + Math.random() * 12; // 8-20 units jutting out
      const overhangThickness = 1.5 + Math.random() * 1;
      
      const overhang = BABYLON.MeshBuilder.CreateBox(
        `${building.name}-overhang-${i}`,
        { width: overhangWidth, height: overhangThickness, depth: overhangDepth },
        this.scene
      );
      
      // Position at various heights on facade
      const yPos = height * (0.2 + i * 0.25);
      overhang.position.set(0, yPos, depth / 2 + overhangDepth / 2);
      overhang.parent = building;
      
      // Dark material with accent glow on underside
      const overhangMat = new BABYLON.StandardMaterial(`${building.name}-overhang-mat-${i}`, this.scene);
      overhangMat.diffuseColor = new BABYLON.Color3(0.15, 0.15, 0.18);
      overhangMat.emissiveColor = scheme.accent.scale(0.1);
      overhangMat.specularColor = new BABYLON.Color3(0.3, 0.3, 0.35);
      overhang.material = overhangMat;
      
      // Add support brackets under overhang
      this.addSupportBrackets(overhang, overhangWidth, overhangDepth, building.name, i);
    }
  }
  
  private addSupportBrackets(
    overhang: BABYLON.Mesh,
    width: number,
    depth: number,
    buildingName: string,
    index: number
  ): void {
    // Add 2-3 diagonal support brackets
    const numBrackets = 2 + Math.floor(Math.random() * 2);
    const bracketThickness = 0.6;
    
    for (let i = 0; i < numBrackets; i++) {
      const xPos = -width / 2 + (width * (i + 1) / (numBrackets + 1));
      
      const bracket = BABYLON.MeshBuilder.CreateBox(
        `${buildingName}-bracket-${index}-${i}`,
        { width: bracketThickness, height: 8, depth: bracketThickness },
        this.scene
      );
      bracket.position.set(xPos, -4, -depth / 4);
      bracket.rotation.x = Math.PI / 6; // Diagonal angle
      bracket.parent = overhang;
      
      const bracketMat = this.getMaterial('support-bracket-metal', () => {
        const mat = new BABYLON.StandardMaterial('support-bracket-metal', this.scene);
        mat.diffuseColor = new BABYLON.Color3(0.25, 0.25, 0.28);
        mat.specularColor = new BABYLON.Color3(0.4, 0.4, 0.45);
        return mat;
      });
      bracket.material = bracketMat;
    }
  }
  
  private addExternalSupportBeams(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number,
    scheme: ColorScheme
  ): void {
    // Add heavy external structural beams running up building facade
    const numBeams = 3 + Math.floor(Math.random() * 4);
    const beamThickness = 1.2 + Math.random() * 0.8;
    
    for (let i = 0; i < numBeams; i++) {
      const xPos = -width / 2 + (width * i / (numBeams - 1));
      
      const beam = BABYLON.MeshBuilder.CreateBox(
        `${building.name}-support-beam-${i}`,
        { width: beamThickness, height: height * 0.8, depth: beamThickness },
        this.scene
      );
      beam.position.set(xPos, height * 0.4, depth / 2 + beamThickness);
      beam.parent = building;
      
      // Industrial metal material
      const beamMat = this.getMaterial('external-beam-metal', () => {
        const mat = new BABYLON.StandardMaterial('external-beam-metal', this.scene);
        mat.diffuseColor = new BABYLON.Color3(0.2, 0.2, 0.22);
        mat.specularColor = new BABYLON.Color3(0.5, 0.5, 0.55);
        mat.emissiveColor = scheme.accent.scale(0.05);
        return mat;
      });
      beam.material = beamMat;
      
      // Add horizontal cross-braces every few floors
      const numBraces = 2 + Math.floor(Math.random() * 3);
      for (let b = 0; b < numBraces; b++) {
        const brace = BABYLON.MeshBuilder.CreateBox(
          `${building.name}-brace-${i}-${b}`,
          { width: beamThickness * 0.7, height: beamThickness * 0.7, depth: 5 },
          this.scene
        );
        brace.position.set(0, -height * 0.4 + (b * height * 0.8 / numBraces), -2.5);
        brace.parent = beam;
        brace.material = beamMat;
      }
    }
  }
  
  private addJuttingPlatforms(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number,
    scheme: ColorScheme
  ): void {
    // Add 2-3 platforms jutting from building sides at various heights
    const numPlatforms = 2 + Math.floor(Math.random() * 2);
    
    for (let i = 0; i < numPlatforms; i++) {
      const platformWidth = 12 + Math.random() * 8;
      const platformDepth = 10 + Math.random() * 8;
      const platformThickness = 1.5;
      
      const platform = BABYLON.MeshBuilder.CreateBox(
        `${building.name}-platform-${i}`,
        { width: platformWidth, height: platformThickness, depth: platformDepth },
        this.scene
      );
      
      // Alternate sides and heights
      const side = i % 2 === 0 ? 1 : -1;
      const yPos = height * (0.3 + i * 0.2);
      platform.position.set(
        side * (width / 2 + platformWidth / 2 - 2),
        yPos,
        0
      );
      platform.parent = building;
      
      // Metal grating material
      const platformMat = new BABYLON.StandardMaterial(`${building.name}-platform-mat-${i}`, this.scene);
      platformMat.diffuseColor = new BABYLON.Color3(0.18, 0.18, 0.2);
      platformMat.specularColor = new BABYLON.Color3(0.4, 0.4, 0.42);
      platform.material = platformMat;
      
      // Add safety railing around platform
      this.addPlatformRailing(platform, platformWidth, platformDepth, building.name, i, scheme);
      
      // Add vertical support pillars
      const numPillars = 2;
      for (let p = 0; p < numPillars; p++) {
        const pillar = BABYLON.MeshBuilder.CreateCylinder(
          `${building.name}-pillar-${i}-${p}`,
          { height: 15, diameter: 0.8 },
          this.scene
        );
        const xOffset = p === 0 ? -platformWidth / 3 : platformWidth / 3;
        pillar.position.set(xOffset, -7.5, 0);
        pillar.parent = platform;
        pillar.material = platformMat;
      }
    }
  }
  
  private addPlatformRailing(
    platform: BABYLON.Mesh,
    width: number,
    depth: number,
    buildingName: string,
    index: number,
    scheme: ColorScheme
  ): void {
    // Add safety railing on platform edges
    const railHeight = 3;
    const railThickness = 0.3;
    
    // Front and back rails
    for (let side = 0; side < 2; side++) {
      const zPos = side === 0 ? depth / 2 : -depth / 2;
      const rail = BABYLON.MeshBuilder.CreateBox(
        `${buildingName}-rail-h-${index}-${side}`,
        { width: width * 0.9, height: railThickness, depth: railThickness },
        this.scene
      );
      rail.position.set(0, railHeight / 2, zPos);
      rail.parent = platform;
      
      const railMat = this.getMaterial(`railing-${scheme.name}`, () => {
        const mat = new BABYLON.StandardMaterial(`railing-${scheme.name}`, this.scene);
        mat.diffuseColor = new BABYLON.Color3(0.3, 0.3, 0.32);
        mat.emissiveColor = scheme.accent.scale(0.2);
        return mat;
      });
      rail.material = railMat;
    }
    
    // Side rails
    for (let side = 0; side < 2; side++) {
      const xPos = side === 0 ? -width / 2 : width / 2;
      const rail = BABYLON.MeshBuilder.CreateBox(
        `${buildingName}-rail-v-${index}-${side}`,
        { width: railThickness, height: railThickness, depth: depth * 0.9 },
        this.scene
      );
      rail.position.set(xPos, railHeight / 2, 0);
      rail.parent = platform;
      
      const railMat = this.getMaterial(`railing-${scheme.name}`, () => {
        const mat = new BABYLON.StandardMaterial(`railing-${scheme.name}`, this.scene);
        mat.diffuseColor = new BABYLON.Color3(0.3, 0.3, 0.32);
        mat.emissiveColor = scheme.accent.scale(0.2);
        return mat;
      });
      rail.material = railMat;
    }
  }
  
  private addBrutalistElements(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number,
    scheme: ColorScheme
  ): void {
    // Add heavy brutalist concrete elements
    const numElements = 2 + Math.floor(Math.random() * 3);
    
    for (let i = 0; i < numElements; i++) {
      // Large blocky protrusions with angular geometry
      const elementWidth = 15 + Math.random() * 10;
      const elementHeight = 20 + Math.random() * 15;
      const elementDepth = 8 + Math.random() * 6;
      
      const element = BABYLON.MeshBuilder.CreateBox(
        `${building.name}-brutalist-${i}`,
        { width: elementWidth, height: elementHeight, depth: elementDepth },
        this.scene
      );
      
      // Position on building facade
      const xPos = (Math.random() - 0.5) * width * 0.5;
      const yPos = height * (0.2 + Math.random() * 0.5);
      element.position.set(xPos, yPos, depth / 2 + elementDepth / 2);
      element.parent = building;
      
      // Heavy concrete material
      const brutalistMat = new BABYLON.StandardMaterial(`${building.name}-brutalist-mat-${i}`, this.scene);
      brutalistMat.diffuseColor = new BABYLON.Color3(0.12, 0.12, 0.14); // Dark concrete
      brutalistMat.specularColor = new BABYLON.Color3(0.1, 0.1, 0.1);
      brutalistMat.emissiveColor = scheme.accent.scale(0.05);
      element.material = brutalistMat;
      
      // Add angular cuts to brutalist element
      const cutSize = elementWidth * 0.3;
      const cut = BABYLON.MeshBuilder.CreateBox(
        `${building.name}-brutalist-cut-${i}`,
        { width: cutSize, height: elementHeight * 0.4, depth: elementDepth * 0.6 },
        this.scene
      );
      cut.position.set(elementWidth * 0.25, elementHeight * 0.2, 0);
      cut.parent = element;
      cut.material = brutalistMat;
    }
  }
  
  // ===== GRITTY DETAILS & CLUTTER (Enhancement 3) =====
  
  private addGrittyDetailsAndClutter(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number,
    spec: ArchetypeSpec,
    scheme: ColorScheme
  ): void {
    // Add various gritty details based on archetype
    
    // Heavy cable runs (all buildings)
    if (Math.random() > 0.3) {
      this.addHeavyCableRuns(building, width, height, depth, scheme);
    }
    
    // Pipe networks (industrial/data centers/abandoned)
    if (spec.type === BuildingArchetype.INDUSTRIAL_COMPLEX || 
        spec.type === BuildingArchetype.DATA_CENTER ||
        spec.type === BuildingArchetype.ABANDONED_SHELL) {
      this.addPipeNetworks(building, width, height, depth, scheme);
    }
    
    // AC units (residential/corporate)
    if (spec.type === BuildingArchetype.RESIDENTIAL_HIVE || 
        spec.type === BuildingArchetype.CORPORATE_TOWER ||
        Math.random() > 0.5) {
      this.addACUnits(building, width, height, depth);
    }
    
    // Scaffolding (abandoned/older buildings)
    if (spec.type === BuildingArchetype.ABANDONED_SHELL || Math.random() > 0.7) {
      this.addScaffolding(building, width, height, depth);
    }
    
    // Wire meshes (industrial/abandoned)
    if (spec.type === BuildingArchetype.INDUSTRIAL_COMPLEX || 
        spec.type === BuildingArchetype.ABANDONED_SHELL) {
      this.addWireMeshes(building, width, height, depth);
    }
    
    // Hanging laundry (residential only)
    if (spec.type === BuildingArchetype.RESIDENTIAL_HIVE && Math.random() > 0.5) {
      this.addHangingLaundry(building, width, height, depth);
    }
  }
  
  private addHeavyCableRuns(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number,
    scheme: ColorScheme
  ): void {
    // Add 3-5 thick power cables running vertically along building sides
    const numCableRuns = 3 + Math.floor(Math.random() * 3);
    
    for (let i = 0; i < numCableRuns; i++) {
      const cableThickness = 0.4 + Math.random() * 0.3;
      const cableHeight = height * (0.6 + Math.random() * 0.3);
      
      // Create cable as cylinder
      const cable = BABYLON.MeshBuilder.CreateCylinder(
        `${building.name}-cable-${i}`,
        { height: cableHeight, diameter: cableThickness },
        this.scene
      );
      
      // Position on building side
      const side = i % 2 === 0 ? 1 : -1;
      const xPos = side * (width / 2 + cableThickness);
      const yPos = cableHeight / 2;
      const zPos = (Math.random() - 0.5) * depth * 0.8;
      
      cable.position.set(xPos, yPos, zPos);
      cable.parent = building;
      
      // Dark cable material with slight glow
      const cableMat = new BABYLON.StandardMaterial(`${building.name}-cable-mat-${i}`, this.scene);
      cableMat.diffuseColor = new BABYLON.Color3(0.1, 0.1, 0.12);
      cableMat.specularColor = new BABYLON.Color3(0.2, 0.2, 0.22);
      cableMat.emissiveColor = scheme.accent.scale(0.08);
      cable.material = cableMat;
      
      // Add cable junction boxes every few floors
      const numJunctions = 2 + Math.floor(Math.random() * 3);
      for (let j = 0; j < numJunctions; j++) {
        const junction = BABYLON.MeshBuilder.CreateBox(
          `${building.name}-junction-${i}-${j}`,
          { width: 1.5, height: 2, depth: 1 },
          this.scene
        );
        junction.position.set(0, -cableHeight / 2 + (j * cableHeight / numJunctions), cableThickness);
        junction.parent = cable;
        
        const junctionMat = this.getMaterial('junction-box-metal', () => {
          const mat = new BABYLON.StandardMaterial('junction-box-metal', this.scene);
          mat.diffuseColor = new BABYLON.Color3(0.15, 0.15, 0.17);
          mat.specularColor = new BABYLON.Color3(0.3, 0.3, 0.32);
          return mat;
        });
        junction.material = junctionMat;
      }
    }
  }
  
  private addPipeNetworks(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number,
    scheme: ColorScheme
  ): void {
    // Add industrial pipe networks running along building facades
    const numPipeNetworks = 2 + Math.floor(Math.random() * 3);
    
    for (let i = 0; i < numPipeNetworks; i++) {
      const pipeDiameter = 0.6 + Math.random() * 0.5;
      const pipeLength = height * (0.5 + Math.random() * 0.4);
      
      // Vertical pipe
      const pipe = BABYLON.MeshBuilder.CreateCylinder(
        `${building.name}-pipe-${i}`,
        { height: pipeLength, diameter: pipeDiameter },
        this.scene
      );
      
      const xPos = (Math.random() - 0.5) * width * 0.7;
      const yPos = pipeLength / 2 + Math.random() * (height - pipeLength);
      pipe.position.set(xPos, yPos, depth / 2 + pipeDiameter);
      pipe.parent = building;
      
      // Rusty metal pipe material
      const pipeMat = new BABYLON.StandardMaterial(`${building.name}-pipe-mat-${i}`, this.scene);
      pipeMat.diffuseColor = new BABYLON.Color3(0.25, 0.15, 0.1); // Rusty brown
      pipeMat.specularColor = new BABYLON.Color3(0.15, 0.15, 0.12);
      pipe.material = pipeMat;
      
      // Add horizontal connecting pipes
      const numConnectors = 1 + Math.floor(Math.random() * 3);
      for (let j = 0; j < numConnectors; j++) {
        const connector = BABYLON.MeshBuilder.CreateCylinder(
          `${building.name}-pipe-connector-${i}-${j}`,
          { height: 5 + Math.random() * 8, diameter: pipeDiameter * 0.8 },
          this.scene
        );
        connector.rotation.z = Math.PI / 2; // Horizontal
        connector.position.set(
          xPos + 3,
          yPos - pipeLength / 2 + (j * pipeLength / numConnectors),
          depth / 2 + pipeDiameter
        );
        connector.parent = building;
        connector.material = pipeMat;
      }
      
      // Add steam vents with particle effects (visual only, no actual particles for performance)
      if (Math.random() > 0.6) {
        const vent = BABYLON.MeshBuilder.CreateBox(
          `${building.name}-vent-${i}`,
          { width: 1.2, height: 0.5, depth: 1.2 },
          this.scene
        );
        vent.position.set(0, pipeLength / 2, pipeDiameter * 1.5);
        vent.parent = pipe;
        
        const ventMat = new BABYLON.StandardMaterial(`${building.name}-vent-mat-${i}`, this.scene);
        ventMat.diffuseColor = new BABYLON.Color3(0.3, 0.3, 0.32);
        ventMat.emissiveColor = scheme.accent.scale(0.3);
        vent.material = ventMat;
      }
    }
  }
  
  private addACUnits(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number
  ): void {
    // Add scattered AC units on building facade (window units)
    const numUnits = 5 + Math.floor(Math.random() * 15);
    
    for (let i = 0; i < numUnits; i++) {
      const unitWidth = 1.5 + Math.random() * 0.5;
      const unitHeight = 1 + Math.random() * 0.3;
      const unitDepth = 0.8 + Math.random() * 0.4;
      
      const acUnit = BABYLON.MeshBuilder.CreateBox(
        `${building.name}-ac-${i}`,
        { width: unitWidth, height: unitHeight, depth: unitDepth },
        this.scene
      );
      
      // Scatter across facade
      const xPos = (Math.random() - 0.5) * width * 0.8;
      const yPos = height * (0.1 + Math.random() * 0.8);
      acUnit.position.set(xPos, yPos, depth / 2 + unitDepth / 2);
      acUnit.parent = building;
      
      // Weathered metal material
      const acMat = new BABYLON.StandardMaterial(`${building.name}-ac-mat-${i}`, this.scene);
      acMat.diffuseColor = new BABYLON.Color3(0.22, 0.22, 0.24);
      acMat.specularColor = new BABYLON.Color3(0.25, 0.25, 0.27);
      acUnit.material = acMat;
      
      // Add grille detail
      const grille = BABYLON.MeshBuilder.CreateBox(
        `${building.name}-grille-${i}`,
        { width: unitWidth * 0.7, height: unitHeight * 0.6, depth: 0.1 },
        this.scene
      );
      grille.position.set(0, 0, unitDepth / 2 + 0.05);
      grille.parent = acUnit;
      
      const grilleMat = this.getMaterial('ac-grille-dark', () => {
        const mat = new BABYLON.StandardMaterial('ac-grille-dark', this.scene);
        mat.diffuseColor = new BABYLON.Color3(0.08, 0.08, 0.1);
        return mat;
      });
      grille.material = grilleMat;
    }
  }
  
  private addScaffolding(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number
  ): void {
    // Add temporary scaffolding structure on building facade
    const scaffoldWidth = width * (0.3 + Math.random() * 0.4);
    const scaffoldHeight = height * (0.4 + Math.random() * 0.3);
    const numLevels = 4 + Math.floor(Math.random() * 4);
    const levelHeight = scaffoldHeight / numLevels;
    
    const scaffoldXPos = (Math.random() - 0.5) * width * 0.5;
    const scaffoldYPos = height * (0.1 + Math.random() * 0.3);
    
    // Create vertical poles
    const numPoles = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < numPoles; i++) {
      const pole = BABYLON.MeshBuilder.CreateCylinder(
        `${building.name}-scaffold-pole-${i}`,
        { height: scaffoldHeight, diameter: 0.3 },
        this.scene
      );
      const xOffset = -scaffoldWidth / 2 + (i * scaffoldWidth / (numPoles - 1));
      pole.position.set(
        scaffoldXPos + xOffset,
        scaffoldYPos + scaffoldHeight / 2,
        depth / 2 + 2
      );
      pole.parent = building;
      
      const poleMat = this.getMaterial('scaffold-metal', () => {
        const mat = new BABYLON.StandardMaterial('scaffold-metal', this.scene);
        mat.diffuseColor = new BABYLON.Color3(0.35, 0.3, 0.25); // Yellow-brown rust
        mat.specularColor = new BABYLON.Color3(0.2, 0.2, 0.18);
        return mat;
      });
      pole.material = poleMat;
    }
    
    // Create horizontal platforms at each level
    for (let level = 0; level < numLevels; level++) {
      const platform = BABYLON.MeshBuilder.CreateBox(
        `${building.name}-scaffold-platform-${level}`,
        { width: scaffoldWidth, height: 0.2, depth: 3 },
        this.scene
      );
      platform.position.set(
        scaffoldXPos,
        scaffoldYPos + (level * levelHeight),
        depth / 2 + 2
      );
      platform.parent = building;
      
      const platformMat = this.getMaterial('scaffold-platform', () => {
        const mat = new BABYLON.StandardMaterial('scaffold-platform', this.scene);
        mat.diffuseColor = new BABYLON.Color3(0.25, 0.25, 0.27);
        mat.specularColor = new BABYLON.Color3(0.15, 0.15, 0.17);
        return mat;
      });
      platform.material = platformMat;
    }
  }
  
  private addWireMeshes(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number
  ): void {
    // Add chain link fence / wire mesh panels on building sections
    const numMeshes = 2 + Math.floor(Math.random() * 3);
    
    for (let i = 0; i < numMeshes; i++) {
      const meshWidth = 8 + Math.random() * 10;
      const meshHeight = 10 + Math.random() * 15;
      
      const wireMesh = BABYLON.MeshBuilder.CreatePlane(
        `${building.name}-wiremesh-${i}`,
        { width: meshWidth, height: meshHeight },
        this.scene
      );
      
      // Position on facade
      const xPos = (Math.random() - 0.5) * width * 0.6;
      const yPos = height * (0.1 + Math.random() * 0.4);
      wireMesh.position.set(xPos, yPos, depth / 2 + 0.5);
      wireMesh.parent = building;
      
      // Semi-transparent mesh material
      const meshMat = new BABYLON.StandardMaterial(`${building.name}-mesh-mat-${i}`, this.scene);
      meshMat.diffuseColor = new BABYLON.Color3(0.2, 0.2, 0.22);
      meshMat.specularColor = new BABYLON.Color3(0.3, 0.3, 0.32);
      meshMat.alpha = 0.6;
      meshMat.backFaceCulling = false;
      wireMesh.material = meshMat;
      
      // Add support frame
      const frameThickness = 0.3;
      const frame = BABYLON.MeshBuilder.CreateBox(
        `${building.name}-mesh-frame-${i}`,
        { width: meshWidth + frameThickness, height: meshHeight + frameThickness, depth: frameThickness },
        this.scene
      );
      frame.position.set(0, 0, -0.3);
      frame.parent = wireMesh;
      
      const frameMat = this.getMaterial('mesh-frame-metal', () => {
        const mat = new BABYLON.StandardMaterial('mesh-frame-metal', this.scene);
        mat.diffuseColor = new BABYLON.Color3(0.3, 0.25, 0.2);
        mat.specularColor = new BABYLON.Color3(0.25, 0.25, 0.22);
        return mat;
      });
      frame.material = frameMat;
    }
  }
  
  private addHangingLaundry(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number
  ): void {
    // Add hanging laundry lines between building sections (residential only)
    const numLines = 3 + Math.floor(Math.random() * 5);
    
    for (let i = 0; i < numLines; i++) {
      // Clothesline cable
      const lineLength = 5 + Math.random() * 8;
      const line = BABYLON.MeshBuilder.CreateCylinder(
        `${building.name}-laundry-line-${i}`,
        { height: lineLength, diameter: 0.08 },
        this.scene
      );
      line.rotation.z = Math.PI / 2; // Horizontal
      
      const xPos = (Math.random() - 0.5) * width * 0.6;
      const yPos = height * (0.3 + Math.random() * 0.5);
      const zPos = depth / 2 + 2;
      line.position.set(xPos, yPos, zPos);
      line.parent = building;
      
      const lineMat = this.getMaterial('laundry-line-cable', () => {
        const mat = new BABYLON.StandardMaterial('laundry-line-cable', this.scene);
        mat.diffuseColor = new BABYLON.Color3(0.15, 0.15, 0.15);
        return mat;
      });
      line.material = lineMat;
      
      // Add 2-4 clothing items on line
      const numClothes = 2 + Math.floor(Math.random() * 3);
      const clothColors = [
        new BABYLON.Color3(0.8, 0.2, 0.2), // Red
        new BABYLON.Color3(0.2, 0.3, 0.8), // Blue
        new BABYLON.Color3(0.9, 0.9, 0.9), // White
        new BABYLON.Color3(0.3, 0.6, 0.3), // Green
        new BABYLON.Color3(0.7, 0.7, 0.2)  // Yellow
      ];
      
      for (let c = 0; c < numClothes; c++) {
        const cloth = BABYLON.MeshBuilder.CreatePlane(
          `${building.name}-cloth-${i}-${c}`,
          { width: 1.2, height: 1.5 },
          this.scene
        );
        cloth.position.set(-lineLength / 2 + (c * lineLength / numClothes), -0.8, 0);
        cloth.parent = line;
        
        const clothMat = new BABYLON.StandardMaterial(`${building.name}-cloth-mat-${i}-${c}`, this.scene);
        const clothColor = clothColors[Math.floor(Math.random() * clothColors.length)];
        clothMat.diffuseColor = clothColor;
        clothMat.backFaceCulling = false;
        cloth.material = clothMat;
      }
    }
  }
  
  private addEmissiveEdgeStrips(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number,
    accentColor: BABYLON.Color3
  ): void {
    // Vertical edge strips on building corners
    const stripWidth = 1.5;
    const stripDepth = 1.5;
    
    const corners = [
      { x: -width / 2 + stripWidth / 2, z: -depth / 2 + stripDepth / 2 },
      { x: width / 2 - stripWidth / 2, z: -depth / 2 + stripDepth / 2 },
      { x: -width / 2 + stripWidth / 2, z: depth / 2 - stripDepth / 2 },
      { x: width / 2 - stripWidth / 2, z: depth / 2 - stripDepth / 2 },
    ];
    
    corners.forEach((corner, i) => {
      const strip = BABYLON.MeshBuilder.CreateBox(
        `${building.name}-edge-${i}`,
        { width: stripWidth, height: height * 0.9, depth: stripDepth },
        this.scene
      );
      strip.position.set(corner.x, height / 2, corner.z);
      strip.parent = building;
      
      const stripMat = new BABYLON.StandardMaterial(`${building.name}-edge-mat-${i}`, this.scene);
      const baseEmissive = accentColor.scale(0.8);
      stripMat.emissiveColor = baseEmissive.clone();
      stripMat.diffuseColor = accentColor.scale(0.3);
      strip.material = stripMat;
      
      // Animated pulsing glow effect
      const pulseSpeed = 2 + Math.random() * 2; // Random pulse speed
      const pulsePhase = Math.random() * Math.PI * 2; // Random phase offset
      const observer = this.scene.onBeforeRenderObservable.add(() => {
        const time = performance.now() / 1000;
        const pulse = (Math.sin(time * pulseSpeed + pulsePhase) + 1) / 2; // 0 to 1
        const intensity = 0.5 + pulse * 0.5; // 0.5 to 1.0
        stripMat.emissiveColor = baseEmissive.scale(intensity);
      });
      
      if (observer) this.animationObservers.push(observer);
    });
  }
  
  private addWindowLightingPattern(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number,
    accentColor: BABYLON.Color3
  ): void {
    // Add glowing window pattern on building faces
    const windowSize = 3;
    const windowSpacing = 8;
    const rows = Math.floor(height / windowSpacing);
    const cols = Math.floor(width / windowSpacing);
    
    // Only add windows to front face for performance
    for (let row = 1; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        // 70% of windows are lit
        if (Math.random() > 0.7) continue;
        
        const window = BABYLON.MeshBuilder.CreatePlane(
          `${building.name}-window-${row}-${col}`,
          { width: windowSize, height: windowSize },
          this.scene
        );
        
        window.position.set(
          -width / 2 + col * windowSpacing + windowSpacing / 2,
          row * windowSpacing,
          depth / 2 + 0.1 // Slightly in front of building face
        );
        window.parent = building;
        
        const windowMat = new BABYLON.StandardMaterial(`${building.name}-window-mat-${row}-${col}`, this.scene);
        windowMat.emissiveColor = accentColor.scale(0.6);
        windowMat.diffuseColor = new BABYLON.Color3(0, 0, 0);
        windowMat.backFaceCulling = false;
        window.material = windowMat;
      }
    }
  }
  
  private addRooftopDetails(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number
  ): void {
    const rooftopY = height;
    
    // Satellite dish
    if (Math.random() > 0.5) {
      const dish = BABYLON.MeshBuilder.CreateSphere(
        `${building.name}-dish`,
        { diameter: 8, segments: 8 },
        this.scene
      );
      dish.scaling.y = 0.3; // Flatten to dish shape
      dish.position.set(
        width / 4,
        rooftopY + 4,
        depth / 4
      );
      dish.rotation.x = Math.PI / 4;
      dish.parent = building;
      
      const dishMat = new BABYLON.StandardMaterial(`${building.name}-dish-mat`, this.scene);
      dishMat.diffuseColor = new BABYLON.Color3(0.4, 0.4, 0.45);
      dishMat.specularColor = new BABYLON.Color3(0.6, 0.6, 0.7);
      dish.material = dishMat;
    }
    
    // AC units
    const numACUnits = Math.floor(Math.random() * 3) + 1;
    for (let i = 0; i < numACUnits; i++) {
      const acUnit = BABYLON.MeshBuilder.CreateBox(
        `${building.name}-ac-${i}`,
        { width: 4, height: 3, depth: 3 },
        this.scene
      );
      acUnit.position.set(
        -width / 3 + i * 10,
        rooftopY + 1.5,
        -depth / 4
      );
      acUnit.parent = building;
      
      const acMat = new BABYLON.StandardMaterial(`${building.name}-ac-mat-${i}`, this.scene);
      acMat.diffuseColor = new BABYLON.Color3(0.3, 0.3, 0.3);
      acUnit.material = acMat;
    }
    
    // Communication antenna with blinking light
    if (Math.random() > 0.4) {
      const antenna = BABYLON.MeshBuilder.CreateCylinder(
        `${building.name}-antenna`,
        { height: 30, diameter: 1.2 },
        this.scene
      );
      antenna.position.set(0, rooftopY + 15, 0);
      antenna.parent = building;
      
      const antennaMat = new BABYLON.StandardMaterial(`${building.name}-antenna-mat`, this.scene);
      antennaMat.diffuseColor = new BABYLON.Color3(0.3, 0.3, 0.35);
      antenna.material = antennaMat;
      
      // Blinking red light on top with animation
      const light = BABYLON.MeshBuilder.CreateSphere(
        `${building.name}-antenna-light`,
        { diameter: 2 },
        this.scene
      );
      light.position.set(0, rooftopY + 31, 0);
      light.parent = building;
      
      const lightMat = new BABYLON.StandardMaterial(`${building.name}-antenna-light-mat`, this.scene);
      lightMat.emissiveColor = new BABYLON.Color3(1, 0, 0);
      light.material = lightMat;
      
      // Animate blinking with observable
      let blinkState = true;
      const observer = this.scene.onBeforeRenderObservable.add(() => {
        if (Math.random() < 0.02) { // 2% chance each frame to toggle
          blinkState = !blinkState;
          lightMat.emissiveColor = blinkState ? new BABYLON.Color3(1, 0, 0) : new BABYLON.Color3(0.2, 0, 0);
        }
      });
      
      if (observer) this.animationObservers.push(observer);
    }
  }
  
  private addNeonSigns(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number,
    accentColor: BABYLON.Color3
  ): void {
    // MASSIVELY UPGRADED: Add multiple large neon signs covering building facades
    const numSigns = 2 + Math.floor(Math.random() * 3); // 2-4 signs
    
    const neonColors = [
      new BABYLON.Color3(1, 0.1, 0.4),    // Hot pink
      new BABYLON.Color3(0, 1, 1),        // Cyan
      new BABYLON.Color3(0, 1, 0.3),      // Neon green
      new BABYLON.Color3(1, 0.8, 0),      // Yellow-orange
      new BABYLON.Color3(0.6, 0, 1),      // Purple
      accentColor                         // Building accent
    ];
    
    for (let i = 0; i < numSigns; i++) {
      // MASSIVE signs - covering significant facade area
      const signHeight = 15 + Math.random() * 25; // 15-40 units tall
      const signWidth = width * (0.7 + Math.random() * 0.25); // 70-95% of building width
      
      const sign = BABYLON.MeshBuilder.CreatePlane(
        `${building.name}-neon-sign-${i}`,
        { width: signWidth, height: signHeight },
        this.scene
      );
      
      // Position signs at different heights to stack them
      const verticalPos = (height * 0.2) + (i * height * 0.25);
      sign.position.set(
        0,
        verticalPos,
        depth / 2 + 0.8 // Jutting out from facade
      );
      sign.parent = building;
      
      // Vibrant glowing material with intense emissive
      const color = neonColors[Math.floor(Math.random() * neonColors.length)];
      const signMat = new BABYLON.StandardMaterial(`${building.name}-neon-sign-mat-${i}`, this.scene);
      signMat.emissiveColor = color.scale(1.2); // Intensely bright
      signMat.diffuseColor = new BABYLON.Color3(0, 0, 0);
      signMat.backFaceCulling = false;
      signMat.alpha = 0.9;
      sign.material = signMat;
      
      // Add animated pulsing/flickering effect
      const pulseSpeed = 3 + Math.random() * 4;
      const baseIntensity = 0.8 + Math.random() * 0.4;
      const observer = this.scene.onBeforeRenderObservable.add(() => {
        const time = performance.now() / 1000;
        
        // Occasional flicker for authenticity
        const flicker = Math.random() < 0.02 ? Math.random() * 0.5 : 1.0;
        
        // Pulsing glow
        const pulse = (Math.sin(time * pulseSpeed) + 1) / 2;
        const intensity = (baseIntensity + pulse * 0.3) * flicker;
        
        signMat.emissiveColor = color.scale(intensity * 1.2);
      });
      
      if (observer) this.animationObservers.push(observer);
      
      // Add neon tube frames around signs for extra detail
      this.addNeonFrame(sign, signWidth, signHeight, color, building.name, i);
    }
  }
  
  private addNeonFrame(
    sign: BABYLON.Mesh,
    width: number,
    height: number,
    color: BABYLON.Color3,
    buildingName: string,
    index: number
  ): void {
    // Add glowing neon tubes around sign perimeter
    const tubeRadius = 0.3;
    const tubeSegments = 8;
    
    // Top and bottom horizontal tubes
    for (let side = 0; side < 2; side++) {
      const y = side === 0 ? height / 2 : -height / 2;
      const tube = BABYLON.MeshBuilder.CreateCylinder(
        `${buildingName}-neon-frame-h-${index}-${side}`,
        { height: width, diameter: tubeRadius * 2, tessellation: tubeSegments },
        this.scene
      );
      tube.rotation.z = Math.PI / 2;
      tube.position.set(0, y, 0.2);
      tube.parent = sign;
      
      const tubeMat = this.getMaterial(`neon-tube-${color.toHexString()}`, () => {
        const mat = new BABYLON.StandardMaterial(`neon-tube-${color.toHexString()}`, this.scene);
        mat.emissiveColor = color.scale(1.5);
        mat.diffuseColor = color.scale(0.3);
        return mat;
      });
      tube.material = tubeMat;
    }
    
    // Left and right vertical tubes
    for (let side = 0; side < 2; side++) {
      const x = side === 0 ? -width / 2 : width / 2;
      const tube = BABYLON.MeshBuilder.CreateCylinder(
        `${buildingName}-neon-frame-v-${index}-${side}`,
        { height: height, diameter: tubeRadius * 2, tessellation: tubeSegments },
        this.scene
      );
      tube.position.set(x, 0, 0.2);
      tube.parent = sign;
      
      const tubeMat = this.getMaterial(`neon-tube-${color.toHexString()}`, () => {
        const mat = new BABYLON.StandardMaterial(`neon-tube-${color.toHexString()}`, this.scene);
        mat.emissiveColor = color.scale(1.5);
        mat.diffuseColor = color.scale(0.3);
        return mat;
      });
      tube.material = tubeMat;
    }
  }
  
  private addHolographicBillboards(
    building: BABYLON.Mesh,
    width: number,
    height: number,
    depth: number
  ): void {
    // MASSIVELY UPGRADED: Add multiple large holographic projections jutting from buildings
    const numBillboards = 1 + Math.floor(Math.random() * 2); // 1-2 billboards
    
    const holoColors = [
      new BABYLON.Color3(0, 1, 1),      // Cyan
      new BABYLON.Color3(1, 0, 1),      // Magenta
      new BABYLON.Color3(0, 1, 0.5),    // Green-cyan
      new BABYLON.Color3(1, 0.5, 0),    // Orange
      new BABYLON.Color3(0.5, 0, 1),    // Purple
    ];
    
    for (let i = 0; i < numBillboards; i++) {
      // MASSIVE billboards covering huge facade areas
      const billboardWidth = depth * (1.2 + Math.random() * 0.5); // Wider than building depth
      const billboardHeight = 30 + Math.random() * 40; // 30-70 units tall
      
      // Main holographic display
      const billboard = BABYLON.MeshBuilder.CreatePlane(
        `${building.name}-holo-billboard-${i}`,
        { width: billboardWidth, height: billboardHeight },
        this.scene
      );
      
      // Position on building side, jutting out dramatically
      const side = i % 2 === 0 ? 1 : -1; // Alternate sides
      const verticalPos = height * (0.3 + i * 0.25);
      billboard.position.set(
        side * (width / 2 + 2), // Jutting out from side
        verticalPos,
        0
      );
      billboard.rotation.y = side === 1 ? -Math.PI / 2 : Math.PI / 2;
      billboard.parent = building;
      
      // Glowing holographic material
      const holoColor = holoColors[Math.floor(Math.random() * holoColors.length)];
      const billboardMat = new BABYLON.StandardMaterial(`${building.name}-holo-mat-${i}`, this.scene);
      billboardMat.emissiveColor = holoColor.scale(1.0);
      billboardMat.alpha = 0.6; // Semi-transparent holographic
      billboardMat.diffuseColor = new BABYLON.Color3(0, 0, 0);
      billboardMat.backFaceCulling = false;
      billboard.material = billboardMat;
      
      // Add animated scanline/glitch effect
      const scanSpeed = 2 + Math.random() * 3;
      const observer = this.scene.onBeforeRenderObservable.add(() => {
        const time = performance.now() / 1000;
        
        // Scanline pulse
        const scan = (Math.sin(time * scanSpeed) + 1) / 2;
        
        // Random glitch flicker
        const glitch = Math.random() < 0.01 ? 0.3 + Math.random() * 0.4 : 1.0;
        
        // Animate intensity and alpha for holographic shimmer
        const intensity = (0.7 + scan * 0.3) * glitch;
        billboardMat.emissiveColor = holoColor.scale(intensity);
        billboardMat.alpha = 0.5 + scan * 0.2;
      });
      
      if (observer) this.animationObservers.push(observer);
      
      // Add support frame structure jutting from building
      this.addBillboardSupport(billboard, billboardWidth, billboardHeight, side, building.name, i);
      
      // Add holographic projection lines
      this.addHolographicScanlines(billboard, billboardWidth, billboardHeight, holoColor, building.name, i);
    }
  }
  
  private addBillboardSupport(
    billboard: BABYLON.Mesh,
    width: number,
    height: number,
    side: number,
    buildingName: string,
    index: number
  ): void {
    // Add metal support frame extending from building
    const frameThickness = 0.8;
    const frameDepth = 4; // Extends out from building
    
    // Vertical support beams
    for (let i = 0; i < 2; i++) {
      const x = i === 0 ? -width / 2 + 2 : width / 2 - 2;
      const beam = BABYLON.MeshBuilder.CreateBox(
        `${buildingName}-billboard-support-v-${index}-${i}`,
        { width: frameThickness, height: height, depth: frameThickness },
        this.scene
      );
      beam.position.set(x, 0, 0);
      beam.parent = billboard;
      
      const beamMat = this.getMaterial('billboard-support-metal', () => {
        const mat = new BABYLON.StandardMaterial('billboard-support-metal', this.scene);
        mat.diffuseColor = new BABYLON.Color3(0.3, 0.3, 0.35);
        mat.specularColor = new BABYLON.Color3(0.5, 0.5, 0.5);
        return mat;
      });
      beam.material = beamMat;
    }
    
    // Horizontal support arms extending from building
    for (let i = 0; i < 3; i++) {
      const y = -height / 2 + (height * i / 2);
      const arm = BABYLON.MeshBuilder.CreateBox(
        `${buildingName}-billboard-arm-${index}-${i}`,
        { width: frameThickness, height: frameThickness, depth: frameDepth },
        this.scene
      );
      arm.position.set(-width / 2, y, side * frameDepth / 2);
      arm.parent = billboard;
      
      const armMat = this.getMaterial('billboard-support-metal', () => {
        const mat = new BABYLON.StandardMaterial('billboard-support-metal', this.scene);
        mat.diffuseColor = new BABYLON.Color3(0.3, 0.3, 0.35);
        mat.specularColor = new BABYLON.Color3(0.5, 0.5, 0.5);
        return mat;
      });
      arm.material = armMat;
    }
  }
  
  private addHolographicScanlines(
    billboard: BABYLON.Mesh,
    width: number,
    height: number,
    color: BABYLON.Color3,
    buildingName: string,
    index: number
  ): void {
    // Add horizontal scanline strips for holographic effect
    const numLines = 8;
    const lineHeight = 0.3;
    
    for (let i = 0; i < numLines; i++) {
      const y = -height / 2 + (height * i / (numLines - 1));
      const line = BABYLON.MeshBuilder.CreatePlane(
        `${buildingName}-scanline-${index}-${i}`,
        { width: width * 0.9, height: lineHeight },
        this.scene
      );
      line.position.set(0, y, 0.1); // Slightly in front
      line.parent = billboard;
      
      const lineMat = new BABYLON.StandardMaterial(`${buildingName}-scanline-mat-${index}-${i}`, this.scene);
      lineMat.emissiveColor = color.scale(1.5);
      lineMat.alpha = 0.3;
      lineMat.backFaceCulling = false;
      line.material = lineMat;
    }
  }
  
  private createStreetLights() {
    const gridSize = 400;
    const lightSpacing = 150; // Much wider spacing
    
    let lightCount = 0;
    const MAX_POINT_LIGHTS = 6; // CRITICAL: Limit to 6 actual lights to avoid shader overflow
    
    // Lights along horizontal roads only (simpler)
    for (let z = -this.worldHeight / 2; z <= this.worldHeight / 2; z += gridSize) {
      for (let x = -this.worldWidth / 2; x <= this.worldWidth / 2; x += lightSpacing) {
        // Only create actual point lights for the first 6 streetlights
        const createPointLight = lightCount < MAX_POINT_LIGHTS;
        this.createStreetLight(new BABYLON.Vector3(x, 0, z), createPointLight);
        if (createPointLight) lightCount++;
      }
    }
    
    console.log(`✅ Created ${this.streetLights.length} streetlight poles with only ${lightCount} actual point lights`);
  }
  
  private createStreetLight(position: BABYLON.Vector3, createPointLight: boolean): void {
    // Simple pole with light
    const pole = BABYLON.MeshBuilder.CreateCylinder(
      `light-${this.streetLights.length}`,
      { height: 30, diameter: 1.5 },
      this.scene
    );
    pole.position.set(position.x, 15, position.z);
    
    const poleMat = new BABYLON.StandardMaterial(`poleMat-${this.streetLights.length}`, this.scene);
    poleMat.diffuseColor = new BABYLON.Color3(0.2, 0.2, 0.25);
    poleMat.maxSimultaneousLights = 2; // Limit lights per material
    pole.material = poleMat;
    
    // Glowing top (emissive only - no actual light needed for visual effect)
    const light = BABYLON.MeshBuilder.CreateSphere(
      `${pole.name}-bulb`,
      { diameter: 4 },
      this.scene
    );
    light.position.set(0, 17, 0);
    light.parent = pole;
    
    const lightColors = [
      new BABYLON.Color3(0, 0.8, 1),
      new BABYLON.Color3(1, 0, 0.8),
      new BABYLON.Color3(0, 1, 0.5),
    ];
    
    const color = lightColors[Math.floor(Math.random() * lightColors.length)];
    
    const lightMat = new BABYLON.StandardMaterial(`${pole.name}-lightMat`, this.scene);
    lightMat.emissiveColor = color;
    lightMat.maxSimultaneousLights = 0; // No lights needed - it's emissive
    light.material = lightMat;
    
    // Only create point light for FIRST FEW streetlights to avoid shader overflow
    if (createPointLight) {
      const pointLight = new BABYLON.PointLight(
        `${pole.name}-pointlight`,
        new BABYLON.Vector3(position.x, 32, position.z),
        this.scene
      );
      pointLight.diffuse = color;
      pointLight.intensity = 0.6; // Slightly brighter since we have fewer
      pointLight.range = 150; // Wider range to compensate
    }
    
    this.streetLights.push(pole);
  }
  
  private createVerticalInfrastructure() {
    console.log('🏗️ Building vertical infrastructure layer...');
    
    // Create skybridges between buildings
    this.createSkybridges();
    
    // Add industrial pipes along buildings
    this.createIndustrialPipes();
    
    // String power cables between buildings
    this.createPowerCables();
    
    console.log(`✅ Vertical infrastructure complete: ${this.infrastructure.length} elements`);
  }
  
  private createSkybridges() {
    const gridSize = 400;
    let bridgeCount = 0;
    const MAX_BRIDGES = 15;
    
    // Randomly connect adjacent buildings with skybridges
    for (let z = -this.worldHeight / 2; z <= this.worldHeight / 2 - gridSize; z += gridSize) {
      for (let x = -this.worldWidth / 2; x <= this.worldWidth / 2 - gridSize; x += gridSize) {
        if (bridgeCount >= MAX_BRIDGES) break;
        if (Math.random() < 0.3) { // 30% chance of skybridge
          
          const height = 60 + Math.random() * 80; // Random height between 60-140 units
          const direction = Math.random() < 0.5 ? 'horizontal' : 'vertical';
          
          if (direction === 'horizontal') {
            // Bridge spanning horizontally
            const bridge = BABYLON.MeshBuilder.CreateBox(
              `skybridge-h-${x}-${z}`,
              { width: gridSize * 0.8, height: 3, depth: 8 },
              this.scene
            );
            bridge.position.set(x + gridSize / 2, height, z);
            
            const bridgeMat = new BABYLON.StandardMaterial(`skybridge-mat-${bridgeCount}`, this.scene);
            bridgeMat.diffuseColor = new BABYLON.Color3(0.2, 0.2, 0.25);
            bridgeMat.emissiveColor = new BABYLON.Color3(0, 0.3, 0.5).scale(0.2);
            bridge.material = bridgeMat;
            
            // Add neon railings
            this.addBridgeRailings(bridge, gridSize * 0.8, 8, new BABYLON.Color3(0, 0.8, 1));
            
            this.infrastructure.push(bridge);
          } else {
            // Bridge spanning vertically
            const bridge = BABYLON.MeshBuilder.CreateBox(
              `skybridge-v-${x}-${z}`,
              { width: 8, height: 3, depth: gridSize * 0.8 },
              this.scene
            );
            bridge.position.set(x, height, z + gridSize / 2);
            
            const bridgeMat = new BABYLON.StandardMaterial(`skybridge-mat-${bridgeCount}`, this.scene);
            bridgeMat.diffuseColor = new BABYLON.Color3(0.2, 0.2, 0.25);
            bridgeMat.emissiveColor = new BABYLON.Color3(0, 0.3, 0.5).scale(0.2);
            bridge.material = bridgeMat;
            
            // Add neon railings
            this.addBridgeRailings(bridge, 8, gridSize * 0.8, new BABYLON.Color3(0, 1, 0.8));
            
            this.infrastructure.push(bridge);
          }
          
          bridgeCount++;
        }
      }
    }
  }
  
  private addBridgeRailings(bridge: BABYLON.Mesh, width: number, depth: number, color: BABYLON.Color3) {
    // Left railing
    const leftRailing = BABYLON.MeshBuilder.CreateBox(
      `${bridge.name}-railing-L`,
      { width: width, height: 2, depth: 0.3 },
      this.scene
    );
    leftRailing.position.set(0, 2.5, -depth / 2);
    leftRailing.parent = bridge;
    
    const railingMat = new BABYLON.StandardMaterial(`${bridge.name}-railing-mat`, this.scene);
    railingMat.emissiveColor = color.scale(0.6);
    leftRailing.material = railingMat;
    
    // Right railing
    const rightRailing = BABYLON.MeshBuilder.CreateBox(
      `${bridge.name}-railing-R`,
      { width: width, height: 2, depth: 0.3 },
      this.scene
    );
    rightRailing.position.set(0, 2.5, depth / 2);
    rightRailing.parent = bridge;
    rightRailing.material = railingMat;
  }
  
  private createIndustrialPipes() {
    const gridSize = 400;
    let pipeCount = 0;
    const MAX_PIPES = 20;
    
    // Add vertical pipes along building walls
    for (let z = -this.worldHeight / 2; z <= this.worldHeight / 2; z += gridSize) {
      for (let x = -this.worldWidth / 2; x <= this.worldWidth / 2; x += gridSize) {
        if (pipeCount >= MAX_PIPES) break;
        if (Math.random() < 0.4) { // 40% chance of pipes
          
          const height = 80 + Math.random() * 120;
          const numPipes = Math.floor(Math.random() * 3) + 1;
          
          for (let i = 0; i < numPipes; i++) {
            const offsetX = (Math.random() - 0.5) * 30;
            const offsetZ = (Math.random() - 0.5) * 30;
            
            const pipe = BABYLON.MeshBuilder.CreateCylinder(
              `pipe-${pipeCount}-${i}`,
              { height: height, diameter: 1.5 + Math.random() * 1 },
              this.scene
            );
            pipe.position.set(x + offsetX, height / 2, z + offsetZ);
            
            const pipeMat = new BABYLON.StandardMaterial(`pipe-mat-${pipeCount}`, this.scene);
            const pipeType = Math.random();
            if (pipeType < 0.5) {
              // Industrial grey pipe
              pipeMat.diffuseColor = new BABYLON.Color3(0.3, 0.3, 0.35);
              pipeMat.specularColor = new BABYLON.Color3(0.5, 0.5, 0.5); // Metallic sheen
            } else {
              // Coolant pipe with glow
              pipeMat.diffuseColor = new BABYLON.Color3(0.1, 0.3, 0.4);
              pipeMat.emissiveColor = new BABYLON.Color3(0, 0.6, 0.8).scale(0.3);
            }
            pipe.material = pipeMat;
            
            // Add junction boxes randomly
            if (Math.random() < 0.3) {
              const junction = BABYLON.MeshBuilder.CreateBox(
                `junction-${pipeCount}-${i}`,
                { width: 4, height: 4, depth: 4 },
                this.scene
              );
              junction.position.set(0, Math.random() * height - height / 2, 0);
              junction.parent = pipe;
              
              const junctionMat = new BABYLON.StandardMaterial(`junction-mat-${pipeCount}`, this.scene);
              junctionMat.diffuseColor = new BABYLON.Color3(0.25, 0.25, 0.3);
              junctionMat.emissiveColor = new BABYLON.Color3(1, 0.3, 0).scale(0.2);
              junction.material = junctionMat;
            }
            
            this.infrastructure.push(pipe);
          }
          
          pipeCount++;
        }
      }
    }
  }
  
  private createPowerCables() {
    const gridSize = 400;
    let cableCount = 0;
    const MAX_CABLES = 25;
    
    // String cables between buildings
    for (let z = -this.worldHeight / 2; z <= this.worldHeight / 2; z += gridSize) {
      for (let x = -this.worldWidth / 2; x <= this.worldWidth / 2 - gridSize; x += gridSize) {
        if (cableCount >= MAX_CABLES) break;
        if (Math.random() < 0.5) { // 50% chance of cables
          
          const height1 = 40 + Math.random() * 60;
          const height2 = 40 + Math.random() * 60;
          const numCables = Math.floor(Math.random() * 3) + 1;
          
          for (let i = 0; i < numCables; i++) {
            const start = new BABYLON.Vector3(x, height1, z + (i - 1) * 3);
            const end = new BABYLON.Vector3(x + gridSize, height2, z + (i - 1) * 3);
            
            // Create sagging cable using path
            const midPoint = BABYLON.Vector3.Lerp(start, end, 0.5);
            const sag = 10 + Math.random() * 15; // Cable sag
            midPoint.y -= sag;
            
            const path = [start, midPoint, end];
            const cable = BABYLON.MeshBuilder.CreateTube(
              `cable-${cableCount}-${i}`,
              { path: path, radius: 0.3, tessellation: 8 },
              this.scene
            );
            
            const cableMat = new BABYLON.StandardMaterial(`cable-mat-${cableCount}`, this.scene);
            cableMat.diffuseColor = new BABYLON.Color3(0.15, 0.15, 0.18);
            cable.material = cableMat;
            
            this.infrastructure.push(cable);
          }
          
          // Add junction box at connection point
          if (Math.random() < 0.4) {
            const junctionBox = BABYLON.MeshBuilder.CreateBox(
              `cable-junction-${cableCount}`,
              { width: 3, height: 3, depth: 3 },
              this.scene
            );
            junctionBox.position.set(x + gridSize / 2, (height1 + height2) / 2, z);
            
            const junctionMat = new BABYLON.StandardMaterial(`cable-junction-mat-${cableCount}`, this.scene);
            junctionMat.diffuseColor = new BABYLON.Color3(0.3, 0.3, 0.35);
            junctionMat.emissiveColor = new BABYLON.Color3(1, 0.8, 0).scale(0.3);
            junctionBox.material = junctionMat;
            
            this.infrastructure.push(junctionBox);
          }
          
          cableCount++;
        }
      }
    }
  }
  
  private createLivingCityElements() {
    console.log('🚶 Populating city with life...');
    
    // Add holographic pedestrians
    this.createHolographicCrowds();
    
    // Add flying drone traffic
    this.createDroneTraffic();
    
    // Add elevated monorail system
    this.createMonorailSystem();
    
    console.log(`✅ Living city elements added: ${this.livingElements.length} entities`);
  }
  
  private createHolographicCrowds() {
    const gridSize = 400;
    const MAX_CROWDS = 20;
    let crowdCount = 0;
    
    // Place holographic pedestrian groups along streets
    for (let z = -this.worldHeight / 2; z <= this.worldHeight / 2; z += gridSize) {
      for (let x = -this.worldWidth / 2; x <= this.worldWidth / 2; x += gridSize) {
        if (crowdCount >= MAX_CROWDS) break;
        if (Math.random() < 0.4) { // 40% chance of crowd
          
          const numPedestrians = Math.floor(Math.random() * 4) + 2; // 2-5 people
          
          for (let i = 0; i < numPedestrians; i++) {
            const offsetX = (Math.random() - 0.5) * 30;
            const offsetZ = (Math.random() - 0.5) * 30;
            
            // Create simple holographic person (capsule shape)
            const pedestrian = BABYLON.MeshBuilder.CreateCapsule(
              `holo-ped-${crowdCount}-${i}`,
              { height: 12, radius: 2 },
              this.scene
            );
            pedestrian.position.set(x + offsetX + 20, 6, z + offsetZ + 20);
            
            // Holographic material (semi-transparent cyan/magenta)
            const holoPedMat = new BABYLON.StandardMaterial(`holo-ped-mat-${crowdCount}-${i}`, this.scene);
            const holoColors = [
              new BABYLON.Color3(0, 0.8, 1),     // Cyan
              new BABYLON.Color3(1, 0, 0.8),     // Magenta
              new BABYLON.Color3(0, 1, 0.6),     // Green-cyan
            ];
            const color = holoColors[Math.floor(Math.random() * holoColors.length)];
            holoPedMat.emissiveColor = color.scale(0.8);
            holoPedMat.alpha = 0.4; // Semi-transparent
            holoPedMat.wireframe = Math.random() < 0.3; // 30% wireframe
            pedestrian.material = holoPedMat;
            
            // Animate walking
            this.animateHolographicPedestrian(pedestrian, i * 500);
            
            this.livingElements.push(pedestrian);
          }
          
          crowdCount++;
        }
      }
    }
  }
  
  private animateHolographicPedestrian(ped: BABYLON.Mesh, phaseOffset: number) {
    const startPos = ped.position.clone();
    const walkSpeed = 0.5 + Math.random() * 0.5;
    const walkDirection = Math.random() * Math.PI * 2;
    const walkDistance = 20 + Math.random() * 30;
    
    const observer = this.scene.onBeforeRenderObservable.add(() => {
      const time = (performance.now() + phaseOffset) / 1000;
      
      // Walk back and forth
      const walkProgress = (Math.sin(time * walkSpeed) + 1) / 2; // 0 to 1
      ped.position.x = startPos.x + Math.cos(walkDirection) * walkDistance * (walkProgress - 0.5);
      ped.position.z = startPos.z + Math.sin(walkDirection) * walkDistance * (walkProgress - 0.5);
      
      // Face walking direction
      ped.rotation.y = walkDirection + (walkProgress > 0.5 ? Math.PI : 0);
      
      // Holographic flicker
      if (Math.random() < 0.01) {
        const mat = ped.material as BABYLON.StandardMaterial;
        if (mat) {
          mat.alpha = 0.2 + Math.random() * 0.3;
        }
      }
    });
    
    if (observer) this.animationObservers.push(observer);
  }
  
  private createDroneTraffic() {
    const gridSize = 400;
    const MAX_DRONES = 25;
    let droneCount = 0;
    
    // Create flying drones on patrol routes
    for (let z = -this.worldHeight / 2; z <= this.worldHeight / 2; z += gridSize) {
      for (let x = -this.worldWidth / 2; x <= this.worldWidth / 2; x += gridSize) {
        if (droneCount >= MAX_DRONES) break;
        if (Math.random() < 0.5) { // 50% chance of drone
          
          const droneType = Math.random();
          let droneBody: BABYLON.Mesh;
          
          if (droneType < 0.5) {
            // Delivery drone (box with rotors)
            droneBody = BABYLON.MeshBuilder.CreateBox(
              `drone-${droneCount}`,
              { width: 4, height: 3, depth: 5 },
              this.scene
            );
          } else {
            // Security drone (sphere)
            droneBody = BABYLON.MeshBuilder.CreateSphere(
              `drone-${droneCount}`,
              { diameter: 4 },
              this.scene
            );
          }
          
          const height = 40 + Math.random() * 60;
          droneBody.position.set(x, height, z);
          
          // Drone material
          const droneMat = new BABYLON.StandardMaterial(`drone-mat-${droneCount}`, this.scene);
          droneMat.diffuseColor = new BABYLON.Color3(0.2, 0.2, 0.25);
          droneMat.emissiveColor = new BABYLON.Color3(0, 0.3, 0.6).scale(0.2);
          droneBody.material = droneMat;
          
          // Add blinking light
          const droneLight = BABYLON.MeshBuilder.CreateSphere(
            `drone-light-${droneCount}`,
            { diameter: 0.8 },
            this.scene
          );
          droneLight.position.set(0, -1.5, 0);
          droneLight.parent = droneBody;
          
          const lightMat = new BABYLON.StandardMaterial(`drone-light-mat-${droneCount}`, this.scene);
          lightMat.emissiveColor = new BABYLON.Color3(1, 0, 0);
          droneLight.material = lightMat;
          
          // Animate drone patrol
          this.animateDronePatrol(droneBody, droneCount * 300);
          
          // Animate blinking light
          this.animateDroneLight(droneLight, droneCount * 700);
          
          this.livingElements.push(droneBody);
          droneCount++;
        }
      }
    }
  }
  
  private animateDronePatrol(drone: BABYLON.Mesh, phaseOffset: number) {
    const startPos = drone.position.clone();
    const patrolRadius = 50 + Math.random() * 100;
    const patrolSpeed = 0.3 + Math.random() * 0.4;
    const bobAmount = 3 + Math.random() * 4;
    
    const observer = this.scene.onBeforeRenderObservable.add(() => {
      const time = (performance.now() + phaseOffset) / 1000;
      
      // Circular patrol pattern
      drone.position.x = startPos.x + Math.cos(time * patrolSpeed) * patrolRadius;
      drone.position.z = startPos.z + Math.sin(time * patrolSpeed) * patrolRadius;
      
      // Vertical bobbing
      drone.position.y = startPos.y + Math.sin(time * 2) * bobAmount;
      
      // Face movement direction
      drone.rotation.y = time * patrolSpeed + Math.PI / 2;
    });
    
    if (observer) this.animationObservers.push(observer);
  }
  
  private animateDroneLight(light: BABYLON.Mesh, phaseOffset: number) {
    const observer = this.scene.onBeforeRenderObservable.add(() => {
      const time = (performance.now() + phaseOffset) / 1000;
      const blink = Math.floor(time * 2) % 2 === 0;
      
      const mat = light.material as BABYLON.StandardMaterial;
      if (mat) {
        mat.emissiveColor = blink ? new BABYLON.Color3(1, 0, 0) : new BABYLON.Color3(0.2, 0, 0);
      }
    });
    
    if (observer) this.animationObservers.push(observer);
  }
  
  private createMonorailSystem() {
    console.log('🚝 Building elevated monorail system...');
    
    // Create monorail tracks running through city
    const trackHeight = 50;
    const numTracks = 2;
    
    for (let i = 0; i < numTracks; i++) {
      const z = -this.worldHeight / 2 + (i + 1) * (this.worldHeight / (numTracks + 1));
      
      // Track support pillars
      const numPillars = Math.floor(this.worldWidth / 200);
      for (let p = 0; p < numPillars; p++) {
        const x = -this.worldWidth / 2 + p * 200;
        
        const pillar = BABYLON.MeshBuilder.CreateCylinder(
          `monorail-pillar-${i}-${p}`,
          { height: trackHeight, diameter: 4 },
          this.scene
        );
        pillar.position.set(x, trackHeight / 2, z);
        
        const pillarMat = new BABYLON.StandardMaterial(`monorail-pillar-mat-${i}`, this.scene);
        pillarMat.diffuseColor = new BABYLON.Color3(0.25, 0.25, 0.3);
        pillar.material = pillarMat;
        
        this.infrastructure.push(pillar);
      }
      
      // Elevated track
      const track = BABYLON.MeshBuilder.CreateBox(
        `monorail-track-${i}`,
        { width: this.worldWidth, height: 2, depth: 6 },
        this.scene
      );
      track.position.set(0, trackHeight, z);
      
      const trackMat = new BABYLON.StandardMaterial(`monorail-track-mat-${i}`, this.scene);
      trackMat.diffuseColor = new BABYLON.Color3(0.2, 0.2, 0.25);
      trackMat.emissiveColor = new BABYLON.Color3(0, 0.4, 0.6).scale(0.1);
      track.material = trackMat;
      
      this.infrastructure.push(track);
      
      // Animated train
      const train = BABYLON.MeshBuilder.CreateBox(
        `monorail-train-${i}`,
        { width: 40, height: 8, depth: 12 },
        this.scene
      );
      train.position.set(-this.worldWidth / 2, trackHeight + 5, z);
      
      const trainMat = new BABYLON.StandardMaterial(`monorail-train-mat-${i}`, this.scene);
      trainMat.diffuseColor = new BABYLON.Color3(0.15, 0.15, 0.2);
      trainMat.emissiveColor = new BABYLON.Color3(0, 0.6, 0.9).scale(0.4);
      train.material = trainMat;
      
      // Animate train movement
      this.animateMonorailTrain(train, i * 5000, z);
      
      this.livingElements.push(train);
    }
  }
  
  private animateMonorailTrain(train: BABYLON.Mesh, phaseOffset: number, trackZ: number) {
    const trainSpeed = 0.5;
    
    const observer = this.scene.onBeforeRenderObservable.add(() => {
      const time = (performance.now() + phaseOffset) / 1000;
      
      // Move train along track
      const progress = (time * trainSpeed) % (this.worldWidth * 2);
      train.position.x = -this.worldWidth / 2 + (progress % this.worldWidth);
      
      // Reset to start when reaching end
      if (progress >= this.worldWidth) {
        train.position.x = -this.worldWidth / 2;
      }
    });
    
    if (observer) this.animationObservers.push(observer);
  }
  
  private createStreetLevelDetails() {
    console.log('🏙️ Adding street-level cyberpunk details...');
    const gridSize = 400;
    const propSpacing = 80; // Scatter props every 80 units
    
    let propCount = 0;
    const MAX_PROPS = 30; // Limit props for performance
    
    // Scatter props along horizontal roads
    for (let z = -this.worldHeight / 2; z <= this.worldHeight / 2; z += gridSize) {
      for (let x = -this.worldWidth / 2; x <= this.worldWidth / 2; x += propSpacing) {
        if (propCount >= MAX_PROPS) break;
        
        const randomProp = Math.random();
        const position = new BABYLON.Vector3(x + Math.random() * 20 - 10, 0, z + 20);
        
        if (randomProp < 0.3) {
          this.createVendingMachine(position);
        } else if (randomProp < 0.5) {
          this.createTerminalKiosk(position);
        } else if (randomProp < 0.7) {
          this.createCratesPile(position);
        } else {
          this.createSteamVent(position);
        }
        
        propCount++;
      }
    }
    
    console.log(`✅ Added ${propCount} street-level props`);
  }
  
  private createVendingMachine(position: BABYLON.Vector3): void {
    const machine = BABYLON.MeshBuilder.CreateBox(
      `vending-${position.x}-${position.z}`,
      { width: 8, height: 12, depth: 6 },
      this.scene
    );
    machine.position.set(position.x, 6, position.z);
    
    const machineMat = new BABYLON.StandardMaterial(`vending-mat-${position.x}`, this.scene);
    machineMat.diffuseColor = new BABYLON.Color3(0.2, 0.2, 0.25);
    machineMat.emissiveColor = new BABYLON.Color3(0, 0.6, 0.8).scale(0.3);
    machine.material = machineMat;
    
    // Glowing display panel
    const panel = BABYLON.MeshBuilder.CreatePlane(
      `vending-panel-${position.x}`,
      { width: 6, height: 8 },
      this.scene
    );
    panel.position.set(0, 1, 3.1);
    panel.parent = machine;
    
    const panelMat = new BABYLON.StandardMaterial(`vending-panel-mat-${position.x}`, this.scene);
    panelMat.emissiveColor = new BABYLON.Color3(0, 0.8, 1);
    panel.material = panelMat;
  }
  
  private createTerminalKiosk(position: BABYLON.Vector3): void {
    // Base pedestal
    const base = BABYLON.MeshBuilder.CreateCylinder(
      `terminal-base-${position.x}`,
      { height: 8, diameter: 5 },
      this.scene
    );
    base.position.set(position.x, 4, position.z);
    
    const baseMat = new BABYLON.StandardMaterial(`terminal-base-mat-${position.x}`, this.scene);
    baseMat.diffuseColor = new BABYLON.Color3(0.15, 0.15, 0.2);
    base.material = baseMat;
    
    // Screen
    const screen = BABYLON.MeshBuilder.CreatePlane(
      `terminal-screen-${position.x}`,
      { width: 4, height: 3 },
      this.scene
    );
    screen.position.set(0, 5, 0);
    screen.parent = base;
    
    const screenMat = new BABYLON.StandardMaterial(`terminal-screen-mat-${position.x}`, this.scene);
    const screenColors = [
      new BABYLON.Color3(0, 1, 0),     // Green
      new BABYLON.Color3(0, 0.8, 1),   // Cyan
      new BABYLON.Color3(1, 0, 1),     // Magenta
    ];
    screenMat.emissiveColor = screenColors[Math.floor(Math.random() * screenColors.length)];
    screen.material = screenMat;
  }
  
  private createCratesPile(position: BABYLON.Vector3): void {
    const numCrates = Math.floor(Math.random() * 3) + 1;
    
    for (let i = 0; i < numCrates; i++) {
      const crate = BABYLON.MeshBuilder.CreateBox(
        `crate-${position.x}-${position.z}-${i}`,
        { width: 4 + Math.random() * 2, height: 4 + Math.random() * 2, depth: 4 + Math.random() * 2 },
        this.scene
      );
      
      crate.position.set(
        position.x + Math.random() * 6 - 3,
        2 + i * 3,
        position.z + Math.random() * 6 - 3
      );
      crate.rotation.y = Math.random() * Math.PI;
      
      const crateMat = new BABYLON.StandardMaterial(`crate-mat-${position.x}-${i}`, this.scene);
      crateMat.diffuseColor = new BABYLON.Color3(0.3, 0.25, 0.2);
      crate.material = crateMat;
    }
  }
  
  private createSteamVent(position: BABYLON.Vector3): void {
    // Small grate on ground
    const grate = BABYLON.MeshBuilder.CreatePlane(
      `steam-grate-${position.x}`,
      { width: 4, height: 4 },
      this.scene
    );
    grate.position.set(position.x, 0.1, position.z);
    grate.rotation.x = Math.PI / 2;
    
    const grateMat = new BABYLON.StandardMaterial(`steam-grate-mat-${position.x}`, this.scene);
    grateMat.diffuseColor = new BABYLON.Color3(0.2, 0.2, 0.2);
    grate.material = grateMat;
    
    // Particle system for steam
    const steamParticles = new BABYLON.ParticleSystem(
      `steam-${position.x}`,
      300,
      this.scene
    );
    
    steamParticles.particleTexture = new BABYLON.Texture('https://raw.githubusercontent.com/BabylonJS/Assets/master/textures/flare.png', this.scene);
    steamParticles.emitter = grate.position.clone();
    steamParticles.emitter.y = 0;
    
    steamParticles.minSize = 1;
    steamParticles.maxSize = 4;
    steamParticles.minLifeTime = 1.5;
    steamParticles.maxLifeTime = 3;
    steamParticles.emitRate = 20;
    
    steamParticles.direction1 = new BABYLON.Vector3(-0.5, 3, -0.5);
    steamParticles.direction2 = new BABYLON.Vector3(0.5, 5, 0.5);
    
    steamParticles.color1 = new BABYLON.Color4(0.7, 0.7, 0.7, 0.6);
    steamParticles.color2 = new BABYLON.Color4(0.9, 0.9, 0.9, 0.3);
    steamParticles.colorDead = new BABYLON.Color4(0.5, 0.5, 0.5, 0);
    
    steamParticles.blendMode = BABYLON.ParticleSystem.BLENDMODE_STANDARD;
    steamParticles.start();
  }
  
  private createAtmosphericEffects() {
    // DON'T override fog - BabylonGameEngine already sets the correct purple haze
    // DON'T add extra lights - scene already has proper cyberpunk lighting
    // Total lights: 2 (main scene) + 6 (streetlights) = 8 lights (safe!)
    console.log('✅ Cyberpunk city generation complete (preserving scene fog and lighting)');
  }
  
  dispose() {
    // Remove all animation observers to prevent memory leaks
    this.animationObservers.forEach(observer => {
      this.scene.onBeforeRenderObservable.remove(observer);
    });
    this.animationObservers = [];
    
    // Dispose all meshes
    this.buildings.forEach(b => b.dispose());
    this.roads.forEach(r => r.dispose());
    this.streetLights.forEach(l => l.dispose());
    this.infrastructure.forEach(i => i.dispose());
    this.livingElements.forEach(e => e.dispose());
    
    console.log('✅ Cyberpunk city disposed (cleaned up observers and meshes)');
  }
}
