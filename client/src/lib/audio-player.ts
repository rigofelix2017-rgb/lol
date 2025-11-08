import { SynthAudioEngine } from './synth-audio-engine';

/**
 * AudioPlayer class handles all audio-related functionality for the game
 * Extracted from GameEngine to follow Single Responsibility Principle
 */
export class AudioPlayer {
  private walkingAudio: HTMLAudioElement | null = null;
  private monkAscensionAudio: HTMLAudioElement | null = null;
  private alienWhispersAudio: HTMLAudioElement | null = null;
  private computerStartupAudio: HTMLAudioElement | null = null;
  private ringBlastAudio: HTMLAudioElement | null = null;
  private jukeboxPlayer: HTMLIFrameElement | null = null;
  private currentJukeboxSong: any = null;
  private isWalking: boolean = false;
  private walkingSoundCooldown: number = 0;
  
  // Volume controls
  private masterVolume: number = 1.0;
  private sfxVolume: number = 1.0;
  
  // Base volumes for each sound
  private readonly baseVolumes = {
    walking: 0.3,
    monkAscension: 0.5,
    alienWhispers: 0.6,
    computerStartup: 0.5,
    ringBlast: 0.14
  };
  
  // Phase 1: Synthesis engine integration
  private synthEngine: SynthAudioEngine;

  constructor() {
    this.synthEngine = new SynthAudioEngine();
    this.initializeAudio();
  }

  private async initializeAudio() {
    try {
      // Import the walking sound
      const walkingSoundPath = await import('@assets/grass_1757484663285.wav');
      this.walkingAudio = new Audio(walkingSoundPath.default);
      this.walkingAudio.preload = 'auto';
      this.updateAudioVolumes();
      
      // Import the monk ascension sound
      this.monkAscensionAudio = new Audio('/sounds/monk-ascension.mp3');
      this.monkAscensionAudio.preload = 'auto';
      this.updateAudioVolumes();
      
      // Import the alien whispers sound
      this.alienWhispersAudio = new Audio('/sounds/alien-whispers.mp3');
      this.alienWhispersAudio.preload = 'auto';
      this.updateAudioVolumes();
      
      // Import the computer startup sound
      this.computerStartupAudio = new Audio('/sounds/computer-startup.mp3');
      this.computerStartupAudio.preload = 'auto';
      this.updateAudioVolumes();
      
      // Import the ring blast sound
      const ringBlastSoundPath = await import('@assets/ring blast_1757912532404.mp3');
      this.ringBlastAudio = new Audio(ringBlastSoundPath.default);
      this.ringBlastAudio.preload = 'auto';
      this.updateAudioVolumes();

      // Initialize global jukebox player
      this.initializeGlobalJukebox();
    } catch (error) {
      console.warn('Failed to load audio:', error);
    }
  }

  // Initialize global jukebox player - hidden iframe for audio-only playback
  private initializeGlobalJukebox() {
    // Create hidden iframe for global jukebox playback
    this.jukeboxPlayer = document.createElement('iframe');
    this.jukeboxPlayer.style.display = 'none';
    this.jukeboxPlayer.style.position = 'absolute';
    this.jukeboxPlayer.style.left = '-9999px';
    this.jukeboxPlayer.style.width = '1px';
    this.jukeboxPlayer.style.height = '1px';
    this.jukeboxPlayer.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    this.jukeboxPlayer.frameBorder = '0';
    this.jukeboxPlayer.title = 'Global Jukebox Audio Player';
    document.body.appendChild(this.jukeboxPlayer);
  }

  startWalkingSound() {
    if (!this.walkingAudio || this.isWalking) return;
    
    try {
      this.isWalking = true;
      this.walkingAudio.currentTime = 0; // Start from beginning
      this.walkingAudio.play();
      
      // Stop after 1 second as originally implemented
      setTimeout(() => {
        if (this.walkingAudio) {
          this.walkingAudio.pause();
          this.walkingAudio.currentTime = 0;
        }
        this.isWalking = false; // Reset flag so it can play again
      }, 1000);
      
      // Set cooldown to prevent rapid playing
      this.walkingSoundCooldown = Date.now() + 200; // 200ms cooldown
    } catch (error) {
      console.warn('Failed to play walking sound:', error);
      this.isWalking = false; // Reset flag on error too
    }
  }

  stopWalkingSound() {
    this.isWalking = false;
  }

  // Method to trigger walking sound when movement occurs
  onPlayerMove() {
    const now = Date.now();
    if (now > this.walkingSoundCooldown) {
      this.startWalkingSound();
    }
  }

  // Play monk ascension sound - Phase 2: Pure synthesis
  playMonkAscension() {
    try {
      this.synthEngine.playMonkAscension();
      console.log('🎵 Synthesized monk ascension');
    } catch (error) {
      console.warn('Failed to play synthesized monk ascension:', error);
    }
  }

