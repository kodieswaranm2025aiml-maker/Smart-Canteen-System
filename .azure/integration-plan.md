# Integration hand-off — Common Table

## Service checklist

- **API**: repository root (`.`); `npm run dev`; port `5000`; build: `node --check server.js`; health: `GET /api/health`.
- **Web**: `client/`; `npm --prefix client run dev`; build: `npm --prefix client run build`; Vite at `http://localhost:5173`.
- **Run together**: root `npm run dev:all`.
- **Frontend API seam**: `client/src/api.js` is already wired to `http://localhost:5000/api` (`VITE_API_URL` override). Socket.IO client is in `client/src/App.jsx` and uses `VITE_SOCKET_URL`.
- **Mocks to remove**: none; no mock client, sample datasets, duplicated shared types, preview-state switcher, or mock-data UI is present.
- **Database**: MongoDB via existing `MONGO_URI` and Mongoose; schemas in `models/`. No SQL migration tool or migration directory applies. **Do not add seed data.**
- **Shared types**: plain JavaScript client/API; no shared types package.
- **Services**: Canteen API (Essential); Canteen Web App (Essential); MongoDB (Essential); Socket.IO status events (Essential).
- **Payment**: local simulated checkout and COD only; do not connect a payment processor.

## Endpoint inventory

- `GET /api/health` — public health/readiness
- `POST /api/auth/register`, `POST /api/auth/login` — public student registration/login
- `GET /api/auth/me` — authenticated current user
- `GET /api/menu`, `GET /api/menu/:id` — public menu reads
- `GET /api/menu/admin/all` — admin all-menu read
- `POST /api/menu`, `PUT /api/menu/:id`, `DELETE /api/menu/:id` — admin menu CRUD
- `GET /api/products`, `GET /api/products/:id` — backward-compatible public product reads
- `POST /api/products`, `PUT /api/products/:id`, `DELETE /api/products/:id` — backward-compatible admin product CRUD
- `POST /api/orders` — authenticated student checkout
- `GET /api/orders`, `GET /api/orders/:id`, `POST /api/orders/:id/reorder` — owner order history/details/reorder
- `GET /api/orders/admin/all` — admin order list
- `PATCH /api/orders/:id/status` — admin status transition
- `GET /api/favorites`, `PUT /api/favorites/:productId`, `DELETE /api/favorites/:productId` — authenticated favorites
- `GET /api/reviews/:productId` — public reviews
- `POST /api/reviews/:productId` — authenticated review after delivered order
- `GET /api/admin/dashboard`, `GET /api/admin/reports` — admin dashboard/reports
- `GET /api/admin/students`, `GET /api/admin/categories`, `PUT /api/admin/categories/:name` — admin student/category management
