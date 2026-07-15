// ERC-4337 Smart Account utilities
import { ethers } from "ethers";
import { p256 } from "@noble/curves/p256";

export interface Passkey {
  privateKey: Uint8Array;
  publicKey: Uint8Array;
  x: bigint;
  y: bigint;
}

/**
 * Generate a P256 key pair simulating a WebAuthn passkey.
 * In production: navigator.credentials.create()
 */
export function generatePasskey(): Passkey {
  const privateKey = p256.utils.randomPrivateKey();
  const publicKeyBytes = p256.getPublicKey(privateKey, false);
  const xHex = Array.from(publicKeyBytes.slice(1, 33)).map(b => b.toString(16).padStart(2, "0")).join("");
  const yHex = Array.from(publicKeyBytes.slice(33, 65)).map(b => b.toString(16).padStart(2, "0")).join("");
  const x = BigInt("0x" + xHex);
  const y = BigInt("0x" + yHex);
  return { privateKey, publicKey: publicKeyBytes, x, y };
}

/**
 * Create a SmartAccount: deploy EntryPoint + SmartAccount, fund it.
 */
export async function createSmartAccount(
  provider: ethers.JsonRpcProvider,
  adminWallet: ethers.Wallet
): Promise<{
  address: string;
  passkey: Passkey;
  entryPoint: ethers.Contract;
  account: ethers.Contract;
  signer: ethers.Wallet;
}> {
  const passkey = generatePasskey();

  // Deploy EntryPoint
  const EPFactory = await ethers.getContractFactory("EntryPoint", adminWallet);
  const entryPoint = await EPFactory.deploy();
  await entryPoint.waitForDeployment();
  const epAddr = await entryPoint.getAddress();

  // Deploy SmartAccount (admin = passkey owner stand-in)
  const SAFactory = await ethers.getContractFactory("SmartAccount", adminWallet);
  const account = await SAFactory.deploy(epAddr, adminWallet.address);
  await account.waitForDeployment();
  const saAddr = await account.getAddress();

  // Fund it
  const fundTx = await adminWallet.sendTransaction({
    to: saAddr,
    value: ethers.parseEther("1.0"),
  });
  await fundTx.wait();

  return { address: saAddr, passkey, entryPoint, account, signer: adminWallet };
}

/**
 * Build a minimal UserOperation for ERC-4337 testing.
 */
export function buildUserOp(
  sender: string,
  nonce: number,
  target: string,
  data: string
) {
  return {
    sender,
    nonce,
    initCode: "0x",
    callData: data,
    callGasLimit: 100000,
    verificationGasLimit: 50000,
    preVerificationGas: 21000,
    maxFeePerGas: 0,
    maxPriorityFeePerGas: 0,
    paymasterAndData: "0x",
    signature: "0x",
  };
}
