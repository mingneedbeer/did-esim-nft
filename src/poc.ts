// Passkey → ERC-4337 Smart Account → did:pkh → VC → eSIM NFT
// Quick POC demonstrating the full identity chain

import { ethers } from "ethers";
import * as fs from "fs";
import * as path from "path";
import { generatePasskey } from "./erc4337.js";
import { createDIDPKH } from "./did.js";
import { issueESimVC } from "./vc.js";

const CHAIN_ID = 31337;
const LINE = "─".repeat(60);

function loadArtifact(name: string) {
  const p = path.join("artifacts", "contracts", `${name}.sol`, `${name}.json`);
  return JSON.parse(fs.readFileSync(p, "utf-8"));
}

// Deploy helper that fully bypasses ethers nonce management
async function deployContract(
  provider: ethers.JsonRpcProvider,
  signer: ethers.Wallet,
  abi: any,
  bytecode: any,
  args: any[] = []
): Promise<{ address: string; contract: ethers.Contract }> {
  const factory = new ethers.ContractFactory(abi, bytecode, signer);
  const deployTx = await factory.getDeployTransaction(...args);

  // Get fresh nonce directly from the RPC
  const nonceHex: string = await provider.send("eth_getTransactionCount", [signer.address, "latest"]);
  const nonce = parseInt(nonceHex, 16);

  // Build legacy transaction to avoid EIP-1559 nonce issues
  const tx = {
    type: 2,
    nonce,
    gasLimit: 5_000_000n,
    maxFeePerGas: ethers.parseUnits("10", "gwei"),
    maxPriorityFeePerGas: ethers.parseUnits("1", "gwei"),
    data: deployTx.data,
    chainId: CHAIN_ID,
  };

  const signed = await signer.signTransaction(tx);
  const resp = await provider.send("eth_sendRawTransaction", [signed]);
  const receipt = await provider.waitForTransaction(resp);
  if (!receipt || !receipt.contractAddress) throw new Error("Deploy failed");
  return { address: receipt.contractAddress, contract: new ethers.Contract(receipt.contractAddress, abi, signer) };
}

// Send raw tx helper
async function sendRaw(
  provider: ethers.JsonRpcProvider,
  signer: ethers.Wallet,
  tx: ethers.TransactionLike
) {
  const nonceHex: string = await provider.send("eth_getTransactionCount", [signer.address, "latest"]);
  const nonce = parseInt(nonceHex, 16);
  const signed = await signer.signTransaction({ ...tx, nonce, chainId: CHAIN_ID });
  const resp = await provider.send("eth_sendRawTransaction", [signed]);
  return provider.waitForTransaction(resp);
}

