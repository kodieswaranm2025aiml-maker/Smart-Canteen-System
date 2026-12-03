# Common Table — College Canteen

A local full-stack campus food ordering app. The existing Express/Mongoose backend and MongoDB configuration are retained; the `client/` folder contains the React + Vite app. Online checkout is a local simulation only—there is no payment processor or real charge.

## Requirements

- Node.js 20+ and npm
- MongoDB locally, or a MongoDB Atlas database you are authorized to use

## First-time setup

1. Install API dependencies from the project root:

   ```sh
   npm install
   ```

2. Install frontend dependencies:

   ```sh
   npm --prefix client install
   ```

3. Configure the API environment. The existing `.env` is intentionally preserved. If creating a new one, copy `.env.example` to `.env` and set `MONGO_URI`, `JWT_SECRET`, and any optional admin values. Never commit `.env`.

4. Start both applications from the root:

   ```sh
   npm run dev:all
   ```

   The API is at `http://localhost:5000`, the web client at `http://localhost:5173`, and the health check at `http://localhost:5000/api/health`.

### Separate commands

- API only: `npm run dev` (production: `npm start`)
- Client only: `npm run client`
- Frontend production build: `npm run build`
- Focused backend tests: `npm test`

`npm run dev:all` starts the API and Vite together. If using a frontend preview or another hostname, set `CLIENT_ORIGIN` to the exact allowed browser origin. `VITE_API_URL` and `VITE_SOCKET_URL` are optional client overrides.

## Environment configuration

| Variable | Required | Purpose |
|---|---:|---|
| `MONGO_URI` | Yes | Existing MongoDB/Mongoose connection string |
| `PORT` | No | API port; defaults to `5000` |
| `JWT_SECRET` | Yes for production | Signing key for 7-day bearer sessions. Use a unique random secret of at least 32 bytes. In local development only, the server creates an ephemeral key if omitted; sessions then reset after restart. |
| `CLIENT_ORIGIN` | No | Comma-separated allowed browser origins; defaults to `http://localhost:5173` |
| `ADMIN_EMAIL` | No | Email for the first admin bootstrap |
| `ADMIN_PASSWORD` | No | Initial admin password (14–128 characters) |
| `ADMIN_NAME` | No | Display name for the initial admin |
| `VITE_API_URL` | No | Client API base URL; defaults to `http://localhost:5000/api` |
| `VITE_SOCKET_URL` | No | Socket.IO origin; defaults to `http://localhost:5000` |

### Initial administrator

Set both `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the server's environment, then start the API. On first startup the server creates an administrator only if that email is unused. It never resets an existing account's password or promotes an existing student account. There is no public admin registration endpoint. Store bootstrap credentials outside source control and remove them from the runtime environment after the account has been created.

## Using the application

- Register as a student with a valid email and a password of at least 10 characters.
- Browse or search Breakfast, Lunch, Snacks, and Beverages; save favorites, add items, and check out with simulated online or cash-on-delivery selection.
- Order history shows status progression and supports reordering. The student who placed the order receives Socket.IO status updates.
- Admins can add/edit/delete menu items, set stock and availability, pause/show menu categories, advance or reject orders, review student accounts, and see daily sales and popular items.
- New databases start with the four built-in menu categories and no sample menu items. Admins can create menu items from **Admin studio → Menu & stock**.

## API overview

All JSON endpoints are under `/api`; private endpoints require `Authorization: Bearer <token>`.

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/health` | Public | API / MongoDB readiness |
| POST | `/auth/register` | Public | Create student account |
| POST | `/auth/login` | Public | Sign in |
| GET | `/auth/me` | Signed in | Current account |
| GET | `/menu`, `/menu/:id` | Public | Browse/search products and item details |
| GET | `/menu/admin/all` | Admin | List all products, including unavailable items |
| POST, PUT, DELETE | `/menu`, `/menu/:id` | Admin | Create, edit, delete menu item |
| GET | `/products`, `/products/:id` | Public | Backward-compatible product read routes |
| POST, PUT, DELETE | `/products`, `/products/:id` | Admin | Backward-compatible product management |
| POST | `/orders` | Student | Validate stock/prices and place checkout |
| GET | `/orders`, `/orders/:id` | Owner | Order history/details |
| POST | `/orders/:id/reorder` | Owner | Return available items for cart reorder |
| GET | `/orders/admin/all` | Admin | Order board |
| PATCH | `/orders/:id/status` | Admin | Validated status transition |
| GET, PUT, DELETE | `/favorites`, `/favorites/:productId` | Student | Manage favorites |
| GET | `/reviews/:productId` | Public | Read item reviews |
| POST | `/reviews/:productId` | Student | Review an item from a delivered order |
| GET | `/admin/dashboard`, `/admin/reports` | Admin | Counts, daily sales, popular items |
| GET | `/admin/students`, `/admin/categories` | Admin | Student and category management |
| PUT | `/admin/categories/:name` | Admin | Enable or pause a built-in category |

Stock, item prices, role, ownership, and order status are checked on the server. Rejected orders return reserved quantities to inventory. Socket.IO authenticates the same bearer token and emits order updates to the owner and admin room.

## Verification

Run:

```sh
npm test
npm run build
```

The backend tests cover role authorization, checkout input bounds, and order status transitions. An end-to-end live database check requires a reachable MongoDB instance and locally configured environment variables.
