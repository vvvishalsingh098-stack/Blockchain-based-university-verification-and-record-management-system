import { useState } from "react";
import { UploadCloud, FileKey2, CheckCircle2 } from "lucide-react";
import { apiRequest } from "../utils/api";
import { computeFileSha256 } from "../utils/hash";
import { getCredentialRegistryContract } from "../utils/contract";
import {
  uploadToIpfs,
  isUserRejection,
} from "../utils/crypto";
import { useWallet } from "../context/WalletContext";
import TransactionStatus from "../components/TransactionStatus";
import CredentialCard from "../components/CredentialCard";

export default function IssueCredential() {
  const { account, connectWallet, getSigner } = useWallet();

  const [credentialId, setCredentialId] = useState(
    `CRED-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`
  );
  const [studentId, setStudentId] = useState("STU-2026-001");
  const [credentialType, setCredentialType] = useState("B.Tech Degree Certificate");
  const [expiryDate, setExpiryDate] = useState("");
  const [file, setFile] = useState(null);
  const [documentHash, setDocumentHash] = useState("");
  const [ipfsInfo, setIpfsInfo] = useState(null);

  const [txStatus, setTxStatus] = useState({ status: "idle", message: "", txHash: "" });
  const [issuing, setIssuing] = useState(false);
  const [issuedCredential, setIssuedCredential] = useState(null);

  const handleFileChange = async (e) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    if (selected.type !== "application/pdf" || !selected.name.toLowerCase().endsWith(".pdf")) {
      setFile(null);
      setDocumentHash("");
      setTxStatus({ status: "error", message: "Choose a PDF document.", txHash: "" });
      return;
    }
    if (selected.size > 15 * 1024 * 1024) {
      setFile(null);
      setDocumentHash("");
      setTxStatus({ status: "error", message: "PDF files must be 15 MB or smaller.", txHash: "" });
      return;
    }
    setFile(selected);
    setIssuedCredential(null);
    setIpfsInfo(null);
    try {
      const hash = await computeFileSha256(selected);
      setDocumentHash(hash);
    } catch (err) {
      setDocumentHash("");
      setTxStatus({
        status: "error",
        message: err?.message || "Unable to calculate the document SHA-256 hash.",
        txHash: "",
      });
    }
  };

  const handleIssue = async (e) => {
    e.preventDefault();
    if (!file || !documentHash) {
      setTxStatus({
        status: "error",
        message: "Please select a PDF certificate to hash and anchor on-chain.",
        txHash: "",
      });
      return;
    }

    setIssuing(true);
    setTxStatus({ status: "idle", message: "", txHash: "" });

    try {
      // 1. Upload PDF to IPFS (Pinata or deterministic local fallback)
      const ipfs = await uploadToIpfs(file, documentHash);
      setIpfsInfo(ipfs);

      // 2. Ensure MetaMask wallet connected
      let issuerWallet = account;
      if (!issuerWallet) {
        const connected = await connectWallet();
        if (!connected?.address) {
          setTxStatus({
            status: "rejected",
            message: "Wallet connection is required to sign the issuance transaction.",
            txHash: "",
          });
          return;
        }
        issuerWallet = connected.address;
      }

      // 3. Call CredentialRegistry.issueCredential via MetaMask
      const signer = await getSigner();
      const contract = getCredentialRegistryContract(signer);
      const expiryTimestamp = expiryDate
        ? Math.floor(new Date(expiryDate).getTime() / 1000)
        : 0;

      setTxStatus({
        status: "signing",
        message: "Please confirm CredentialRegistry.issueCredential() in MetaMask.",
        txHash: "",
      });

      const tx = await contract.issueCredential(
        credentialId,
        studentId,
        credentialType,
        ipfs.cid,
        documentHash,
        expiryTimestamp
      );

      setTxStatus({
        status: "confirming",
        message: "Waiting for Ethereum block confirmation...",
        txHash: tx.hash,
      });

      const receipt = await tx.wait();

      // 4. Save metadata & generate QR code via backend API
      const saved = await apiRequest("/credentials/issue", {
        method: "POST",
        body: JSON.stringify({
          credentialId,
          studentId,
          credentialType,
          ipfsCID: ipfs.cid,
          documentHash,
          issuerWallet,
          transactionHash: receipt.hash,
          blockNumber: receipt.blockNumber,
          expiryDate: expiryDate || null,
        }),
      });

      setIssuedCredential(saved.credential);
      setTxStatus({
        status: "confirmed",
        message: `Credential ${credentialId} anchored on-chain and saved to registry.`,
        txHash: receipt.hash,
      });
    } catch (err) {
      if (isUserRejection(err)) {
        setTxStatus({
          status: "rejected",
          message: "MetaMask signature was rejected by the user.",
          txHash: "",
        });
      } else {
        setTxStatus({
          status: "error",
          message: err?.reason || err?.shortMessage || err?.message || "Issuance failed",
          txHash: "",
        });
      }
    } finally {
      setIssuing(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Issue Verifiable Credential</h1>
        <p className="text-sm text-slate-400">
          Hash PDF in browser (Web Crypto SHA-256) &rarr; Pin to IPFS &rarr; Sign MetaMask
          transaction &rarr; Store metadata &amp; QR code
        </p>
      </div>

      <TransactionStatus {...txStatus} />

      <form onSubmit={handleIssue} className="card-surface p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Credential ID
            </label>
            <input
              type="text"
              required
              className="input-field font-mono"
              value={credentialId}
              onChange={(e) => setCredentialId(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Student ID
            </label>
            <input
              type="text"
              required
              className="input-field"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Credential Type
            </label>
            <select
              className="input-field"
              value={credentialType}
              onChange={(e) => setCredentialType(e.target.value)}
            >
              <option>B.Tech Degree Certificate</option>
              <option>Official Academic Transcript</option>
              <option>Provisional Degree Certificate</option>
              <option>Honors Merit Certificate</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Expiry Date (Optional)
            </label>
            <input
              type="date"
              className="input-field"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
            />
          </div>
        </div>

        <div className="border-2 border-dashed border-navy-600 rounded-xl p-6 text-center bg-navy-900/50 space-y-2">
          <UploadCloud className="w-8 h-8 text-teal-400 mx-auto" />
          <label className="block cursor-pointer">
            <span className="text-sm font-medium text-white">
              {file ? file.name : "Upload Credential PDF Document"}
            </span>
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleFileChange}
              className="hidden"
            />
            <p className="text-xs text-teal-400 mt-1 underline">Choose PDF file</p>
          </label>
        </div>

        {documentHash && (
          <div className="bg-navy-900 border border-navy-700 rounded-lg p-4 space-y-2 text-xs">
            <div className="flex items-center gap-2 text-teal-400 font-semibold">
              <FileKey2 className="w-4 h-4" />
              SHA-256 Digest Computed (Web Crypto API)
            </div>
            <p className="font-mono text-slate-200 break-all">{documentHash}</p>
            {ipfsInfo && (
              <p className="text-slate-400">
                IPFS CID ({ipfsInfo.mode}):{" "}
                <span className="font-mono text-teal-400">{ipfsInfo.cid}</span>
              </p>
            )}
          </div>
        )}

        <button type="submit" disabled={issuing} className="btn-primary w-full">
          <CheckCircle2 className="w-4 h-4" />
          {issuing ? "Issuing On-Chain..." : "Issue Credential on Blockchain"}
        </button>
      </form>

      {issuedCredential && (
        <div className="space-y-3">
          <h2 className="text-lg font-bold text-white">Issued Credential Preview</h2>
          <CredentialCard credential={issuedCredential} />
        </div>
      )}
    </div>
  );
}
