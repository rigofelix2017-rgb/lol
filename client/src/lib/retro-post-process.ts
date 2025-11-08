import * as BABYLON from '@babylonjs/core';

// 16-bit color quantization with z-buffer overflow for authentic 90's retro look
export function createRetroPostProcess(camera: BABYLON.Camera, scene: BABYLON.Scene): BABYLON.PostProcess {
  // Register custom shader BEFORE creating the PostProcess
  BABYLON.Effect.ShadersStore['retro90sFragmentShader'] = `
    #ifdef GL_ES
    precision highp float;
    #endif
    
    varying vec2 vUV;
    uniform sampler2D textureSampler;
    uniform sampler2D depthSampler;
    uniform float colorDepth;
    uniform float ditherStrength;
    uniform float depthPrecision;
    uniform float scanlineIntensity;
    uniform vec2 screenSize;
    
    // 16-bit color quantization (5-6-5 RGB format like 90's hardware)
    vec3 quantizeColor(vec3 color) {
      // 5 bits red, 6 bits green, 5 bits blue (65,536 colors)
      float rLevels = 32.0; // 2^5
      float gLevels = 64.0; // 2^6
      float bLevels = 32.0; // 2^5
      
      color.r = floor(color.r * rLevels) / rLevels;
      color.g = floor(color.g * gLevels) / gLevels;
      color.b = floor(color.b * bLevels) / bLevels;
      
      return color;
    }
    
    // Bayer matrix dithering for smooth gradients
    float bayerMatrix8x8(vec2 position) {
      int x = int(mod(position.x, 8.0));
      int y = int(mod(position.y, 8.0));
      
      // 8x8 Bayer matrix
      int index = y * 8 + x;
      float matrix[64];
      matrix[0] = 0.0; matrix[1] = 32.0; matrix[2] = 8.0; matrix[3] = 40.0;
      matrix[4] = 2.0; matrix[5] = 34.0; matrix[6] = 10.0; matrix[7] = 42.0;
      matrix[8] = 48.0; matrix[9] = 16.0; matrix[10] = 56.0; matrix[11] = 24.0;
      matrix[12] = 50.0; matrix[13] = 18.0; matrix[14] = 58.0; matrix[15] = 26.0;
      matrix[16] = 12.0; matrix[17] = 44.0; matrix[18] = 4.0; matrix[19] = 36.0;
      matrix[20] = 14.0; matrix[21] = 46.0; matrix[22] = 6.0; matrix[23] = 38.0;
      matrix[24] = 60.0; matrix[25] = 28.0; matrix[26] = 52.0; matrix[27] = 20.0;
      matrix[28] = 62.0; matrix[29] = 30.0; matrix[30] = 54.0; matrix[31] = 22.0;
      matrix[32] = 3.0; matrix[33] = 35.0; matrix[34] = 11.0; matrix[35] = 43.0;
      matrix[36] = 1.0; matrix[37] = 33.0; matrix[38] = 9.0; matrix[39] = 41.0;
      matrix[40] = 51.0; matrix[41] = 19.0; matrix[42] = 59.0; matrix[43] = 27.0;
      matrix[44] = 49.0; matrix[45] = 17.0; matrix[46] = 57.0; matrix[47] = 25.0;
      matrix[48] = 15.0; matrix[49] = 47.0; matrix[50] = 7.0; matrix[51] = 39.0;
      matrix[52] = 13.0; matrix[53] = 45.0; matrix[54] = 5.0; matrix[55] = 37.0;
      matrix[56] = 63.0; matrix[57] = 31.0; matrix[58] = 55.0; matrix[59] = 23.0;
      matrix[60] = 61.0; matrix[61] = 29.0; matrix[62] = 53.0; matrix[63] = 21.0;
      
      return matrix[index] / 64.0;
    }
    
    void main(void) {
      vec2 uv = vUV;
      vec4 color = texture2D(textureSampler, uv);
      
      // Apply dithering before quantization for smooth gradients
      // Use actual screen size from uniform instead of hard-coded resolution
      vec2 pixelPos = uv * screenSize;
      float dither = (bayerMatrix8x8(pixelPos) - 0.5) * ditherStrength;
      color.rgb += vec3(dither);
      
      // 16-bit color quantization (65,536 colors)
      color.rgb = quantizeColor(color.rgb);
      
      // Z-buffer overflow effect (depth precision artifacts)
      // Read depth from depth texture instead of gl_FragCoord.z
      float depth = texture2D(depthSampler, uv).r;
      float depthQuantized = floor(depth * depthPrecision) / depthPrecision;
      float depthBanding = mod(depthQuantized * 200.0, 1.0);
      
      // Add subtle banding artifacts based on depth
      color.rgb += vec3(depthBanding * 0.02);
      
      // CRT scanlines for that authentic monitor feel
      float scanline = sin(uv.y * 800.0) * scanlineIntensity;
      color.rgb -= vec3(scanline);
      
      // Very subtle vignette for CRT monitor feel
      vec2 vignetteUV = uv * 2.0 - 1.0;
      float vignette = 1.0 - dot(vignetteUV, vignetteUV) * 0.03;
      color.rgb *= vignette;
      
      gl_FragColor = color;
    }
  `;

  // Enable depth renderer to capture depth information
  const depthRenderer = scene.enableDepthRenderer(camera);
  
  // Create the PostProcess AFTER registering the shader
  const retroShader = new BABYLON.PostProcess(
    'retro90s',
    'retro90s',
    ['colorDepth', 'ditherStrength', 'depthPrecision', 'scanlineIntensity', 'screenSize'],
    ['depthSampler'],
    1.0,
    camera
  );

  // Set shader parameters for subtle retro look (reduced for better visibility)
  retroShader.onApply = (effect) => {
    effect.setFloat('colorDepth', 64.0); // Reduced color quantization for better clarity
    effect.setFloat('ditherStrength', 0.005); // Much lighter dithering
    effect.setFloat('depthPrecision', 2000.0); // Higher precision = less artifacts
    effect.setFloat('scanlineIntensity', 0.02); // Very subtle scanlines
    effect.setVector2('screenSize', new BABYLON.Vector2(
      scene.getEngine().getRenderWidth(),
      scene.getEngine().getRenderHeight()
    ));
    effect.setTexture('depthSampler', depthRenderer.getDepthMap());
  };

  return retroShader;
}
