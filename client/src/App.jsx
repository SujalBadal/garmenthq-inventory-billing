import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext.jsx";
import AdminRoute from "./components/AdminRoute.jsx";
import { ShopOwnerRoute } from "./components/ShopOwnerRoute.jsx";
import AdminLayout from "./layouts/AdminLayout.jsx";
import ShopLayout from "./layouts/ShopLayout.jsx";
import AdminDashboard from "./pages/admin/AdminDashboard.jsx";
import Shopkeepers from "./pages/admin/Shopkeepers.jsx";
import ShopDetails from "./pages/admin/ShopDetails.jsx";
import ShopDashboard from "./pages/shop/ShopDashboard.jsx";
import ShopProfile from "./pages/shop/ShopProfile.jsx";
import Categories from "./pages/shop/Categories.jsx";
import Subcategories from "./pages/shop/Subcategories.jsx";
import Products from "./pages/shop/Products.jsx";
import ProductForm from "./pages/shop/ProductForm.jsx";
import ProductDetails from "./pages/shop/ProductDetails.jsx";
import Billing from "./pages/shop/Billing.jsx";
import Invoices from "./pages/shop/Invoices.jsx";
import InvoiceDetails from "./pages/shop/InvoiceDetails.jsx";
import Reports from "./pages/shop/Reports.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import ShopRegistrationPage from "./pages/ShopRegistrationPage.jsx";
import ShopStatusPage from "./pages/ShopStatusPage.jsx";
import AccessPage from "./pages/AccessPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import VerifyEmail from "./pages/VerifyEmail.jsx";
import ForgotPassword from "./pages/ForgotPassword.jsx";

function HomeRedirect() {
  const { user, shop, loading, sessionExpired } = useAuth();
  if (loading) return <div className="screen-state">Checking your session…</div>;
  if (!user) return <Navigate to="/login" replace state={{ sessionExpired }} />;
  if (user.role === "superAdmin") return <Navigate to="/admin" replace/>;
  return <Navigate to={shop?.status === "approved" ? "/shop" : "/shop/status"} replace/>;
}

function ShopApprovalGate() {
  const { shop, loading } = useAuth();
  if (loading) return <div className="screen-state">Checking your shop status…</div>;
  if (shop?.status !== "approved") return <Navigate to="/shop/status" replace/>;
  return <Outlet/>;
}

export default function App() {
  return <AuthProvider><Routes>
    <Route path="/" element={<HomeRedirect/>}/>
    <Route path="/login" element={<LoginPage/>}/>
    <Route path="/register" element={<ShopRegistrationPage/>}/>
    <Route path="/verify-email" element={<VerifyEmail/>}/>
    <Route path="/forgot-password" element={<ForgotPassword/>}/>
    <Route path="/unauthorized" element={<AccessPage/>}/>
    <Route path="/forbidden" element={<AccessPage forbidden/>}/>
    <Route element={<AdminRoute/>}><Route path="/admin" element={<AdminLayout/>}>
      <Route index element={<AdminDashboard/>}/><Route path="shops" element={<Shopkeepers/>}/><Route path="shops/:id" element={<ShopDetails/>}/>
    </Route></Route>
    <Route element={<ShopOwnerRoute/>}>
      <Route path="/shop/status" element={<ShopStatusPage/>}/>
      <Route path="/shop" element={<ShopLayout/>}>
        <Route element={<ShopApprovalGate/>}>
          <Route index element={<ShopDashboard/>}/>
          <Route path="categories" element={<Categories/>}/>
          <Route path="subcategories" element={<Subcategories/>}/>
          <Route path="products" element={<Products/>}/>
          <Route path="products/new" element={<ProductForm/>}/>
          <Route path="products/:id/edit" element={<ProductForm/>}/>
          <Route path="products/:id" element={<ProductDetails/>}/>
          <Route path="billing" element={<Billing/>}/>
          <Route path="invoices" element={<Invoices/>}/>
          <Route path="invoices/:id" element={<InvoiceDetails/>}/>
          <Route path="reports" element={<Reports/>}/>
        </Route>
        <Route path="profile" element={<ShopProfile/>}/>
      </Route>
    </Route>
    <Route path="*" element={<NotFoundPage/>}/>
  </Routes></AuthProvider>;
}