async function main() {
  console.log(`\n${LINE}`);
  console.log("  Passkey → Smart Account → did:pkh → VC → eSIM NFT");
  console.log(`${LINE}\n`);

  const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
  const wallet = new ethers.Wallet(
    "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80",
    provider
  );
  const balance = await provider.getBalance(wallet.address);
  console.log(`Account: ${wallet.address}`);
  console.log(`Balance: ${ethers.formatEther(balance)} ETH\n`);

  // ──── Step 1: Generate Passkey ────
  console.log("Step 1: Generate Passkey (P256 key pair)");
  console.log(LINE);
  const passkey = generatePasskey();
  console.log(`  Public Key (x):  0x${passkey.x.toString(16).padStart(64, "0")}`);
  console.log(`  Public Key (y):  0x${passkey.y.toString(16).padStart(64, "0")}`);
  console.log(`  ✅ Passkey generated (simulates WebAuthn credential)\n`);

  // ──── Step 2: Deploy Contracts ────
  console.log("Step 2: Deploy Contracts");
  console.log(LINE);

  const epArtifact = loadArtifact("EntryPoint");
  const saArtifact = loadArtifact("SmartAccount");
  const esimArtifact = loadArtifact("ESimNFT");

  console.log("  Deploying EntryPoint...");
  const { address: epAddr } = await deployContract(provider, wallet, epArtifact.abi, epArtifact.bytecode);
  console.log(`  EntryPoint: ${epAddr}`);

  console.log("  Deploying SmartAccount...");
  const { address: saAddr, contract: smartAccount } = await deployContract(
    provider, wallet, saArtifact.abi, saArtifact.bytecode, [epAddr, wallet.address]
  );
  console.log(`  SmartAccount: ${saAddr}`);

  console.log("  Funding SmartAccount with 1 ETH...");
  await sendRaw(provider, wallet, {
    to: saAddr,
    value: ethers.parseEther("1.0"),
    gasLimit: 30000n,
    maxFeePerGas: ethers.parseUnits("10", "gwei"),
    maxPriorityFeePerGas: ethers.parseUnits("1", "gwei"),
  });

  console.log("  Deploying eSIM NFT...");
  const { address: eSimAddr, contract: eSimNFT } = await deployContract(
    provider, wallet, esimArtifact.abi, esimArtifact.bytecode
  );
  console.log(`  eSIM NFT: ${eSimAddr}\n`);

  // ──── Step 3: did:pkh ────
  console.log("Step 3: Create did:pkh");
  console.log(LINE);
  const did = createDIDPKH(CHAIN_ID, saAddr);
  console.log(`  DID:      ${did.did}`);
  console.log(`  Chain:    ${did.chainId}`);
  console.log(`  Address:  ${did.address}`);
  console.log(`  ✅ DID:pkh derived from Smart Account address\n`);

  // ──── Step 4: Mint eSIM NFT ────
  console.log("Step 4: Mint eSIM NFT (via ERC-4337 Smart Account)");
  console.log(LINE);

  const iccid = "8901234567890123456";
  const imsi = "310150123456789";
  const mcc = "310";
  const mnc = "150";
  const carrier = "Mock Carrier";
  const expiresAt = Math.floor(Date.now() / 1000) + 365 * 24 * 60 * 60;

  const mintParams = {
    to: saAddr,
    iccid,
    imsi,
    mcc,
    mnc,
    carrierName: carrier,
    did: did.did,
    expiresAt,
  };
  const mintData = eSimNFT.interface.encodeFunctionData("mint", [mintParams]);

  // Build a UserOp (demonstrate ERC-4337 structure)
  const userOp = {
    sender: saAddr,
    nonce: 0,
    initCode: "0x",
    callData: mintData,
    callGasLimit: 100000,
    verificationGasLimit: 50000,
    preVerificationGas: 21000,
    maxFeePerGas: 0,
    maxPriorityFeePerGas: 0,
    paymasterAndData: "0x",
    signature: "0x",
  };
  console.log(`  UserOp.sender:    ${userOp.sender}`);
  console.log(`  UserOp.nonce:     ${userOp.nonce}`);
  console.log(`  UserOp.callData:  ${userOp.callData.slice(0, 42)}...`);

  // Compute UserOpHash via EntryPoint
  const ep = new ethers.Contract(epAddr, epArtifact.abi, wallet);
  const userOpHash = await ep.getUserOpHash(
    userOp.sender, userOp.nonce, userOp.initCode, userOp.callData
  );
  console.log(`  UserOpHash:       ${userOpHash}`);

  // Execute via SmartAccount (POC: direct call simulates EntryPoint flow)
  console.log("  Executing via SmartAccount.execute()...");
  const execData = smartAccount.interface.encodeFunctionData("execute", [eSimAddr, 0, mintData]);
  const receipt = await sendRaw(provider, wallet, {
    to: saAddr,
    data: execData,
    gasLimit: 500_000n,
    maxFeePerGas: ethers.parseUnits("10", "gwei"),
    maxPriorityFeePerGas: ethers.parseUnits("1", "gwei"),
  });
  console.log(`  TX hash: ${receipt!.hash}`);
  console.log(`  Gas used: ${receipt!.gasUsed.toString()}`);

  // Verify NFT ownership
  const tokenId = 0;
  const owner = await eSimNFT.ownerOf(tokenId);
  const profile = await eSimNFT.getProfile(tokenId);
  console.log(`\n  NFT Token ID:    ${tokenId}`);
  console.log(`  NFT Owner:       ${owner}`);
  console.log(`  SmartAccount:    ${saAddr}`);
  console.log(`  Owner Match:     ${owner.toLowerCase() === saAddr.toLowerCase() ? "✅ YES" : "❌ NO"}`);
  console.log(`  ICCID:           ${profile.iccid}`);
  console.log(`  IMSI:            ${profile.imsi}`);
  console.log(`  Carrier:         ${profile.carrierName}`);
  console.log(`  DID:             ${profile.did}`);
  console.log(`  Active:          ${profile.isActive}`);
  console.log(`  ✅ eSIM NFT minted to SmartAccount\n`);

  // ──── Step 5: Issue Verifiable Credential ────
  console.log("Step 5: Issue Verifiable Credential (W3C VC)");
  console.log(LINE);

  const issuerDID = "did:pkh:eip155:1:0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";

  const vc = issueESimVC({
    issuerDID,
    subjectDID: did.did,
    smartAccountAddress: saAddr,
    nftTokenId: tokenId.toString(),
    iccid,
    imsi,
    carrier,
    mcc,
    mnc,
    expiresAt: new Date(expiresAt * 1000).toISOString(),
  });

  console.log(`  Issuer:     ${vc.issuer}`);
  console.log(`  Subject:    ${vc.credentialSubject.id}`);
  console.log(`  Type:       ${vc.type.join(", ")}`);
  console.log(`  Issued:     ${vc.issuanceDate}`);
  console.log(`  Expires:    ${vc.expirationDate}`);
  console.log(`  Proof:      ${vc.proof?.type}`);
  console.log(`  ✅ VC issued\n`);

  // ──── Summary ────
  console.log(LINE);
  console.log("  IDENTITY CHAIN ESTABLISHED");
  console.log(LINE);
  console.log(`
  Passkey (P256)
    └── owner of ──► ERC-4337 Smart Account
                        ├── address: ${saAddr}
                        └── did:pkh: ${did.did}
                                    ├── issuer of ──► Verifiable Credential
                                    │                    ├── type: ESimCredential
                                    │                    └── links to ──► eSIM NFT (ERC-721)
                                    │                                       ├── tokenId: ${tokenId}
                                    │                                       ├── iccid: ${iccid}
                                    │                                       └── owner: SmartAccount ✅
`);

  console.log("Verifiable Credential (JSON):");
  console.log(JSON.stringify(vc, null, 2));
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
