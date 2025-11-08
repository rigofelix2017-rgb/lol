# Overview
This project is a 3D multiplayer Web3 chat world application that integrates blockchain wallet authentication with real-time multiplayer gaming. Users connect their EVM-compatible wallets to enter a shared 2000x2000 unit 3D world, where they can interact as avatars and chat in real-time. The application uses Babylon.js for WebGL 3D rendering, featuring a retro, green terminal-style aesthetic. It includes a "Void Monk" NPC that wanders the world, adding atmospheric depth. The world is populated with a procedurally generated cyberpunk city featuring neon-lit skyscrapers, road networks, animated streetlights, and holographic signs, creating an immersive sci-fi cyberpunk atmosphere.

The world features an **immersive portal system** that bridges players to external websites, videos, games, and other virtual worlds. Portals appear as dimensional vortexes with 3D particle effects, spatial audio, and full-screen cinematic transitions. The first portal connects to wl.psx.agency, demonstrating the system's capability to seamlessly link the metaverse with external web destinations. The project aims to provide an immersive and interactive social experience within a Web3-enabled metaverse.

# User Preferences
Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
The client is built with React 18 and TypeScript, utilizing shadcn/ui and Tailwind CSS for a retro green terminal-themed UI, and Vite for building. It features a modular component structure, React hooks and context for state management, TanStack Query for server state, and a WebSocket connection for real-time features. A Babylon.js WebGL 3D engine handles rendering, supporting animated 3D character models with GLB animations (walk, run, jump), advanced atmospheric effects, and retro visual post-processing (e.g., 16-bit color quantization, Z-buffer overflow effects, Bayer Matrix Dithering, CRT scanlines). A dual-mode camera system offers smooth follow and free camera modes.

### Character Lifecycle and Animation
The system includes an instance caching system for `AnimatedCharacter` objects to prevent expensive disposal/recreation cycles, reusing instances upon player reconnection. Player characters use GLB animation assets with a professional Finite State Machine (FSM) architecture (`AnimationStateMachine` + `AnimatedCharacter`) for states like Idle, Walk, Run, and Jump. This FSM prevents race conditions with transition locking, state validation, and a pending transition queue. Velocity debouncing reduces CPU load, and proper jump state management prevents corruption.

### Cyberpunk City Generation
The world features a procedural cyberpunk city generator (`CyberpunkCityGenerator`) that creates an immersive sci-fi urban environment with 5 distinct building archetypes: Corporate Towers, Residential Hives, Industrial Complexes, Data Centers, and Abandoned Shells. These archetypes feature diverse geometry (stepped/terraced, L/T-shapes, angular blocks) and surface architecture like procedural panel grids, balconies, ventilation arrays, animated data screens, weathering effects, and graffiti tags.

The city includes advanced lighting systems with floor-by-floor variation, flickering windows, neon underglow, rooftop searchlights, hazard strobes, and pulsing edge strips. Verticality is enhanced with antenna spires, landing pads, and observation decks.

**Massive Neon Advertising System (Enhancement 1):**
- Giant neon signs (2-4 per building, 15-40 units tall, covering 70-95% of facade width) with vibrant colors (hot pink, cyan, neon green, yellow-orange, purple)
- Neon tube frames around sign perimeters for authentic aesthetic
- Animated pulsing and random flickering effects
- Holographic billboards (1-2 per building, 30-70 units tall) jutting dramatically from building sides
- Metal support structures with beams and arms
- Scanline effects and glitch animations for holographic authenticity
- Advertising dominates the visual landscape

**Geometric Complexity (Enhancement 2):**
- Overhangs and canopies (2-4 per building, 8-20 units jutting from facades) with diagonal support brackets underneath
- External support beams (3-6 vertical beams per building with horizontal cross-braces) running up building facades
- Jutting platforms (2-3 per building, 12-20 units wide) extending from building sides with safety railings and support pillars
- Brutalist architectural elements (2-4 heavy concrete protrusions per building, 15-25 units in size) with angular cuts
- Buildings now feature complex 3D geometry breaking away from simple box shapes
- All geometric elements properly positioned using parent/child transform patterns

**Gritty Details & Clutter (Enhancement 3 - NEW):**
- Heavy cable runs (3-5 thick power cables per building) running vertically along building sides with junction boxes
- Pipe networks (2-3 per industrial/data/abandoned buildings) with rusty metal materials, horizontal connectors, and steam vents
- Scattered AC units (5-15 window units per residential/corporate building) with weathered materials and grille details
- Scaffolding (on abandoned buildings and 30% of others) with vertical poles and horizontal platforms at multiple levels
- Wire mesh panels (2-4 per industrial/abandoned building) with chain link fence aesthetic and metal support frames
- Hanging laundry (3-5 clotheslines on 50% of residential buildings) with colorful clothing items
- All details distributed based on building archetype for authentic variety
- Creates lived-in, gritty cyberpunk street-level atmosphere

