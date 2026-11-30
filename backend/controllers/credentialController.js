function normalizeHexHash(hash) {
  if (!hash || typeof hash !== "string") return "";
  const cleaned = hash.trim().toLowerCase();
  return cleaned.startsWith("0x") ? cleaned : `0x${cleaned}`;
}

function isExpiredDate(expiryDate) {
  return Boolean(expiryDate && new Date() > new Date(expiryDate));
}

module.exports = { normalizeHexHash, isExpiredDate };
