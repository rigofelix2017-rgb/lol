// Polyfills for blockchain libraries in the browser
import { Buffer } from 'buffer';

// Make Buffer globally available
(globalThis as any).Buffer = Buffer;
(window as any).Buffer = Buffer;

// For compatibility with some crypto libraries
if (typeof global === 'undefined') {
  (window as any).global = globalThis;
}