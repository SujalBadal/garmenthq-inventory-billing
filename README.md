# GarmentHQ

GarmentHQ is a multi-tenant garment shop management application built with React, Vite, Express, and MongoDB. It includes separate Super Admin and shopkeeper workspaces for shop approval, shop profiles, product and inventory management, billing, invoices, and reports.

## Technology

- **Frontend:** React 18, Vite, React Router, Axios
- **Backend:** Node.js, Express, Mongoose
- **Authentication:** JWT in an HTTP-only cookie, bcryptjs password hashing
- **Product support:** per-shop sequential product IDs and QR codes
- **Billing:** server-calculated invoices and stock updates
- **Optional media:** Cloudinary for shop and product images

## Requirements

- Node.js 20 or later
- npm
- A MongoDB Atlas cluster or local MongoDB instance
- Cloudinary credentials if image uploads are needed

## Setup

Open a terminal in the project root and install dependencies:

```powershell
cd server
npm install
cd ..\client
npm install
cd ..
```

Create the server environment file:

```powershell
Copy-Item server\.env.example server\.env
```

Edit `server/.env` and set a working MongoDB URI, a random `JWT_SECRET`, and a separate random `OTP_SECRET` (both at least 32 characters). Configure the admin seed credentials. To enable email OTP, set `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, and `EMAIL_PASS`. Add Cloudinary credentials to enable image uploads. Keep `.env` private; it is ignored by Git.

Create the frontend environment file:

```powershell
Copy-Item client\.env.example client\.env
```

For local development, `VITE_API_URL=http://localhost:5000/api` is the expected API URL.

## Run locally

Start the backend in the first terminal:

```powershell
cd server
npm run dev
```

Start Vite in a second terminal:

```powershell
cd client
npm run dev
```

Open the URL printed by Vite, normally [http://localhost:5173](http://localhost:5173). The backend listens on port `5000` by default. Check the API with [http://localhost:5000/api/health](http://localhost:5000/api/health).

## Create the Super Admin account

Set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `server/.env`, then run:

```powershell
cd server
npm run seed:admin
```

The seed script hashes the password and avoids creating a duplicate Super Admin account. Public registration creates shopkeeper accounts only.

## Main application routes

- `/login` — sign in
- `/register` — register a shop and shopkeeper
- `/admin` — Super Admin dashboard
- `/admin/shops` — shop management
- `/shop` — approved shopkeeper dashboard
- `/shop/profile` — shop profile
- `/shop/categories` and `/shop/subcategories` — shop catalog organization
- `/shop/products` — inventory and product QR codes
- `/shop/billing` — product search, QR scanning, and checkout
- `/shop/invoices` — invoice history
- `/shop/reports` — shop reports

Shop data is scoped using the authenticated account’s existing `shopId`; clients do not choose the tenant ID.

## API overview

The API base path is `/api`.

- `GET /health` — service and database health
- `/auth` — register, login, logout, current session, and password endpoints
- `/admin` — Super Admin dashboard and shop management
- `/shop` — authenticated shopkeeper dashboard, profile, categories, products, invoices, and reports
- `/products/search` and `/products/:productId` — shop-scoped product lookup
- `/billing/scan` and `/billing/checkout` — QR lookup and checkout
- `/auth/send-signup-otp`, `/auth/verify-signup-otp`, and `/auth/resend-signup-otp` — shopkeeper signup email verification
- `/auth/forgot-password` and `/auth/reset-password` — email OTP password reset

Most endpoints require the HTTP-only authentication cookie. Shopkeeper business endpoints require an approved shop; admin endpoints require the Super Admin role.

## Build and verification

There are no standalone backend test scripts in this project. After code changes, use the app's normal startup commands above and verify the affected workflows against your configured MongoDB and Cloudinary environment.

Create a production frontend build:

```powershell
cd client
npm run build
```

## Environment variables

See [`server/.env.example`](server/.env.example) and [`client/.env.example`](client/.env.example) for the full variable names and safe placeholders. Never commit real database credentials, JWT secrets, admin passwords, or Cloudinary keys.

For Gmail, enable 2-Step Verification on the sending Google account, create an App Password, and use that generated password as `EMAIL_PASS`. Do not use the account's regular Google password.


## 🌐 Live Deployment

| Service | URL |
|---|---|
| **Frontend (Live Website)** | [https://garmenthq-inventory-billing-1.onrender.com](https://garmenthq-inventory-billing-1.onrender.com) |
| **Backend API** | [https://garmenthq-inventory-billing.onrender.com](https://garmenthq-inventory-billing.onrender.com) |
| **Backend API Base URL** | `https://garmenthq-inventory-billing.onrender.com/api` |
| **Backend Health Check** | [https://garmenthq-inventory-billing.onrender.com/api/health](https://garmenthq-inventory-billing.onrender.com/api/health) |

**Hosting:** Render  
**Database:** MongoDB Atlas

