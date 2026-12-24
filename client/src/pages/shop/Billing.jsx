import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../services/api.js";
import { parseProductQr } from "../../utils/productQr.js";

const money = value => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(Number(value) || 0);

export default function Billing() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searchError, setSearchError] = useState("");
  const [cart, setCart] = useState([]);
  const [customer, setCustomer] = useState({ name: "", phone: "" });
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [scanning, setScanning] = useState(false);
  const [scanLoading, setScanLoading] = useState(false);
  const [scanError, setScanError] = useState("");
  const [scannedProduct, setScannedProduct] = useState(null);
  const [scanQuantity, setScanQuantity] = useState("1");
  const scannerRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (!query.trim()) { setResults([]); setSearchError(""); setLoading(false); return; }
      setLoading(true); setSearchError("");
      api.get("/products/search", { params: { q: query.trim(), limit: 8 } })
        .then(({ data }) => { if (active) setResults(data.products); })
        .catch(err => { if (active) { setResults([]); setSearchError(err.response?.data?.message || "Could not search products. Try again."); } })
        .finally(() => { if (active) setLoading(false); });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [query]);

  const total = useMemo(() => cart.reduce((sum, item) => sum + item.sellingPrice * item.quantity, 0), [cart]);
  const add = useCallback((product, quantity = 1) => {
    const amount = Number(quantity);
    if (!Number.isSafeInteger(amount) || amount < 1) { setError("Enter a whole quantity greater than zero."); return false; }
    if (amount > product.qty) { setError(`Only ${product.qty} unit${product.qty === 1 ? "" : "s"} of ${product.productId} available.`); return false; }
    const found = cart.find(item => item._id === product._id);
    if (found && found.quantity + amount > product.qty) { setError(`Only ${product.qty} unit${product.qty === 1 ? "" : "s"} of ${product.productId} available.`); return false; }
    setCart(current => found
      ? current.map(item => item._id === product._id ? { ...item, ...product, quantity: item.quantity + amount } : item)
      : [...current, { ...product, quantity: amount }]);
    setError("");
    return true;
  }, [cart]);

  const scanProductId = useCallback(async rawValue => {
    setScanning(false); setScanLoading(true); setScanError(""); setScannedProduct(null);
    try {
      const parsed = parseProductQr(rawValue);
      if (!parsed) { setScanError("This QR code does not contain a GarmentHQ product ID."); return; }
      let productId = parsed.lookupId;
      if (parsed.isDocumentId) {
        const { data } = await api.get(`/products/${encodeURIComponent(parsed.lookupId)}`);
        productId = data.product.productId;
      }
      const { data } = await api.post("/billing/scan", { productId });
      setScannedProduct(data.product); setScanQuantity("1");
    } catch (err) { setScanError(err.response?.data?.message || "Could not find this product in your shop."); }
    finally { setScanLoading(false); }
  }, []);

  useEffect(() => {
    if (!scanning) return undefined;
    let cancelled = false;
    let started = false;
    let handled = false;
    let scanner;
    const startCamera = async () => {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (cancelled) return;
        scanner = new Html5Qrcode("billing-qr-reader", { verbose: false });
        scannerRef.current = scanner;
        await scanner.start({ facingMode: "environment" }, { fps: 10, qrbox: { width: 250, height: 250 }, aspectRatio: 1 }, decodedText => {
          if (cancelled || handled) return;
          handled = true;
          setScanning(false);
          scanProductId(decodedText);
        }, () => {});
        started = true;
        if (cancelled) { await scanner.stop(); scanner.clear(); }
      } catch (cameraError) {
        if (!cancelled) { setScanError(cameraError.message || "Could not open the camera. Check camera permissions and try manual search."); setScanning(false); }
      }
    };
    setScanError("");
    startCamera();
    return () => {
      cancelled = true;
      if (started && scanner) scanner.stop().then(() => scanner.clear()).catch(() => {});
      else if (scanner) { try { scanner.clear(); } catch { /* The start promise will stop the camera if it resolves afterward. */ } }
      if (scannerRef.current === scanner) scannerRef.current = null;
    };
  }, [scanning, scanProductId]);

  const change = (id, delta) => setCart(current => current.map(item => item._id === id ? { ...item, quantity: Math.max(1, Math.min(item.qty, item.quantity + delta)) } : item));
  const addScannedProduct = () => {
    if (scannedProduct && add(scannedProduct, Number(scanQuantity))) setScannedProduct(null);
  };
  const checkout = async () => {
    if (!customer.name.trim()) { setError("Enter the customer name before checkout."); return; }
    if (!cart.length) { setError("Add at least one product to the cart."); return; }
    setSaving(true); setError(""); const idempotencyKey = crypto.randomUUID();
    try {
      const { data } = await api.post("/billing/checkout", { customer, paymentMethod, items: cart.map(item => ({ productId: item._id, quantity: item.quantity })), idempotencyKey }, { headers: { "Idempotency-Key": idempotencyKey } });
      navigate(`/shop/invoices/${data.invoice._id}`, { state: { justCreated: true } });
    } catch (err) { setError(err.response?.data?.message || "Checkout failed. Review stock and try again."); }
    finally { setSaving(false); }
  };

  return <section className="billing-page">
    <div className="billing-heading"><div><p className="muted-overline">POINT OF SALE</p><h2>New sale</h2><p>Scan or search products, add them to the shared cart, then create an invoice.</p></div><Link className="button button-light" to="/shop/invoices">Invoice history</Link></div>
    {error && <div role="alert" aria-live="assertive" className="alert alert-error">{error}</div>}
    <div className="billing-layout">
      <article className="shop-panel billing-products">
        <div className="shop-panel-title"><div><h3>Add products</h3><span>Search by product name or ID.</span></div></div>
        <div className="billing-scan-controls"><button type="button" className="button button-light" onClick={() => { setScannedProduct(null); setScanError(""); setScanning(value => !value); }}>{scanning ? "Stop camera" : "▦ Scan QR code"}</button><span>Use a product QR code or search below.</span></div>
        {scanning && <div className="billing-scanner"><div id="billing-qr-reader" aria-label="Camera QR scanner"/><p>Point the camera at a product QR code.</p></div>}
        {scanLoading && <div className="shop-panel-state" role="status" aria-live="polite">Looking up scanned product…</div>}
        {scanError && <div role="alert" className="alert alert-error billing-scan-error">{scanError}</div>}
        {scannedProduct && <div className="billing-scanned-product"><span className="billing-result-image">{scannedProduct.image ? <img src={scannedProduct.image} alt=""/> : scannedProduct.name?.[0]}</span><div className="billing-result-copy"><strong>{scannedProduct.name}</strong><small>{scannedProduct.productId} · {money(scannedProduct.sellingPrice)} · {scannedProduct.qty} in stock</small></div><label>Qty<input aria-label="Scanned product quantity" type="number" min="1" max={scannedProduct.qty} step="1" value={scanQuantity} onChange={event => setScanQuantity(event.target.value)}/></label><button type="button" className="button button-primary" onClick={addScannedProduct}>Add</button></div>}
        <label className="billing-search"><span aria-hidden="true">⌕</span><input aria-label="Search products by name or ID" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search products…" autoFocus/></label>
        <div className="billing-results">{loading ? <div className="shop-panel-state" role="status" aria-live="polite">Searching…</div> : searchError ? <div role="alert" className="shop-panel-state">{searchError}</div> : results.map(product => <button type="button" className="billing-result" key={product._id} disabled={product.qty < 1} onClick={() => add(product)}><span className="billing-result-image">{product.image ? <img src={product.image} alt=""/> : product.name?.[0]}</span><span className="billing-result-copy"><strong>{product.name}</strong><small>{product.productId} · {product.qty} in stock</small></span><b>{money(product.sellingPrice)}</b><span className="billing-add" aria-hidden="true">＋</span></button>)}{!query && <div className="shop-panel-state">Start typing to find products.</div>}{query && !loading && !searchError && !results.length && <div className="shop-panel-state">No matching products found.</div>}</div>
      </article>
      <article className="shop-panel billing-cart"><div className="shop-panel-title"><div><h3>Current sale</h3><span>{cart.length} line item{cart.length === 1 ? "" : "s"}</span></div></div><div className="billing-cart-items">{cart.map(item => <div className="billing-cart-item" key={item._id}><div className="billing-cart-copy"><strong>{item.name}</strong><small>{item.productId} · {money(item.sellingPrice)} each · {item.qty} available</small></div><div className="billing-quantity"><button type="button" onClick={() => change(item._id, -1)} aria-label="Decrease quantity">−</button><span>{item.quantity}</span><button type="button" onClick={() => change(item._id, 1)} disabled={item.quantity >= item.qty} aria-label="Increase quantity">＋</button></div><strong className="billing-line-total">{money(item.sellingPrice * item.quantity)}</strong><button type="button" className="billing-remove" onClick={() => setCart(current => current.filter(entry => entry._id !== item._id))} aria-label="Remove item">×</button></div>)}{!cart.length && <div className="shop-panel-state">Your cart is empty.</div>}</div>
        <div className="billing-customer"><h4>Customer and payment</h4><label>Customer name<input value={customer.name} onChange={event => setCustomer({ ...customer, name: event.target.value })} maxLength="120" placeholder="Customer name"/></label><label>Phone <span>(optional)</span><input value={customer.phone} onChange={event => setCustomer({ ...customer, phone: event.target.value })} maxLength="30" placeholder="Phone number"/></label><label>Payment method<select value={paymentMethod} onChange={event => setPaymentMethod(event.target.value)}><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option></select></label></div><div className="billing-total"><span>Grand total</span><strong>{money(total)}</strong></div><button className="button button-primary billing-checkout" disabled={saving || !cart.length} onClick={checkout}>{saving ? "Creating invoice…" : `Complete sale · ${money(total)}`}</button>
      </article>
    </div>
  </section>;
}
