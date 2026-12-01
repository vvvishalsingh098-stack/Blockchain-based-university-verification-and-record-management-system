import { useEffect, useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import {
  UploadCloud,
  FileKey2,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Wallet,
  Loader2,
} from "lucide-react";
import { apiRequest } from "../utils/api";
import { computeFileSha256 } from "../utils/hash";
import { getCredentialRegistryContract } from "../utils/contract";
import { uploadCredentialFile, isUserRejection } from "../utils/crypto";
import { stampDocumentWithQr } from "../utils/stampDocument";
import { useWallet } from "../context/WalletContext";
import TransactionStatus from "../components/TransactionStatus";
import CredentialCard from "../components/CredentialCard";
import { useToast } from "../components/Toast";

export default function IssueCredential() {
  const { account, connectWallet, getSigner } = useWallet();
  const showToast = useToast();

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
  const [hashing, setHashing] = useState(false);
  const [transactionConfirmed, setTransactionConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const hashRequestId = useRef(0);
  const qrCanvasRef = useRef(null);
  const [stampedFileUrl, setStampedFileUrl] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const verifyUrl = `${window.location.origin}/verify/${encodeURIComponent(credentialId)}`;

  useEffect(() => {
    if (!file || (file.type !== "application/pdf" && !file.type.startsWith("image/"))) {
      setPreviewUrl("");
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    return () => {
      if (stampedFileUrl) URL.revokeObjectURL(stampedFileUrl);
    };
  }, [stampedFileUrl]);

  const steps = [
    { label: "Hash", complete: Boolean(documentHash) },
    { label: "Upload", complete: Boolean(ipfsInfo) },
    { label: "Transaction", complete: transactionConfirmed },
    { label: "Save", complete: Boolean(issuedCredential) },
  ];
  const activeStep = steps.findIndex((step) => !step.complete);

  const processSelectedFile = async (selected) => {
    if (!selected) return;
    const requestId = ++hashRequestId.current;
    setFile(null);
    setDocumentHash("");
    setIssuedCredential(null);
    setIpfsInfo(null);
    setTransactionConfirmed(false);
    setHashing(false);
    const extension = selected.name.split(".").pop()?.toLowerCase();
    const allowedTypes = new Map([
      ["pdf", ["application/pdf"]],
      ["png", ["image/png"]],
      ["jpg", ["image/jpeg"]],
      ["jpeg", ["image/jpeg"]],
      ["doc", ["application/msword", "application/octet-stream"]],
      [
        "docx",
        [
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "application/octet-stream",
        ],
      ],
    ]);
    if (selected.size === 0) {
      const message = "The selected file is empty. Choose a non-empty document.";
      setTxStatus({ status: "error", message, txHash: "" });
      showToast(message, "error");
      return;
    }
    if (!allowedTypes.get(extension)?.includes(selected.type)) {
      const message = "Choose a PDF, PNG, JPG, DOC, or DOCX document.";
      setTxStatus({ status: "error", message, txHash: "" });
      showToast(message, "error");
      return;
    }
    if (selected.size > 10 * 1024 * 1024) {
      const message = "Files must be 10 MB or smaller.";
      setTxStatus({ status: "error", message, txHash: "" });
      showToast(message, "error");
      return;
    }
    setFile(selected);
    setStampedFileUrl("");
    setQrDataUrl("");
    setHashing(true);
    try {
      const hash = await computeFileSha256(selected);
      if (requestId === hashRequestId.current) setDocumentHash(hash);
    } catch (err) {
      if (requestId !== hashRequestId.current) return;
      setTxStatus({
        status: "error",
        message: err?.message || "Unable to calculate the document SHA-256 hash.",
        txHash: "",
      });
      showToast(err?.message || "Unable to calculate the document SHA-256 hash.", "error");
    } finally {
      if (requestId === hashRequestId.current) setHashing(false);
    }
  };

  const handleFileChange = (event) => processSelectedFile(event.target.files?.[0]);

  const handleFileDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    processSelectedFile(event.dataTransfer.files?.[0]);
  };

  const handleIssue = async (e) => {
    e.preventDefault();
    if (!file || !documentHash) {
      const message = "Please select a PDF certificate to hash and anchor on-chain.";
      setTxStatus({
        status: "error",
        message,
        txHash: "",
      });
      showToast(message, "error");
      return;
    }

    setIssuing(true);
    setTransactionConfirmed(false);
    setSaving(false);
    setTxStatus({ status: "idle", message: "", txHash: "" });

    try {
      const qrCanvas = qrCanvasRef.current;
      if (!qrCanvas) throw new Error("The verification QR code could not be generated.");
      const qrPngDataUrl = qrCanvas.toDataURL("image/png");
      const stampedCopy = await stampDocumentWithQr(file, qrPngDataUrl);
      const stampedDocumentHash = stampedCopy
        ? await computeFileSha256(stampedCopy)
        : "";

      // Upload the untouched source file; the on-chain hash always identifies these bytes.
      const storedFile = await uploadCredentialFile(file);
      const contractFileReference = storedFile.cid || storedFile.fileUrl;
      setIpfsInfo({ ...storedFile, cid: storedFile.cid || storedFile.fileUrl });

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
          showToast("Connect a wallet to sign the issuance transaction.", "error");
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
        contractFileReference,
        documentHash,
        expiryTimestamp
      );

      setTxStatus({
        status: "confirming",
        message: "Waiting for Ethereum block confirmation...",
        txHash: tx.hash,
      });

      const receipt = await tx.wait();
      setTransactionConfirmed(true);
      setSaving(true);

      // 4. Save metadata & generate QR code via backend API
      const saved = await apiRequest("/credentials/issue", {
        method: "POST",
        body: JSON.stringify({
          credentialId,
          studentId,
          credentialType,
          ipfsCID: storedFile.cid,
          fileUrl: storedFile.fileUrl,
          documentHash,
          stampedDocumentHash,
          issuerWallet,
          transactionHash: receipt.hash,
          blockNumber: receipt.blockNumber,
          expiryDate: expiryDate || null,
        }),
      });

      setIssuedCredential(saved.credential);
      setQrDataUrl(qrPngDataUrl);
      if (stampedCopy) setStampedFileUrl(URL.createObjectURL(stampedCopy));
      setSaving(false);
      setTxStatus({
        status: "confirmed",
        message: `Credential ${credentialId} anchored on-chain and saved to registry.`,
        txHash: receipt.hash,
      });
      showToast("Credential issued and saved to the registry.");
    } catch (err) {
      if (isUserRejection(err)) {
        setTxStatus({
          status: "rejected",
          message: "MetaMask signature was rejected by the user.",
          txHash: "",
        });
        showToast("MetaMask signature was rejected.", "error");
      } else {
        setTxStatus({
          status: "error",
          message: err?.reason || err?.shortMessage || err?.message || "Issuance failed",
          txHash: "",
        });
        showToast(err?.reason || err?.shortMessage || err?.message || "Issuance failed", "error");
      }
    } finally {
      setIssuing(false);
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex items-start gap-4">
        <div className="hidden sm:flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
          <FileKey2 className="h-6 w-6" />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">Credential management</p>
          <h1 className="page-heading mt-1">Issue a verifiable credential</h1>
          <p className="page-subheading">
            Securely fingerprint the certificate, anchor it on-chain, and save its metadata.
          </p>
        </div>
      </div>

      <section className="card-surface p-5 sm:p-6">
        <ol className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {steps.map((step, index) => {
            const complete = step.complete;
            const active = index === activeStep;
            return (
              <li key={step.label} className="flex items-center gap-3">
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ring-1 ${
                  complete
                    ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                    : active
                    ? "bg-teal-50 text-teal-700 ring-teal-200"
                    : "bg-slate-50 text-slate-400 ring-slate-200"
                }`}>
                  {complete ? <CheckCircle2 className="h-5 w-5" /> : `0${index + 1}`}
                </span>
                <span className={`text-sm font-semibold ${active || complete ? "text-navy-950" : "text-slate-400"}`}>
                  {step.label}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      <TransactionStatus {...txStatus} />

      <form onSubmit={handleIssue} className="card-surface p-6 sm:p-8 space-y-6">
        <div>
          <h2 className="text-lg font-bold text-white">Credential information</h2>
          <p className="mt-1 text-sm text-slate-500">Enter the credential details exactly as they should appear in the registry.</p>
        </div>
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
              disabled={Boolean(issuedCredential)}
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

        <div
          role="button"
          tabIndex={0}
          aria-label="Drop a credential document or browse for a file"
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              event.currentTarget.querySelector('input[type="file"]')?.click();
            }
          }}
          onDragOver={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleFileDrop}
          className={`border-2 border-dashed rounded-xl p-7 text-center space-y-3 transition-colors ${
            isDragging ? "border-teal-500 bg-teal-50" : "border-slate-300 bg-slate-50"
          }`}
        >
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white text-teal-700 shadow-sm ring-1 ring-slate-200">
            {hashing ? <Loader2 className="w-6 h-6 animate-spin" /> : <UploadCloud className="w-6 h-6" />}
          </span>
          <label className="block cursor-pointer">
            <span className="text-sm font-medium text-white">
              {file ? file.name : "Drop your credential document here"}
            </span>
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,application/pdf,image/png,image/jpeg,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={handleFileChange}
              className="hidden"
            />
            <p className="text-xs text-teal-700 mt-1 underline">Choose a file</p>
          </label>
          <p className="text-xs text-slate-500">
            {file
              ? `${(file.size / 1024 / 1024).toFixed(2)} MB · ${file.type || "document"}`
              : "PDF, JPG, PNG, DOC or DOCX · Maximum 10 MB"}
          </p>
          {file && previewUrl && file.type.startsWith("image/") && (
            <img src={previewUrl} alt="Selected document preview" className="mx-auto max-h-48 rounded-lg border border-slate-200 object-contain" />
          )}
          {file && previewUrl && file.type === "application/pdf" && (
            <iframe title="PDF first-page preview" src={`${previewUrl}#page=1`} className="mx-auto h-52 w-full max-w-sm rounded-lg border border-slate-200 bg-white" />
          )}
          {file && !previewUrl && (
            <div className="mx-auto flex items-center justify-center gap-2 text-sm text-slate-600">
              {file.type.startsWith("image/") ? <ImageIcon className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
              Document preview will be provided by the downloaded file.
            </div>
          )}
        </div>

        {account && (
          <p className="flex items-center gap-2 text-xs text-slate-500">
            <Wallet className="h-4 w-4 text-teal-700" />
            Issuing wallet connected: <span className="font-mono text-navy-950">{account.slice(0, 8)}…{account.slice(-6)}</span>
          </p>
        )}

        {documentHash && (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
            <div className="flex items-center gap-2 text-teal-400 font-semibold">
              <FileKey2 className="w-4 h-4" />
              SHA-256 Digest Computed (Web Crypto API)
            </div>
            <p className="font-mono text-slate-200 break-all">{documentHash}</p>
            {ipfsInfo && (
              <p className="text-slate-400">
                {ipfsInfo.mode === "pinata" ? "IPFS CID" : "Backend file URL"}:{" "}
                <a href={ipfsInfo.fileUrl} target="_blank" rel="noreferrer" className="break-all font-mono text-teal-700 underline">
                  {ipfsInfo.mode === "pinata" ? ipfsInfo.cid : ipfsInfo.fileUrl}
                </a>
              </p>
            )}
          </div>
        )}

        <button type="submit" disabled={issuing || hashing} className="btn-primary w-full">
          {issuing || saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
          {saving ? "Saving credential..." : issuing ? "Processing on-chain..." : "Issue credential on blockchain"}
        </button>
      </form>

      {issuedCredential && (
        <section className="card-surface space-y-5 p-6 sm:p-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Issuance complete</p>
            <h2 className="mt-1 text-xl font-bold text-navy-950">Credential ready to verify</h2>
            <p className="mt-1 font-mono text-sm text-slate-600">{issuedCredential.credentialId}</p>
            {issuedCredential.transactionHash && (
              <p className="mt-2 break-all text-xs text-slate-500">
                Transaction: <span className="font-mono">{issuedCredential.transactionHash}</span>
              </p>
            )}
          </div>
          <div className="flex flex-col items-center gap-3 rounded-xl border border-slate-200 bg-white p-5">
            <QRCodeCanvas value={verifyUrl} size={220} level="H" marginSize={4} title="Credential verification QR code" />
            <a href={verifyUrl} className="break-all text-center text-sm font-medium text-teal-700 hover:underline">{verifyUrl}</a>
          </div>
          <div className="flex flex-wrap gap-3">
            {stampedFileUrl ? (
              <a
                href={stampedFileUrl}
                download={`credential-${credentialId}-verified.${file.name.split(".").pop().toLowerCase()}`}
                className="btn-primary"
              >
                Download QR-stamped document
              </a>
            ) : (
              <a href={qrDataUrl} download={`credential-${credentialId}-qr.png`} className="btn-primary">
                Download verification QR
              </a>
            )}
          </div>
          <CredentialCard credential={issuedCredential} />
        </section>
      )}
      <div aria-hidden="true" className="pointer-events-none fixed -left-[10000px] top-0">
        <QRCodeCanvas ref={qrCanvasRef} value={verifyUrl} size={256} level="H" marginSize={4} />
      </div>
    </div>
  );
}
