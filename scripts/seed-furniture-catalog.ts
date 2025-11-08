import { db } from "../server/db";
import { furnitureCatalog } from "../shared/schema";
import { eq } from "drizzle-orm";

const furnitureData = [
  // Flooring (5 types)
  {
    id: 'floor_wood_planks',
    name: 'Wood Planks',
    category: 'flooring',
    xpCost: 50,
    width: 800,
    height: 600,
    color: '#8B4513',
    isInteractive: false,
    interactionType: null,
    description: 'Classic wooden floor planks',
    spriteData: { type: 'solid', pattern: 'wood' }
  },
  {
    id: 'floor_marble_tiles',
    name: 'Marble Tiles',
    category: 'flooring',
    xpCost: 150,
    width: 800,
    height: 600,
    color: '#F0F0F0',
    isInteractive: false,
    interactionType: null,
    description: 'Elegant marble tile flooring',
    spriteData: { type: 'tiles', pattern: 'marble' }
  },
  {
    id: 'floor_grass',
    name: 'Grass Floor',
    category: 'flooring',
    xpCost: 100,
    width: 800,
    height: 600,
    color: '#228B22',
    isInteractive: false,
    interactionType: null,
    description: 'Outdoor grass carpet',
    spriteData: { type: 'textured', pattern: 'grass' }
  },
  {
    id: 'floor_checkerboard',
    name: 'Checkerboard',
    category: 'flooring',
    xpCost: 120,
    width: 800,
    height: 600,
    color: '#000000',
    isInteractive: false,
    interactionType: null,
    description: 'Classic black and white checkerboard',
    spriteData: { type: 'pattern', pattern: 'checkerboard' }
  },
  {
    id: 'floor_neon_grid',
    name: 'Neon Grid',
    category: 'flooring',
    xpCost: 300,
    width: 800,
    height: 600,
    color: '#00FFFF',
    isInteractive: false,
    interactionType: null,
    description: 'Futuristic neon grid floor',
    spriteData: { type: 'glowing', pattern: 'grid' }
  },

  // Wallpaper (5 types)
  {
    id: 'wall_white_paint',
    name: 'White Paint',
    category: 'wallpaper',
    xpCost: 30,
    width: 800,
    height: 600,
    color: '#FFFFFF',
    isInteractive: false,
    interactionType: null,
    description: 'Simple white walls',
    spriteData: { type: 'solid' }
  },
  {
    id: 'wall_blue_stripes',
    name: 'Blue Stripes',
    category: 'wallpaper',
    xpCost: 80,
    width: 800,
    height: 600,
    color: '#4169E1',
    isInteractive: false,
    interactionType: null,
    description: 'Blue striped wallpaper',
    spriteData: { type: 'pattern', pattern: 'stripes' }
  },
  {
    id: 'wall_brick',
    name: 'Brick Wall',
    category: 'wallpaper',
    xpCost: 100,
    width: 800,
    height: 600,
    color: '#B22222',
    isInteractive: false,
    interactionType: null,
    description: 'Exposed brick wall',
    spriteData: { type: 'textured', pattern: 'brick' }
  },
  {
    id: 'wall_galaxy',
    name: 'Galaxy Wallpaper',
    category: 'wallpaper',
    xpCost: 250,
    width: 800,
    height: 600,
    color: '#191970',
    isInteractive: false,
    interactionType: null,
    description: 'Cosmic galaxy wallpaper',
    spriteData: { type: 'special', pattern: 'galaxy' }
  },
  {
    id: 'wall_bamboo',
    name: 'Bamboo Wall',
    category: 'wallpaper',
    xpCost: 120,
    width: 800,
    height: 600,
    color: '#8FBC8F',
    isInteractive: false,
    interactionType: null,
    description: 'Natural bamboo wall covering',
    spriteData: { type: 'textured', pattern: 'bamboo' }
  },

  // Seating (8 items)
  {
    id: 'seat_red_chair',
    name: 'Red Chair',
    category: 'seating',
    xpCost: 50,
    width: 40,
    height: 40,
    color: '#DC143C',
    isInteractive: true,
    interactionType: 'sit',
    description: 'Comfortable red armchair',
    spriteData: { type: 'furniture', shape: 'chair' }
  },
  {
    id: 'seat_blue_couch',
    name: 'Blue Couch',
    category: 'seating',
    xpCost: 120,
    width: 80,
    height: 45,
    color: '#4169E1',
    isInteractive: true,
    interactionType: 'sit',
    description: 'Spacious blue couch',
    spriteData: { type: 'furniture', shape: 'couch' }
  },
  {
    id: 'seat_bean_bag_green',
    name: 'Green Bean Bag',
    category: 'seating',
    xpCost: 60,
    width: 50,
    height: 50,
    color: '#32CD32',
    isInteractive: true,
    interactionType: 'sit',
    description: 'Cozy green bean bag',
    spriteData: { type: 'furniture', shape: 'beanbag' }
  },
  {
    id: 'seat_throne',
    name: 'Golden Throne',
    category: 'seating',
    xpCost: 500,
    width: 60,
    height: 80,
    color: '#FFD700',
    isInteractive: true,
    interactionType: 'sit',
    description: 'Majestic golden throne',
    spriteData: { type: 'furniture', shape: 'throne' }
  },
  {
    id: 'seat_gaming_chair',
    name: 'Gaming Chair',
    category: 'seating',
    xpCost: 180,
    width: 45,
    height: 60,
    color: '#FF1493',
    isInteractive: true,
    interactionType: 'sit',
    description: 'RGB gaming chair',
    spriteData: { type: 'furniture', shape: 'gaming_chair' }
  },
  {
    id: 'seat_meditation_cushion',
    name: 'Meditation Cushion',
    category: 'seating',
    xpCost: 70,
    width: 40,
    height: 20,
    color: '#800080',
    isInteractive: true,
    interactionType: 'sit',
    description: 'Zen meditation cushion',
    spriteData: { type: 'furniture', shape: 'cushion' }
  },
  {
    id: 'seat_park_bench',
    name: 'Park Bench',
    category: 'seating',
    xpCost: 90,
    width: 70,
    height: 50,
    color: '#654321',
    isInteractive: true,
    interactionType: 'sit',
    description: 'Wooden park bench',
    spriteData: { type: 'furniture', shape: 'bench' }
  },
  {
    id: 'seat_stool',
    name: 'Bar Stool',
    category: 'seating',
    xpCost: 40,
    width: 30,
    height: 55,
    color: '#A0522D',
    isInteractive: true,
    interactionType: 'sit',
    description: 'Simple bar stool',
    spriteData: { type: 'furniture', shape: 'stool' }
  },

  // Tables (5 items)
  {
    id: 'table_wooden',
    name: 'Wooden Table',
    category: 'tables',
    xpCost: 70,
    width: 80,
    height: 60,
    color: '#8B4513',
    isInteractive: false,
    interactionType: null,
    description: 'Classic wooden table',
    spriteData: { type: 'furniture', shape: 'table_rect' }
  },
  {
    id: 'table_glass_coffee',
    name: 'Glass Coffee Table',
    category: 'tables',
    xpCost: 150,
    width: 70,
    height: 50,
    color: '#87CEEB',
    isInteractive: false,
    interactionType: null,
    description: 'Modern glass coffee table',
    spriteData: { type: 'furniture', shape: 'table_glass' }
  },
  {
    id: 'table_round_dining',
    name: 'Round Dining Table',
    category: 'tables',
    xpCost: 120,
    width: 90,
    height: 90,
    color: '#A0522D',
    isInteractive: false,
    interactionType: null,
    description: 'Large round dining table',
    spriteData: { type: 'furniture', shape: 'table_round' }
  },
  {
    id: 'table_desk',
    name: 'Computer Desk',
    category: 'tables',
    xpCost: 100,
    width: 100,
    height: 60,
    color: '#696969',
    isInteractive: false,
    interactionType: null,
    description: 'Spacious computer desk',
    spriteData: { type: 'furniture', shape: 'desk' }
  },
  {
    id: 'table_side',
    name: 'Side Table',
    category: 'tables',
    xpCost: 50,
    width: 40,
    height: 40,
    color: '#DEB887',
    isInteractive: false,
    interactionType: null,
    description: 'Small side table',
    spriteData: { type: 'furniture', shape: 'table_small' }
  },

  // Decorations (10 items)
  {
    id: 'deco_plant_palm',
    name: 'Palm Plant',
    category: 'decorations',
    xpCost: 60,
    width: 30,
    height: 60,
    color: '#228B22',
    isInteractive: false,
    interactionType: null,
    description: 'Tropical palm plant',
    spriteData: { type: 'decoration', shape: 'plant_palm' }
  },
  {
    id: 'deco_bookshelf',
    name: 'Bookshelf',
    category: 'decorations',
    xpCost: 130,
    width: 60,
    height: 120,
    color: '#8B4513',
    isInteractive: false,
    interactionType: null,
    description: 'Tall bookshelf full of books',
    spriteData: { type: 'decoration', shape: 'bookshelf' }
  },
  {
    id: 'deco_painting',
    name: 'Abstract Painting',
    category: 'decorations',
    xpCost: 90,
    width: 60,
    height: 80,
    color: '#FF6347',
    isInteractive: false,
    interactionType: null,
    description: 'Modern abstract art',
    spriteData: { type: 'wall_decoration', shape: 'painting' }
  },
  {
    id: 'deco_arcade_machine',
    name: 'Arcade Machine',
    category: 'decorations',
    xpCost: 350,
    width: 50,
    height: 100,
    color: '#FF1493',
    isInteractive: true,
    interactionType: 'play',
    description: 'Retro arcade game machine',
    spriteData: { type: 'decoration', shape: 'arcade' }
  },
  {
    id: 'deco_fish_tank',
    name: 'Fish Tank',
    category: 'decorations',
    xpCost: 200,
    width: 70,
    height: 80,
    color: '#00CED1',
    isInteractive: false,
    interactionType: null,
    description: 'Aquarium with tropical fish',
    spriteData: { type: 'decoration', shape: 'fish_tank' }
  },
  {
    id: 'deco_disco_ball',
    name: 'Disco Ball',
    category: 'decorations',
    xpCost: 180,
    width: 40,
    height: 40,
    color: '#C0C0C0',
    isInteractive: false,
    interactionType: null,
    description: 'Shiny disco ball',
    spriteData: { type: 'hanging', shape: 'disco_ball' }
  },
  {
    id: 'deco_rug_persian',
    name: 'Persian Rug',
    category: 'decorations',
    xpCost: 110,
    width: 120,
    height: 80,
    color: '#8B0000',
    isInteractive: false,
    interactionType: null,
    description: 'Ornate Persian rug',
    spriteData: { type: 'floor_decoration', shape: 'rug_persian' }
  },
  {
    id: 'deco_jukebox_mini',
    name: 'Mini Jukebox',
    category: 'decorations',
    xpCost: 280,
    width: 50,
    height: 70,
    color: '#FF4500',
    isInteractive: true,
    interactionType: 'play',
    description: 'Personal jukebox',
    spriteData: { type: 'decoration', shape: 'jukebox' }
  },
  {
    id: 'deco_lava_lamp',
    name: 'Lava Lamp',
    category: 'decorations',
    xpCost: 95,
    width: 25,
    height: 60,
    color: '#FF00FF',
    isInteractive: false,
    interactionType: null,
    description: 'Groovy lava lamp',
    spriteData: { type: 'decoration', shape: 'lava_lamp' }
  },
  {
    id: 'deco_void_statue',
    name: 'Void Statue',
    category: 'decorations',
    xpCost: 400,
    width: 40,
    height: 90,
    color: '#4B0082',
    isInteractive: false,
    interactionType: null,
    description: 'Mysterious void monk statue',
    spriteData: { type: 'decoration', shape: 'statue' }
  },

  // Lighting (5 items)
  {
    id: 'light_chandelier',
    name: 'Chandelier',
    category: 'lighting',
    xpCost: 220,
    width: 60,
    height: 80,
    color: '#FFD700',
    isInteractive: true,
    interactionType: 'light',
    description: 'Elegant crystal chandelier',
    spriteData: { type: 'hanging', shape: 'chandelier', emitsLight: true }
  },
  {
    id: 'light_neon_sign',
    name: 'Neon Sign',
    category: 'lighting',
    xpCost: 170,
    width: 80,
    height: 40,
    color: '#00FFFF',
    isInteractive: true,
    interactionType: 'light',
    description: 'Custom neon sign',
    spriteData: { type: 'wall_decoration', shape: 'neon', emitsLight: true }
  },
  {
    id: 'light_floor_lamp',
    name: 'Floor Lamp',
    category: 'lighting',
    xpCost: 80,
    width: 25,
    height: 100,
    color: '#FFF8DC',
    isInteractive: true,
    interactionType: 'light',
    description: 'Tall floor lamp',
    spriteData: { type: 'furniture', shape: 'lamp_floor', emitsLight: true }
  },
  {
    id: 'light_candles',
    name: 'Candelabra',
    category: 'lighting',
    xpCost: 120,
    width: 35,
    height: 50,
    color: '#FFDAB9',
    isInteractive: true,
    interactionType: 'light',
    description: 'Three-candle candelabra',
    spriteData: { type: 'decoration', shape: 'candles', emitsLight: true }
  },
  {
    id: 'light_string_lights',
    name: 'String Lights',
    category: 'lighting',
    xpCost: 90,
    width: 150,
    height: 20,
    color: '#FFFACD',
    isInteractive: true,
    interactionType: 'light',
    description: 'Decorative string lights',
    spriteData: { type: 'wall_decoration', shape: 'string_lights', emitsLight: true }
  },
];

