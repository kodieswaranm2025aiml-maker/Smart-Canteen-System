# College Canteen Food Ordering System

## Goal

Extend the existing Node.js/Express and Mongoose application into a working local full-stack canteen ordering system. Keep MongoDB as the datastore and preserve the existing backend project rather than replacing it.

## Services and stack

- **API:** Existing JavaScript, Express, Mongoose, and MongoDB connection.
- **Web app:** React + Vite, JavaScript, responsive student and admin views.
- **Live updates:** Socket.IO for order-status updates.
- **Payments:** Local simulated online checkout; also support cash on delivery. No real payment processor or charges.

## Student features

- Student registration and login with authenticated sessions.
- Browse and search food by Breakfast, Lunch, Snacks, and Beverages; show item descriptions, ingredients, price, availability, and estimated preparation time.
- Add, update, and remove cart items; validate stock and prices on the server when placing an order.
- Place orders using simulated online checkout or cash on delivery.
- View order history, reorder a previous order, and track status through Placed, Preparing, Ready for Pickup, and Delivered.
- Receive in-app order status updates in real time.
- Favorite menu items, and submit ratings and reviews.

## Admin features

- Admin-only authentication and dashboard.
- Create, edit, and delete menu items; manage categories and stock availability.
- View, accept, or reject orders and update their status.
- View student accounts and daily sales/popular-item summaries.
- Bootstrap the initial admin using server-side environment configuration; do not allow public admin registration.

## Data and API approach

- Extend Mongoose models for users, products, categories, orders, favorites, and reviews as needed.
- Add validated, authenticated API routes for auth, menu, cart/checkout, orders, reviews/favorites, and admin operations.
- Enforce student ownership and admin authorization on the server; never trust client-supplied prices, roles, stock, or order status.
- Keep the existing MongoDB environment configuration and document required variables without exposing credentials.

## Local development and verification

- Provide separate root/API and `client` development commands, plus a clear root command to run both together.
- Document MongoDB setup, environment variables, admin bootstrap, and demo use.
- Verify API behavior and frontend production build; include focused tests for authentication/authorization, checkout validation, and order status transitions.
- Do not add Azure resources or a real payment integration.

## Not included

- Real card processing, email/SMS delivery, deployment infrastructure, and production-grade payment compliance.