  // Play alien whispers sound for void calls
  playAlienWhispers() {
    if (!this.alienWhispersAudio) return;
    
    try {
      this.alienWhispersAudio.currentTime = 0; // Start from beginning
      this.alienWhispersAudio.play();
    } catch (error) {
      console.warn('Failed to play alien whispers sound:', error);
    }
  }

  // Play computer startup sound for terminal stage
  playComputerStartup() {
    if (!this.computerStartupAudio) return;
    
    try {
      this.computerStartupAudio.currentTime = 0; // Start from beginning
      this.computerStartupAudio.play();
    } catch (error) {
      console.warn('Failed to play computer startup sound:', error);
    }
  }

  // Play ring blast sound effect
  playRingBlast() {
    this.playRingBlastWithCollaboration(1); // Default to single player
  }

  // Enhanced ring blast with synthesis - Phase 1 deliverable
  playRingBlastWithCollaboration(collaboratorCount: number = 1) {
    // Play only synthesized audio
    try {
      this.synthEngine.playEnhancedRingBlast(collaboratorCount);
      console.log(`🎵 Synthesized ring blast with ${collaboratorCount} collaborator(s)`);
    } catch (error) {
      console.warn('Failed to play synthesized ring blast:', error);
    }
  }

  // Phase 2: Tip animation synthesis
  playTipSound(amount?: number) {
    try {
      this.synthEngine.playTipSound(amount);
      console.log(`🎵 Synthesized tip sound (amount: ${amount || 'default'})`);
    } catch (error) {
      console.warn('Failed to play synthesized tip sound:', error);
    }
  }

  // Jukebox interaction synthesis
  playJukeboxClick() {
    try {
      this.synthEngine.playJukeboxClick();
      console.log('🎵 Synthesized jukebox click');
    } catch (error) {
      console.warn('Failed to play synthesized jukebox click:', error);
    }
  }

  // === UI FEEDBACK SOUNDS - Phase 2 ===

  // Primary button click sound
  playButtonClick() {
    try {
      this.synthEngine.playButtonClick();
      console.log('🎵 UI: Button click');
    } catch (error) {
      console.warn('Failed to play button click sound:', error);
    }
  }

  // Wallet connection sounds
  playWalletConnectSuccess() {
    try {
      this.synthEngine.playWalletConnectSuccess();
      console.log('🎵 UI: Wallet connected successfully');
    } catch (error) {
      console.warn('Failed to play wallet connect success sound:', error);
    }
  }

  playWalletConnectFailure() {
    try {
      this.synthEngine.playWalletConnectFailure();
      console.log('🎵 UI: Wallet connection failed');
    } catch (error) {
      console.warn('Failed to play wallet connect failure sound:', error);
    }
  }

  // Cancel/Close button sound
  playCancelClick() {
    try {
      this.synthEngine.playCancelClick();
      console.log('🎵 UI: Cancel/Close click');
    } catch (error) {
      console.warn('Failed to play cancel click sound:', error);
    }
  }

  // Destructive action warning sound
  playDestructiveClick() {
    try {
      this.synthEngine.playDestructiveClick();
      console.log('🎵 UI: Destructive action click');
    } catch (error) {
      console.warn('Failed to play destructive click sound:', error);
    }
  }

  // Modal interaction sounds
  playModalOpen() {
    try {
      this.synthEngine.playModalOpen();
      console.log('🎵 UI: Modal opened');
    } catch (error) {
      console.warn('Failed to play modal open sound:', error);
    }
  }

  playModalClose() {
    try {
      this.synthEngine.playModalClose();
      console.log('🎵 UI: Modal closed');
    } catch (error) {
      console.warn('Failed to play modal close sound:', error);
    }
  }

  // Tab switching sound
  playTabSwitch() {
    try {
      this.synthEngine.playTabSwitch();
      console.log('🎵 UI: Tab switched');
    } catch (error) {
      console.warn('Failed to play tab switch sound:', error);
    }
  }

  // Input focus sound
  playInputFocus() {
    try {
      this.synthEngine.playInputFocus();
      console.log('🎵 UI: Input focused');
    } catch (error) {
      console.warn('Failed to play input focus sound:', error);
    }
  }

  // Hover sound
  playHoverSound() {
    try {
      this.synthEngine.playHoverSound();
      console.log('🎵 UI: Element hovered');
    } catch (error) {
      console.warn('Failed to play hover sound:', error);
    }
  }

  // === VOID SOUND EFFECTS - Phase 1 ===

  // Void Ambience - Layered atmospheric synthesis for immersive void atmosphere
  playVoidAmbience(intensity: number = 1.0, duration: number = 30) {
    try {
      this.synthEngine.playVoidAmbience(intensity, duration);
      console.log(`🌌 Void: Ambience started (intensity: ${intensity}, duration: ${duration}s)`);
    } catch (error) {
      console.warn('Failed to play void ambience:', error);
    }
  }

