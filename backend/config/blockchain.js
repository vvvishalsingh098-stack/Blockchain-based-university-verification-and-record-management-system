const fs = require("fs");
const path = require("path");
const { ethers } = require("ethers");

function loadArtifact(contractName) {
  const bundledAbiPath = path.join(__dirname, "..", "abi", `${contractName}.json`);
  if (fs.existsSync(bundledAbiPath)) {
    return JSON.parse(fs.readFileSync(bundledAbiPath, "utf8"));
  }

  const artifactPath = path.join(
    __dirname,
    "..",
    "..",
    "blockchain",
    "artifacts",
    "contracts",
    `${contractName}.sol`,
    `${contractName}.json`
  );

  if (!fs.existsSync(artifactPath)) {
    return null;
  }

  const raw = fs.readFileSync(artifactPath, "utf8");
  const parsed = JSON.parse(raw);
  return parsed.abi;
}

function loadLocalDeployments() {
  const deployPath = path.join(__dirname, "..", "..", "blockchain", "deployments.json");
  if (!fs.existsSync(deployPath)) {
    return {};
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(deployPath, "utf8"));
    return parsed.contracts || {};
  } catch {
    return {};
  }
}

function getContractConfig() {
  const localAddresses = loadLocalDeployments();

  const addresses = {
    UniversityRegistry:
      process.env.UNIVERSITY_CONTRACT_ADDRESS || localAddresses.UniversityRegistry || "",
    AcademicRecordRegistry:
      process.env.RECORD_CONTRACT_ADDRESS || localAddresses.AcademicRecordRegistry || "",
    CredentialRegistry:
      process.env.CREDENTIAL_CONTRACT_ADDRESS || localAddresses.CredentialRegistry || "",
  };

  const abis = {
    UniversityRegistry: loadArtifact("UniversityRegistry"),
    AcademicRecordRegistry: loadArtifact("AcademicRecordRegistry"),
    CredentialRegistry: loadArtifact("CredentialRegistry"),
  };

  return {
    rpcUrl: process.env.RPC_URL || "http://127.0.0.1:8545",
    etherscanBaseUrl: process.env.ETHERSCAN_BASE_URL || "https://sepolia.etherscan.io",
    addresses,
    abis,
  };
}

function getProvider() {
  const rpcUrl = process.env.RPC_URL || "http://127.0.0.1:8545";
  return new ethers.JsonRpcProvider(rpcUrl);
}

async function verifyCredentialOnChain(credentialId) {
  const config = getContractConfig();
  const address = config.addresses.CredentialRegistry;
  const abi = config.abis.CredentialRegistry;

  if (!address || !abi) {
    return { available: false, reason: "Contract address or ABI not configured" };
  }

  try {
    const provider = getProvider();
    const contract = new ethers.Contract(address, abi, provider);
    const res = await contract.verifyCredential(credentialId);
    let transactionHash = "";
    try {
      const entries = await contract.queryFilter(
        contract.filters.CredentialIssued(credentialId),
        0,
        "latest"
      );
      transactionHash = entries[entries.length - 1]?.transactionHash || "";
    } catch (eventError) {
      console.warn("Unable to load credential issuance event:", eventError.message);
    }

    return {
      available: true,
      found: true,
      studentId: res.studentId,
      credentialType: res.credentialType,
      ipfsCID: res.ipfsCID,
      documentHash: res.documentHash,
      issueDate: Number(res.issueDate),
      expiryDate: Number(res.expiryDate),
      issuer: res.issuer,
      isValid: res.isValid,
      isExpired: res.isExpired,
      transactionHash,
    };
  } catch (err) {
    const message = err?.shortMessage || err?.message || "";
    if (message.includes("CredentialNotFound")) {
      return { available: true, found: false };
    }
    return { available: false, reason: message || "On-chain verification failed" };
  }
}

async function verifyHashOnChain(credentialId, documentHash) {
  const config = getContractConfig();
  const address = config.addresses.CredentialRegistry;
  const abi = config.abis.CredentialRegistry;

  if (!address || !abi) {
    return { available: false };
  }

  try {
    const provider = getProvider();
    const contract = new ethers.Contract(address, abi, provider);
    const [hashMatches, isCurrentlyValid] = await contract[
      "verifyDocumentHash(string,bytes32)"
    ](
      credentialId,
      documentHash
    );
    const record = await contract.verifyCredential(credentialId);
    return {
      available: true,
      hashMatches,
      isCurrentlyValid,
      isExpired: record.isExpired,
      isRevoked: !record.isValid && !record.isExpired,
    };
  } catch (err) {
    return { available: false, reason: err?.shortMessage || err?.message };
  }
}

module.exports = {
  getContractConfig,
  getProvider,
  verifyCredentialOnChain,
  verifyHashOnChain,
};
