import { BrowserProvider, JsonRpcSigner, FallbackProvider, JsonRpcProvider } from 'ethers'
import { useMemo } from 'react'
import type { Account, Chain, Client, Transport } from 'viem'
import { type Config, useConnectorClient, useClient } from 'wagmi'

/**
 * Convert Wagmi client to ethers signer
 * This allows us to use ethers.js with any Wagmi-connected wallet (including embedded wallets)
 */
export function clientToSigner(client: Client<Transport, Chain, Account>) {
  const { account, chain, transport } = client
  const network = {
    chainId: chain.id,
    name: chain.name,
    ensAddress: chain.contracts?.ensRegistry?.address,
  }
  const provider = new BrowserProvider(transport, network)
  const signer = new JsonRpcSigner(provider, account.address)
  return signer
}

/**
 * React hook to get an ethers signer from the current Wagmi connection
 * Use this when you need to send transactions (like tipping)
 */
export function useEthersSigner({ chainId }: { chainId?: number } = {}) {
  const { data: client } = useConnectorClient<Config>({ chainId })
  return useMemo(() => (client ? clientToSigner(client) : undefined), [client])
}

/**
 * Convert Wagmi client to ethers provider
 * This allows read-only operations like getting balances, calling view functions, etc.
 */
export function clientToProvider(client: Client<Transport, Chain>) {
  const { chain, transport } = client
  const network = {
    chainId: chain.id,
    name: chain.name,
    ensAddress: chain.contracts?.ensRegistry?.address,
  }
  
  if (transport.type === 'fallback') {
    const providers = (transport.transports as ReturnType<Transport>[]).map(
      ({ value }) => new JsonRpcProvider(value?.url, network),
    )
    if (providers.length === 1) return providers[0]
    return new FallbackProvider(providers)
  }
  return new JsonRpcProvider(transport.url, network)
}

/**
 * React hook to get an ethers provider from the current Wagmi connection
 * Use this for read-only operations that don't require signing
 */
export function useEthersProvider({ chainId }: { chainId?: number } = {}) {
  const client = useClient<Config>({ chainId })
  return useMemo(() => (client ? clientToProvider(client) : undefined), [client])
}

/**
 * Hook that provides both signer and provider for convenience
 * Returns { signer, provider, isConnected }
 */
export function useEthersConnection({ chainId }: { chainId?: number } = {}) {
  const signer = useEthersSigner({ chainId })
  const provider = useEthersProvider({ chainId })
  
  return useMemo(() => ({
    signer,
    provider,
    isConnected: !!signer && !!provider
  }), [signer, provider])
}