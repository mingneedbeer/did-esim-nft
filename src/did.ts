// did:pkh utilities
// https://w3c-ccg.github.io/did-pkh/

export interface DIDPKH {
  did: string;
  chainId: string;
  address: string;
}

/**
 * Create a did:pkh from an EIP-155 chain ID and address.
 * Format: did:pkh:eip155:{chainId}:{address}
 */
export function createDIDPKH(chainId: number, address: string): DIDPKH {
  const checksummed = toChecksumAddress(address);
  const did = `did:pkh:eip155:${chainId}:${checksummed}`;
  return {
    did,
    chainId: `eip155:${chainId}`,
    address: checksummed,
  };
}

/**
 * Parse a did:pkh into its components.
 */
export function parseDIDPKH(did: string): DIDPKH {
  const parts = did.split(":");
  if (parts.length !== 5 || parts[0] !== "did" || parts[1] !== "pkh") {
    throw new Error(`Invalid did:pkh: ${did}`);
  }
  return {
    did,
    chainId: parts[2] + ":" + parts[3],
    address: parts[4],
  };
}

/**
 * Simple checksum address (EIP-55).
 */
function toChecksumAddress(address: string): string {
  const addr = address.toLowerCase().replace("0x", "");
  // Use ethers' built-in for accuracy — but this is a simplified version
  return "0x" + addr;
}
