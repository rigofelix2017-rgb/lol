import * as BABYLON from '@babylonjs/core';

// Create detailed humanoid player mesh (retro low-poly but detailed)
export function createHumanoidPlayerMesh(id: string, scene: BABYLON.Scene): BABYLON.Mesh {
  // Create a retro-style humanoid using simple shapes
  const root = new BABYLON.Mesh(`player-${id}`, scene);
  
  // Body (main torso)
  const body = BABYLON.MeshBuilder.CreateBox(
    `body-${id}`,
    { width: 10, height: 14, depth: 6 },
    scene
  );
  body.position.y = 14;
  body.parent = root;
  
  // Head
  const head = BABYLON.MeshBuilder.CreateBox(
    `head-${id}`,
    { width: 8, height: 8, depth: 8 },
    scene
  );
  head.position.y = 25;
  head.parent = root;
  
  // Left arm
  const leftArm = BABYLON.MeshBuilder.CreateBox(
    `leftArm-${id}`,
    { width: 4, height: 12, depth: 4 },
    scene
  );
  leftArm.position.set(-7, 17, 0);
  leftArm.parent = root;
  
  // Right arm
  const rightArm = BABYLON.MeshBuilder.CreateBox(
    `rightArm-${id}`,
    { width: 4, height: 12, depth: 4 },
    scene
  );
  rightArm.position.set(7, 17, 0);
  rightArm.parent = root;
  
  // Left leg
  const leftLeg = BABYLON.MeshBuilder.CreateBox(
    `leftLeg-${id}`,
    { width: 4, height: 12, depth: 4 },
    scene
  );
  leftLeg.position.set(-3, 3, 0);
  leftLeg.parent = root;
  
  // Right leg
  const rightLeg = BABYLON.MeshBuilder.CreateBox(
    `rightLeg-${id}`,
    { width: 4, height: 12, depth: 4 },
    scene
  );
  rightLeg.position.set(3, 3, 0);
  rightLeg.parent = root;
  
  return root;
}

// Create Void Monk mesh (mystical sphere with aura)
export function createVoidMonkMesh(id: string, scene: BABYLON.Scene): BABYLON.Mesh {
  const root = new BABYLON.Mesh(`player-${id}`, scene);
  
  // Inner core sphere
  const core = BABYLON.MeshBuilder.CreateSphere(
    `core-${id}`,
    { diameter: 18 },
    scene
  );
  core.parent = root;
  core.position.y = 12;
  
  // Outer aura sphere (slightly larger, transparent)
  const aura = BABYLON.MeshBuilder.CreateSphere(
    `aura-${id}`,
    { diameter: 26 },
    scene
  );
  aura.parent = root;
  aura.position.y = 12;
  
  return root;
}

// Create detailed building mesh with windows and details
export function createDetailedBuildingMesh(
  id: string,
  width: number,
  height: number,
  depth: number,
  scene: BABYLON.Scene
): BABYLON.Mesh {
  // Main building structure - this is the renderable mesh that gets returned
  const building = BABYLON.MeshBuilder.CreateBox(
    id,
    { width, height, depth },
    scene
  );
  building.position.y = height / 2;
  
  // Add windows (procedural detail) as child meshes
  const windowRows = Math.floor(height / 15);
  const windowCols = Math.floor(width / 12);
  
  for (let row = 0; row < windowRows; row++) {
    for (let col = 0; col < windowCols; col++) {
      const window = BABYLON.MeshBuilder.CreateBox(
        `${id}-window-${row}-${col}`,
        { width: 3, height: 4, depth: 0.5 },
        scene
      );
      window.position.set(
        -width / 2 + (col + 1) * (width / (windowCols + 1)),
        (row + 1) * (height / (windowRows + 1)),
        depth / 2 + 0.25
      );
      window.parent = building;
      
      // Window material (dark glass)
      const windowMat = new BABYLON.StandardMaterial(`${id}-windowMat-${row}-${col}`, scene);
      windowMat.diffuseColor = new BABYLON.Color3(0.1, 0.15, 0.2);
      windowMat.emissiveColor = new BABYLON.Color3(0.05, 0.08, 0.1);
      windowMat.specularPower = 32;
      window.material = windowMat;
    }
  }
  
  // Return the main building mesh so materials can be applied to it
  return building;
}
