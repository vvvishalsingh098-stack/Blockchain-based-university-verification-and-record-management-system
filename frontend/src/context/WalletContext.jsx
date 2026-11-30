import { createContext, useContext, useEffect, useState } from "react";
import { ethers } from "ethers";
import { isUserRejection } from "../utils/crypto";

const WalletContext = createContext(null);

export function WalletProvider({ children }) {
  const [account, setAccount] = useState("");
  const [chainId, setChainId] = useState(null);
  const [provider, setProvider] = useState(null);
  const [connecting, setConnecting] = useState(false);
  const [walletError, setWalletError] = useState("");

  useEffect(() => {
    if (!window.ethereum) return;

    const handleAccountsChanged = (accounts) => {
      setAccount(accounts[0] || "");
    };

    const handleChainChanged = (hexChainId) => {
      setChainId(parseInt(hexChainId, 16));
    };

    window.ethereum
      .request({ method: "eth_accounts" })
      .then((accounts) => {
        if (accounts.length > 0) {
          const browserProvider = new ethers.BrowserProvider(window.ethereum);
          setProvider(browserProvider);
          setAccount(accounts[0]);
          browserProvider.getNetwork().then((net) => setChainId(Number(net.chainId)));
        }
      })
      .catch(() => {});

    window.ethereum.on("accountsChanged", handleAccountsChanged);
    window.ethereum.on("chainChanged", handleChainChanged);

    return () => {
      window.ethereum.removeListener("accountsChanged", handleAccountsChanged);
      window.ethereum.removeListener("chainChanged", handleChainChanged);
    };
  }, []);

  async function connectWallet() {
    setWalletError("");
    if (!window.ethereum) {
      setWalletError("MetaMask not detected. Install MetaMask to sign transactions.");
      return null;
    }

    setConnecting(true);
    try {
      const browserProvider = new ethers.BrowserProvider(window.ethereum);
      await browserProvider.send("eth_requestAccounts", []);
      const signer = await browserProvider.getSigner();
      const address = await signer.getAddress();
      const network = await browserProvider.getNetwork();

      setProvider(browserProvider);
      setAccount(address);
      setChainId(Number(network.chainId));
      return { provider: browserProvider, signer, address };
    } catch (err) {
      if (isUserRejection(err)) {
        setWalletError("Wallet connection request was rejected in MetaMask.");
      } else {
        setWalletError(err?.message || "Failed to connect MetaMask wallet.");
      }
      return null;
    } finally {
      setConnecting(false);
    }
  }

  function disconnectWallet() {
    setAccount("");
    setProvider(null);
    setChainId(null);
    setWalletError("");
  }

  async function getSigner() {
    if (!window.ethereum) {
      throw new Error("MetaMask is not installed");
    }
    const browserProvider = provider || new ethers.BrowserProvider(window.ethereum);
    await browserProvider.send("eth_requestAccounts", []);
    return browserProvider.getSigner();
  }

  return (
    <WalletContext.Provider
      value={{
        account,
        chainId,
        provider,
        connecting,
        walletError,
        connectWallet,
        disconnectWallet,
        getSigner,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  return useContext(WalletContext);
}
