import hre from "hardhat";
const ethers = hre.ethers;

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deployer:", deployer.address);

  const bal = await ethers.provider.getBalance(deployer.address);
  console.log("Balance:", ethers.formatEther(bal), "ETH\n");

  const EP = await ethers.getContractFactory("EntryPoint");
  const ep = await EP.deploy();
  await ep.waitForDeployment();
  const epAddr = await ep.getAddress();
  console.log("EntryPoint:", epAddr);

  const SA = await ethers.getContractFactory("SmartAccount");
  const sa = await SA.deploy(epAddr, deployer.address);
  await sa.waitForDeployment();
  const saAddr = await sa.getAddress();
  console.log("SmartAccount:", saAddr);

  const NFT = await ethers.getContractFactory("ESimNFT");
  const nft = await NFT.deploy();
  await nft.waitForDeployment();
  const nftAddr = await nft.getAddress();
  console.log("ESimNFT:", nftAddr);

  console.log("\n--- Deployment Summary ---");
  console.log(JSON.stringify({ EntryPoint: epAddr, SmartAccount: saAddr, ESimNFT: nftAddr }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
