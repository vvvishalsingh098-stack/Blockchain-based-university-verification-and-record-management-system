import { uploadFile } from "./api";

export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}

/**
 * Uploads a PDF to Pinata through the backend so API credentials stay server-side.
 */
export async function uploadToIpfs(file, documentHash) {
  if (!file || file.type !== "application/pdf") {
    throw new Error("Please upload a PDF document.");
  }
  const result = await uploadFile("/ipfs/upload", file);
  return { cid: result.cid, mode: "pinata", documentHash };
}

export function isUserRejection(err) {
  return (
    err?.code === 4001 ||
    err?.code === "ACTION_REJECTED" ||
    err?.info?.error?.code === 4001 ||
    (err?.message && err.message.toLowerCase().includes("user rejected"))
  );
}
