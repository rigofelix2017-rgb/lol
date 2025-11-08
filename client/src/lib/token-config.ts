import { ethers } from 'ethers';

export interface Token {
  address: string;
  symbol: string;
  name: string;
  decimals: number;
  chainId: number;
  isNative?: boolean;
}

export interface TokenAllowlist {
  tokens: Token[];
  admins: string[];
}

// Base mainnet well-known tokens
export const WELL_KNOWN_TOKENS: Token[] = [
  {
    address: '0x0000000000000000000000000000000000000000', // ETH placeholder address
    symbol: 'ETH',
    name: 'Ethereum',
    decimals: 18,
    chainId: 8453, // Base mainnet
    isNative: true
  },
  {
    address: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', // USDC on Base mainnet
    symbol: 'USDC',
    name: 'USD Coin',
    decimals: 6,
    chainId: 8453, // Base mainnet
    isNative: false
  },
  {
    address: '0x4444489570afd4261d616df00de1668dad5f8cee', // PSX token on Base mainnet
    symbol: 'PSX',
    name: 'PSX Token',
    decimals: 18,
    chainId: 8453, // Base mainnet
    isNative: false
  },
  // Add more Base mainnet tokens here as needed
  // These would be real ERC20 token addresses on Base mainnet
];

// ERC20 ABI for token operations
export const ERC20_ABI = [
  {
    "inputs": [
      { "internalType": "address", "name": "spender", "type": "address" },
      { "internalType": "uint256", "name": "amount", "type": "uint256" }
    ],
    "name": "approve",
    "outputs": [{ "internalType": "bool", "name": "", "type": "bool" }],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      { "internalType": "address", "name": "owner", "type": "address" },
      { "internalType": "address", "name": "spender", "type": "address" }
    ],
    "name": "allowance",
    "outputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "address", "name": "account", "type": "address" }],
    "name": "balanceOf",
    "outputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "decimals",
    "outputs": [{ "internalType": "uint8", "name": "", "type": "uint8" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "symbol",
    "outputs": [{ "internalType": "string", "name": "", "type": "string" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "name",
    "outputs": [{ "internalType": "string", "name": "", "type": "string" }],
    "stateMutability": "view",
    "type": "function"
  }
];

export class TokenManager {
  private tokens: Map<string, Token> = new Map();

  constructor() {
    // Initialize with well-known tokens
    WELL_KNOWN_TOKENS.forEach(token => {
      this.tokens.set(token.address.toLowerCase(), token);
    });
  }

  addToken(token: Token): void {
    this.tokens.set(token.address.toLowerCase(), token);
  }

  removeToken(address: string): void {
    this.tokens.delete(address.toLowerCase());
  }

  getToken(address: string): Token | undefined {
    return this.tokens.get(address.toLowerCase());
  }

  getAllTokens(): Token[] {
    return Array.from(this.tokens.values());
  }

  getTokenBySymbol(symbol: string): Token | undefined {
    return Array.from(this.tokens.values()).find(token => 
      token.symbol.toLowerCase() === symbol.toLowerCase()
    );
  }

  isTokenAllowed(address: string): boolean {
    return this.tokens.has(address.toLowerCase());
  }

  formatTokenAmount(amount: string, token: Token): string {
    // This is a simplified version - in production you might want to use a library like bignumber.js
    const decimals = token.decimals;
    const factor = Math.pow(10, decimals);
    return (parseFloat(amount) / factor).toString();
  }

  parseTokenAmount(amount: string, token: Token): string {
    // Use ethers.js parseUnits for proper BigInt handling
    return ethers.parseUnits(amount, token.decimals).toString();
  }
}

// Singleton instance
export const tokenManager = new TokenManager();