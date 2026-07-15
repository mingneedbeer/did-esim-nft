# did-esim-nft

POC demonstrating the identity chain: **Passkey → ERC-4337 Smart Account → did:pkh → Verifiable Credential → eSIM NFT**

## Architecture

```
Passkey (P256)
  └── owner of ──► ERC-4337 Smart Account
                      ├── did:pkh (decentralized identity)
                      ├── issues ──► Verifiable Credential (W3C)
                      └── owns ──► eSIM NFT (ERC-721)
```

## Contracts

| Contract | Description |
|----------|-------------|
| `EntryPoint.sol` | Simplified ERC-4337 entry point — validates UserOps and executes calls |
| `SmartAccount.sol` | ERC-4337 account with owner, `execute()` / `executeBatch()`, and `validateUserOp()` |
| `ESimNFT.sol` | ERC-721 NFT representing an eSIM profile (ICCID, IMSI, carrier, DID) |

## Deployed (Abstract Testnet)

| Contract | Address |
|----------|---------|
| EntryPoint | [`0x02F89e9Ad8794E2EA3bd6E16D5490404122fBa4D`](https://sepolia.abscan.org/address/0x02F89e9Ad8794E2EA3bd6E16D5490404122fBa4D) |
| SmartAccount | [`0x18D98f9559293BA0849DeC39d2e0d56893c7FF62`](https://sepolia.abscan.org/address/0x18D98f9559293BA0849DeC39d2e0d56893c7FF62) |
| ESimNFT | [`0x0300fDa2FB6666DE3115D7A2ACb217F5f3109d21`](https://sepolia.abscan.org/address/0x0300fDa2FB6666DE3115D7A2ACb217F5f3109d21) |

## Quick Start

```bash
npm install

# Run POC on local Hardhat node
npx hardhat node          # terminal 1
npx tsx src/poc.ts        # terminal 2

# Deploy to Abstract Testnet
npx hardhat run scripts/deploy-abstract.ts --network abstractTestnet

# Verify contracts
npx hardhat verify --network abstractTestnet <address> [constructor-args...]
```

## Project Structure

```
contracts/
  EntryPoint.sol      # ERC-4337 entry point (simplified)
  SmartAccount.sol    # Owner-controlled smart account
  ESimNFT.sol         # eSIM profile NFT (ERC-721)
src/
  poc.ts              # End-to-end POC script
  erc4337.ts          # Passkey generation, smart account creation, UserOp builder
  did.ts              # did:pkh creation and parsing
  vc.ts               # W3C Verifiable Credential issuance
scripts/
  deploy-abstract.ts  # Deploy script for Abstract Testnet
```

## How It Works

1. **Passkey** — P256 key pair generated (simulates WebAuthn credential)
2. **Smart Account** — ERC-4337 account deployed with the passkey as owner
3. **did:pkh** — Decentralized identifier derived from the Smart Account address (`did:pkh:eip155:31337:<address>`)
4. **eSIM NFT** — ERC-721 minted to the Smart Account via `execute()`, carrying eSIM profile data (ICCID, IMSI, carrier)
5. **Verifiable Credential** — W3C VC issued linking the DID, Smart Account, and NFT

## Tech Stack

- Solidity 0.8.27 (viaIR, cancun EVM)
- Hardhat + ethers v6
- OpenZeppelin v5 (ERC-721)
- noble-curves (P256 passkey simulation)
- TypeScript (tsx)