async function seedFurnitureCatalog() {
  console.log('🪑 Starting furniture catalog seed...');
  
  try {
    // Check if catalog already has items
    const existingItems = await db.select().from(furnitureCatalog).limit(1);
    
    if (existingItems.length > 0) {
      console.log('⚠️  Furniture catalog already has items. Skipping seed to avoid duplicates.');
      console.log('💡 If you want to re-seed, manually truncate the furniture_catalog table first.');
      return;
    }
    
    // Insert all furniture items
    console.log(`📦 Inserting ${furnitureData.length} furniture items...`);
    
    for (const item of furnitureData) {
      await db.insert(furnitureCatalog).values(item);
      console.log(`  ✓ Added: ${item.name} (${item.category}) - ${item.xpCost} XP`);
    }
    
    console.log('✅ Furniture catalog seed complete!');
    console.log(`\n📊 Summary:`);
    console.log(`  - Flooring: 5 types`);
    console.log(`  - Wallpaper: 5 types`);
    console.log(`  - Seating: 8 items`);
    console.log(`  - Tables: 5 items`);
    console.log(`  - Decorations: 10 items`);
    console.log(`  - Lighting: 5 items`);
    console.log(`  - Total: ${furnitureData.length} items\n`);
    
  } catch (error) {
    console.error('❌ Error seeding furniture catalog:', error);
    throw error;
  }
}

export { seedFurnitureCatalog };

// Run the seed
seedFurnitureCatalog()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
