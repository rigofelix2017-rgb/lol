import * as BABYLON from '@babylonjs/core';

// Create ground material with dark cyberpunk asphalt look
export function createGroundMaterial(scene: BABYLON.Scene): BABYLON.StandardMaterial {
  const groundMat = new BABYLON.StandardMaterial('groundMat', scene);
  
  // Dark asphalt/concrete color for cyberpunk city
  groundMat.diffuseColor = new BABYLON.Color3(0.15, 0.15, 0.18); // Dark blue-gray
  groundMat.emissiveColor = new BABYLON.Color3(0.02, 0.02, 0.03); // Slight glow
  groundMat.ambientColor = new BABYLON.Color3(0.1, 0.1, 0.12); 
  groundMat.specularColor = new BABYLON.Color3(0.05, 0.05, 0.05); // Slight shine
  groundMat.specularPower = 8;
  
  return groundMat;
}

// Create wood material for buildings
export function createWoodMaterial(scene: BABYLON.Scene, color: BABYLON.Color3): BABYLON.StandardMaterial {
  const woodMat = new BABYLON.StandardMaterial('woodMat', scene);
  
  woodMat.diffuseColor = color;
  woodMat.specularColor = new BABYLON.Color3(0.1, 0.1, 0.1);
  woodMat.specularPower = 12;
  
  return woodMat;
}

// Create brick material for towers
export function createBrickMaterial(scene: BABYLON.Scene, color: BABYLON.Color3): BABYLON.StandardMaterial {
  const brickMat = new BABYLON.StandardMaterial('brickMat', scene);
  
  brickMat.diffuseColor = color;
  brickMat.specularColor = new BABYLON.Color3(0.08, 0.08, 0.08);
  brickMat.specularPower = 16;
  
  return brickMat;
}

// Create crystal material with glow
export function createCrystalMaterial(scene: BABYLON.Scene, color: BABYLON.Color3): BABYLON.StandardMaterial {
  const crystalMat = new BABYLON.StandardMaterial('crystalMat', scene);
  
  crystalMat.diffuseColor = color;
  crystalMat.emissiveColor = new BABYLON.Color3(color.r * 0.4, color.g * 0.4, color.b * 0.4);
  crystalMat.specularColor = new BABYLON.Color3(0.9, 0.9, 0.9);
  crystalMat.specularPower = 64;
  crystalMat.alpha = 0.85;
  crystalMat.transparencyMode = BABYLON.Material.MATERIAL_ALPHABLEND;
  
  return crystalMat;
}

// Create player material with slight metallic sheen
export function createPlayerMaterial(scene: BABYLON.Scene, color: BABYLON.Color3, isVoidMonk: boolean = false): BABYLON.StandardMaterial {
  const playerMat = new BABYLON.StandardMaterial('playerMat', scene);
  
  playerMat.diffuseColor = color;
  playerMat.specularColor = new BABYLON.Color3(0.3, 0.3, 0.3);
  playerMat.specularPower = 24;
  
  if (isVoidMonk) {
    playerMat.emissiveColor = new BABYLON.Color3(color.r * 0.6, color.g * 0.6, color.b * 0.6);
  }
  
  return playerMat;
}
