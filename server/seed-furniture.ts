import { db } from './db';
import { furnitureCatalog } from '@shared/schema';

const furnitureItems = [
  // Flooring
  {
    id: 'floor_wood_planks',
    name: 'Wood Planks',
    category: 'flooring',
    xpCost: 0,
    width: 800,
    height: 600,
    color: '#8B7355',
    isInteractive: false,
    interactionType: null,
    description: 'Classic wooden floor planks',
    spriteData: null,
  },
  {
    id: 'floor_tile_white',
    name: 'White Tile',
    category: 'flooring',
    xpCost: 100,
    width: 800,
    height: 600,
    color: '#F5F5F5',
    isInteractive: false,
    interactionType: null,
    description: 'Clean white tiles',
    spriteData: null,
  },
  {
    id: 'floor_carpet_red',
    name: 'Red Carpet',
    category: 'flooring',
    xpCost: 150,
    width: 800,
    height: 600,
    color: '#8B0000',
    isInteractive: false,
    interactionType: null,
    description: 'Luxurious red carpet',
    spriteData: null,
  },
  {
    id: 'floor_marble',
    name: 'Marble Floor',
    category: 'flooring',
    xpCost: 300,
    width: 800,
    height: 600,
    color: '#D3D3D3',
    isInteractive: false,
    interactionType: null,
    description: 'Elegant marble flooring',
    spriteData: null,
  },

  // Wallpaper
  {
    id: 'wall_white_paint',
    name: 'White Paint',
    category: 'wallpaper',
    xpCost: 0,
    width: 800,
    height: 600,
    color: '#FFFFFF',
    isInteractive: false,
    interactionType: null,
    description: 'Simple white walls',
    spriteData: null,
  },
  {
    id: 'wall_blue_paint',
    name: 'Blue Paint',
    category: 'wallpaper',
    xpCost: 100,
    width: 800,
    height: 600,
    color: '#87CEEB',
    isInteractive: false,
    interactionType: null,
    description: 'Calming blue walls',
    spriteData: null,
  },
  {
    id: 'wall_floral',
    name: 'Floral Wallpaper',
    category: 'wallpaper',
    xpCost: 200,
    width: 800,
    height: 600,
    color: '#FFB6C1',
    isInteractive: false,
    interactionType: null,
    description: 'Delicate floral pattern',
    spriteData: null,
  },
  {
    id: 'wall_brick',
    name: 'Exposed Brick',
    category: 'wallpaper',
    xpCost: 250,
    width: 800,
    height: 600,
    color: '#8B4513',
    isInteractive: false,
    interactionType: null,
    description: 'Industrial brick wall',
    spriteData: null,
  },

  // Seating
  {
    id: 'chair_wood',
    name: 'Wooden Chair',
    category: 'seating',
    xpCost: 50,
    width: 40,
    height: 40,
    color: '#8B7355',
    isInteractive: true,
    interactionType: 'sit',
    description: 'Basic wooden chair',
    spriteData: null,
  },
  {
    id: 'sofa_red',
    name: 'Red Sofa',
    category: 'seating',
    xpCost: 200,
    width: 120,
    height: 60,
    color: '#DC143C',
    isInteractive: true,
    interactionType: 'sit',
    description: 'Comfortable red sofa',
    spriteData: null,
  },
  {
    id: 'beanbag_blue',
    name: 'Blue Beanbag',
    category: 'seating',
    xpCost: 75,
    width: 50,
    height: 50,
    color: '#4169E1',
    isInteractive: true,
    interactionType: 'sit',
    description: 'Cozy blue beanbag',
    spriteData: null,
  },
  {
    id: 'armchair_leather',
    name: 'Leather Armchair',
    category: 'seating',
    xpCost: 300,
    width: 60,
    height: 60,
    color: '#654321',
    isInteractive: true,
    interactionType: 'sit',
    description: 'Luxury leather armchair',
    spriteData: null,
  },

  // Tables
  {
    id: 'table_coffee',
    name: 'Coffee Table',
    category: 'tables',
    xpCost: 100,
    width: 80,
    height: 40,
    color: '#8B7355',
    isInteractive: false,
    interactionType: null,
    description: 'Small coffee table',
    spriteData: null,
  },
  {
    id: 'table_dining',
    name: 'Dining Table',
    category: 'tables',
    xpCost: 250,
    width: 120,
    height: 80,
    color: '#654321',
    isInteractive: false,
    interactionType: null,
    description: 'Large dining table',
    spriteData: null,
  },
  {
    id: 'desk_modern',
    name: 'Modern Desk',
    category: 'tables',
    xpCost: 200,
    width: 100,
    height: 50,
    color: '#2F4F4F',
    isInteractive: false,
    interactionType: null,
    description: 'Sleek modern desk',
    spriteData: null,
  },

  // Decorations
  {
    id: 'plant_small',
    name: 'Potted Plant',
    category: 'decorations',
    xpCost: 50,
    width: 30,
    height: 40,
    color: '#228B22',
    isInteractive: false,
    interactionType: null,
    description: 'Small decorative plant',
    spriteData: null,
  },
  {
    id: 'bookshelf',
    name: 'Bookshelf',
    category: 'decorations',
    xpCost: 150,
    width: 80,
    height: 120,
    color: '#8B4513',
    isInteractive: false,
    interactionType: null,
    description: 'Tall wooden bookshelf',
    spriteData: null,
  },
  {
    id: 'painting_abstract',
    name: 'Abstract Painting',
    category: 'decorations',
    xpCost: 175,
    width: 60,
    height: 80,
    color: '#9370DB',
    isInteractive: false,
    interactionType: null,
    description: 'Modern abstract art',
    spriteData: null,
  },
  {
    id: 'vase_flowers',
    name: 'Flower Vase',
    category: 'decorations',
    xpCost: 75,
    width: 25,
    height: 35,
    color: '#FFB6C1',
    isInteractive: false,
    interactionType: null,
    description: 'Elegant vase with flowers',
    spriteData: null,
  },
  {
    id: 'rug_persian',
    name: 'Persian Rug',
    category: 'decorations',
    xpCost: 300,
    width: 150,
    height: 100,
    color: '#8B0000',
    isInteractive: false,
    interactionType: null,
    description: 'Ornate Persian rug',
    spriteData: null,
  },

  // Lighting
  {
    id: 'lamp_floor',
    name: 'Floor Lamp',
    category: 'lighting',
    xpCost: 125,
    width: 30,
    height: 100,
    color: '#FFD700',
    isInteractive: true,
    interactionType: 'light',
    description: 'Tall floor lamp',
    spriteData: null,
  },
  {
    id: 'lamp_desk',
    name: 'Desk Lamp',
    category: 'lighting',
    xpCost: 75,
    width: 25,
    height: 40,
    color: '#C0C0C0',
    isInteractive: true,
    interactionType: 'light',
    description: 'Adjustable desk lamp',
    spriteData: null,
  },
  {
    id: 'chandelier',
    name: 'Crystal Chandelier',
    category: 'lighting',
    xpCost: 500,
    width: 80,
    height: 60,
    color: '#FFD700',
    isInteractive: true,
    interactionType: 'light',
    description: 'Luxurious crystal chandelier',
    spriteData: null,
  },
  {
    id: 'neon_sign',
    name: 'Neon Sign',
    category: 'lighting',
    xpCost: 200,
    width: 100,
    height: 40,
    color: '#FF1493',
    isInteractive: true,
    interactionType: 'light',
    description: 'Colorful neon sign',
    spriteData: null,
  },
];

async function seedFurniture() {
  console.log('Seeding furniture catalog...');
  
  try {
    // Insert all furniture items (on conflict do nothing to avoid duplicates)
    for (const item of furnitureItems) {
      await db.insert(furnitureCatalog)
        .values(item)
        .onConflictDoNothing();
    }
    
    console.log(`Successfully seeded ${furnitureItems.length} furniture items!`);
  } catch (error) {
    console.error('Error seeding furniture:', error);
    throw error;
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  seedFurniture()
    .then(() => {
      console.log('Furniture catalog seeded successfully!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Failed to seed furniture catalog:', error);
      process.exit(1);
    });
}

export { seedFurniture };
