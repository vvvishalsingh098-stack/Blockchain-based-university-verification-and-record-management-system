const { getContractConfig, getProvider } = require("../config/blockchain");

function getContracts() {
  const config = getContractConfig();
  return {
    rpcUrl: config.rpcUrl,
    etherscanBaseUrl: config.etherscanBaseUrl,
    addresses: config.addresses,
    abis: config.abis,
  };
}

async function getTransaction(hash) {
  if (!/^0x[a-fA-F0-9]{64}$/.test(hash)) {
    const error = new Error("Invalid transaction hash format");
    error.statusCode = 400;
    throw error;
  }

  const provider = getProvider();
  const [tx, receipt] = await Promise.all([
    provider.getTransaction(hash),
    provider.getTransactionReceipt(hash),
  ]);
  if (!tx && !receipt) {
    const error = new Error("Transaction not found on connected RPC");
    error.statusCode = 404;
    throw error;
  }

  return {
    hash,
    from: tx?.from || receipt?.from || null,
    to: tx?.to || receipt?.to || null,
    blockNumber: receipt?.blockNumber ?? tx?.blockNumber ?? null,
    status: receipt ? (receipt.status === 1 ? "confirmed" : "failed") : "pending",
    gasUsed: receipt?.gasUsed ? receipt.gasUsed.toString() : null,
    logsCount: receipt?.logs?.length ?? 0,
  };
}

module.exports = { getContracts, getTransaction };
