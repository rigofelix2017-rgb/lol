import express, { type Request, Response, NextFunction } from "express";
import session from "express-session";
import path from "path";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { storage } from "./storage";
import { jukeboxContract } from "./jukebox-contract";

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Configure session middleware for cookie-based persistent login
app.use(session({
  name: 'void.world.session', // Custom session name
  secret: process.env.SESSION_SECRET || 'void-world-session-secret-change-in-production',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 30 * 24 * 60 * 60 * 1000,
    sameSite: 'lax'
  }
}));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  const { server, broadcast } = await registerRoutes(app);
  
  // Auto-start queued songs on server startup
  console.log('🎵 Void Monk: Server starting at', new Date().toISOString(), '- Checking for queued songs to auto-start...');
  try {
    const currentSong = await storage.getCurrentSong();
    const queue = await storage.getJukeboxQueue();
    
    // If no song is playing but there are queued songs, start the first one
    if (!currentSong && queue.length > 0) {
      console.log(`🎵 Void Monk: Auto-starting queued song: "${queue[0].title}"`);
      
      // Use atomic advancement with no current song to start the first queued song
      const result = await storage.advanceCurrentSong('no-current-song');
      console.log('🎵 Void Monk: Auto-start result:', { success: result.success, reason: result.reason, nextSong: result.nextSong?.title });
      
      if (result.success && result.nextSong) {
        // Broadcast song started event
        broadcast({
          type: 'jukebox_song_started',
          data: {
            song: result.nextSong,
            startTime: result.nextSong.playedAt || Date.now(),
            serverTime: Date.now()
          }
        });
        
        // Broadcast updated queue
        const updatedQueue = await storage.getJukeboxQueue();
        broadcast({
          type: 'jukebox_queue_updated',
          data: {
            queue: updatedQueue,
            currentSong: result.nextSong
          }
        });
        
        console.log(`🎵 Void Monk: Successfully started "${result.nextSong.title}"`);
      } else {
        console.log('🎵 Void Monk: Failed to auto-start queued song');
      }
    } else if (currentSong) {
      console.log(`🎵 Void Monk: Song already playing: "${currentSong.title}"`);
    } else {
      console.log('🎵 Void Monk: No songs in queue to start');
    }
  } catch (error) {
    console.error('🎵 Void Monk: Error during auto-start:', error);
  }

  // Initialize server restart reconciliation for server-authoritative timing
  console.log('🎵 Void Monk: Initializing server restart reconciliation...');
  try {
    await jukeboxContract.initializeServerRestart(broadcast);
  } catch (error) {
    console.error('🎵 Void Monk: Error during server restart reconciliation:', error);
  }

  // Serve static assets from attached_assets directory
  const assetsPath = path.resolve(import.meta.dirname, '..', 'attached_assets');
  app.use('/attached_assets', express.static(assetsPath));

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    console.error('Express error:', err);
    res.status(status).json({ message });
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || '5000', 10);
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, () => {
    log(`serving on port ${port}`);
  });
})();