City infrastructure includes a grid-based road network, neon-colored street lighting, skybridges, pipe clusters, and power cables. Living elements like holographic pedestrians, drones, and monorail trains are present. A weather system provides particle rain and reflective puddles, complemented by atmospheric effects such as blue-tinted fog and colored ambient lighting. Anti-aliasing is implemented using a three-layer approach (WebGL engine AA + FXAA + 4x MSAA). Technical implementations include a unified coordinate system for buildings, material pooling for memory reduction, and geometry instancing for performance optimization, allowing hundreds of detailed buildings at 60 FPS.

### Portal System (NEW)
The world features an immersive dimensional portal system that bridges to external destinations. Portals are 3D objects placed at specific world coordinates with unique visual themes and particle effects. The system includes:

**Portal Architecture:**
- **PortalRegistry**: Database-backed registry storing portal definitions (name, type, target URL, position, visual theme, interaction radius)
- **Portal Types**: Website (blue/cyan), Video (purple/magenta), Game (green/lime), World (orange/gold)
- **Visual Configuration**: Customizable particle colors, glow effects, and interaction zones
- **Usage Tracking**: Logs all portal entries with account IDs and timestamps

**Portal Rendering** (to be implemented):
- 3D vortex geometry with animated particle systems
- Proximity-based glow effects that intensify as players approach
- Spatial audio that pans based on player position
- Full-screen wormhole transition effects when entering
- Multiplayer visibility so all players can see portal activity

**API Endpoints:**
- `GET /api/portals` - Fetch all active portals
- `GET /api/portals/:id` - Get specific portal details
- `POST /api/portals/:id/use` - Log portal usage (authenticated)

**First Portal:**
The inaugural portal connects to **wl.psx.agency** at world coordinates (-400, 500) with a cyan matrix visual theme, demonstrating the system's capability to link the metaverse with external web3 experiences.

## Backend Architecture
The server uses Express.js with a WebSocket-based real-time architecture and a PostgreSQL database with Drizzle ORM for persistent data. Authentication involves EVM wallet signature verification and Coinbase CDP embedded wallets for email-based login and session management via secure HTTP-only cookies. Rate limiting is implemented for chat and authentication. The architecture supports a physical house slot mapping system with a 1-to-1 correspondence between map locations and database records, including a furniture catalog and in-house customization.

## Data Storage Solutions
The system uses a PostgreSQL database with Drizzle ORM for all persistent data. Tables store player information (wallet addresses, display names, positions), chat messages, rate limits, player-owned houses (with slots, themes, privacy, customization), a furniture catalog (items, XP costs), furniture inventory and layouts, guestbook messages, and **portal registry** (dimensional portals with positions, types, visual themes, interaction settings). Portal usage is tracked with logs linking accounts to portal entries. Features include automated conflict resolution, transaction support, and data integrity with unique constraints.

## Authentication and Authorization
Authentication is primarily handled by Coinbase CDP embedded wallets with an email-based login flow, including 6-digit OTP verification. New users automatically get Ethereum wallets created on first login. Backend sessions are managed via `/api/session/login` and secure HTTP-only cookies. The system uses a trust-on-first-use model where the initial wallet claim is verified by Coinbase's email OTP. Player identity is derived from the wallet address, with display names auto-generated. Full Wagmi integration supports smart contract interactions.

# External Dependencies

### Authentication & Blockchain Integration
- **@coinbase/cdp-core**: Core SDK for Coinbase embedded wallet configuration.
- **@coinbase/cdp-hooks**: React hooks for Coinbase embedded wallet operations.
- **@coinbase/cdp-wagmi**: Wagmi connector for Coinbase embedded wallets.
- **ethers.js**: For blockchain interactions and smart contract calls.
- **Wagmi**: Wallet integration.
- **Viem**: Ethereum library for type-safe contract interactions.

### UI Framework
- **shadcn/ui**: UI component library.
- **Tailwind CSS**: Utility-first CSS framework.
- **Lucide Icons**: Icon library.

### Real-time Communication
- **WebSocket (ws)**: Native WebSocket implementation.
- **TanStack Query**: Server state management and caching.

### Development Tools
- **Vite**: Fast development server and build tool.
- **TypeScript**: For type safety.
- **Drizzle Kit**: Database migration tools.

### Database
- **Drizzle ORM**: Type-safe database ORM for PostgreSQL.
- **@neondatabase/serverless**: Serverless PostgreSQL driver.
- **Neon PostgreSQL**: Cloud-hosted PostgreSQL database.