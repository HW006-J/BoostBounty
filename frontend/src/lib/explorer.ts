import { monadTestnet } from "viem/chains";

export function explorerTxUrl(chainId: number | undefined, hash: string): string | undefined {
  if (chainId === monadTestnet.id) {
    return `${monadTestnet.blockExplorers.default.url}/tx/${hash}`;
  }
  return undefined;
}

export function explorerAddressUrl(chainId: number | undefined, address: string): string | undefined {
  if (chainId === monadTestnet.id) {
    return `${monadTestnet.blockExplorers.default.url}/address/${address}`;
  }
  return undefined;
}

export function truncateHash(hash: string, chars = 6): string {
  if (hash.length <= chars * 2 + 2) return hash;
  return `${hash.slice(0, chars + 2)}…${hash.slice(-chars)}`;
}