  // Consciousness Fragment - Ethereal sparkle for consciousness collection in void stage 4
  playConsciousnessFragment() {
    try {
      this.synthEngine.playConsciousnessFragment();
      console.log('✨ Void: Consciousness fragment collected');
    } catch (error) {
      console.warn('Failed to play consciousness fragment sound:', error);
    }
  }

  // Reality Tear - Subtle distortion effect for void breakthrough moments
  playRealityTear() {
    try {
      this.synthEngine.playRealityTear();
      console.log('🌊 Void: Reality tear effect');
    } catch (error) {
      console.warn('Failed to play reality tear sound:', error);
    }
  }

  // Void Whisper - Synthesized whisper-like sounds for atmospheric effect
  playVoidWhisper() {
    try {
      this.synthEngine.playVoidWhisper();
      console.log('👻 Void: Whisper effect');
    } catch (error) {
      console.warn('Failed to play void whisper sound:', error);
    }
  }

  // Crystal Resonance - Magical shimmering sound for crystal activation
  playCrystalResonance() {
    try {
      this.synthEngine.playCrystalResonance();
      console.log('✨ Crystal: Resonance effect');
    } catch (error) {
      console.warn('Failed to play crystal resonance sound:', error);
    }
  }

  // Global Jukebox Methods - for multiverse-wide music sharing
  
  // Start playing a song globally (called via WebSocket events)
  startJukeboxSong(songData: any) {
    if (!this.jukeboxPlayer || !songData.song) return;
    
    this.currentJukeboxSong = songData.song;
    const youtubeId = songData.song.youtubeId;
    
    console.log(`🎵 Global Jukebox: Starting ${songData.song.title} (${youtubeId})`);
    
    try {
      // Load song with autoplay enabled and audio-only optimization
      const embedUrl = `https://www.youtube.com/embed/${youtubeId}?autoplay=1&enablejsapi=1&origin=${window.location.origin}&controls=0&showinfo=0&rel=0&modestbranding=1&playsinline=1&iv_load_policy=3&cc_load_policy=0&fs=0&disablekb=1`;
      this.jukeboxPlayer.src = embedUrl;
      
      // Log for debugging WebSocket flow
      console.log('🎵 Global Jukebox: YouTube iframe src updated');
    } catch (error) {
      console.warn('Failed to start global jukebox song:', error);
    }
  }

  // Stop current jukebox song (called via WebSocket events)
  stopJukeboxSong() {
    if (!this.jukeboxPlayer) return;
    
    console.log(`🎵 Global Jukebox: Song ended`);
    
    try {
      // Clear the iframe src to stop playback
      this.jukeboxPlayer.src = 'about:blank';
      this.currentJukeboxSong = null;
    } catch (error) {
      console.warn('Failed to stop global jukebox song:', error);
    }
  }

  // Get current jukebox song info
  getCurrentJukeboxSong() {
    return this.currentJukeboxSong;
  }

  // Volume control methods
  setMasterVolume(volume: number) {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    this.updateAudioVolumes();
  }

  setSFXVolume(volume: number) {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
    this.updateAudioVolumes();
  }

  private updateAudioVolumes() {
    const effectiveVolume = this.masterVolume * this.sfxVolume;
    
    if (this.walkingAudio) {
      this.walkingAudio.volume = this.baseVolumes.walking * effectiveVolume;
    }
    if (this.monkAscensionAudio) {
      this.monkAscensionAudio.volume = this.baseVolumes.monkAscension * effectiveVolume;
    }
    if (this.alienWhispersAudio) {
      this.alienWhispersAudio.volume = this.baseVolumes.alienWhispers * effectiveVolume;
    }
    if (this.computerStartupAudio) {
      this.computerStartupAudio.volume = this.baseVolumes.computerStartup * effectiveVolume;
    }
    if (this.ringBlastAudio) {
      this.ringBlastAudio.volume = this.baseVolumes.ringBlast * effectiveVolume;
    }
  }

  // Cleanup method
  destroy() {
    // Cleanup synthesis engine
    this.synthEngine.destroy();
    
    if (this.walkingAudio) {
      this.walkingAudio.pause();
      this.walkingAudio = null;
    }
    if (this.monkAscensionAudio) {
      this.monkAscensionAudio.pause();
      this.monkAscensionAudio = null;
    }
    if (this.alienWhispersAudio) {
      this.alienWhispersAudio.pause();
      this.alienWhispersAudio = null;
    }
    if (this.computerStartupAudio) {
      this.computerStartupAudio.pause();
      this.computerStartupAudio = null;
    }
    if (this.ringBlastAudio) {
      this.ringBlastAudio.pause();
      this.ringBlastAudio = null;
    }
    if (this.jukeboxPlayer) {
      this.jukeboxPlayer.src = 'about:blank';
      if (this.jukeboxPlayer.parentNode) {
        this.jukeboxPlayer.parentNode.removeChild(this.jukeboxPlayer);
      }
      this.jukeboxPlayer = null;
    }
  }
}