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
 * Stores the original file through the backend, which chooses Pinata or local storage.
 */
export async function uploadCredentialFile(file) {
  if (!file || file.size === 0) {
    throw new Error("Choose a non-empty document.");
  }
  return uploadFile("/files/upload", file);
}

export function isUserRejection(err) {
  return (
    err?.code === 4001 ||
    err?.code === "ACTION_REJECTED" ||
    err?.info?.error?.code === 4001 ||
    (err?.message && err.message.toLowerCase().includes("user rejected"))
  );
}
