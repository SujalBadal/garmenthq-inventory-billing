export function parseProductQr(value) {
  const text = String(value || "").trim();
  const documentId = /^GARMENTHQ:([a-f0-9]{24})$/i.exec(text);
  if (documentId) return { lookupId: documentId[1].toLowerCase(), isDocumentId: true };
  const productId = /^(SAR-\d{6,})$/i.exec(text);
  if (productId) return { lookupId: productId[1].toUpperCase(), isDocumentId: false };
  return null;
}
