require('dotenv').config();
const crypto = require('crypto');
const http = require('http');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const User = require('./models/User');

if (!process.env.JWT_SECRET) {
  if (process.env.NODE_ENV === 'production') throw new Error('JWT_SECRET must be configured in production.');
  process.env.JWT_SECRET = crypto.randomBytes(48).toString('hex');
  console.warn('JWT_SECRET is unset; using a temporary local-only secret (sessions reset on restart).');
}
if (process.env.NODE_ENV === 'production' && Buffer.byteLength(process.env.JWT_SECRET) < 32) {
  throw new Error('JWT_SECRET must contain at least 32 bytes in production.');
}

const app = express();
const server = http.createServer(app);
const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',').map(value => value.trim()).filter(Boolean);
const io = new Server(server, {
  cors: { origin: allowedOrigins, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] }
});
app.set('io', io);
app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: '100kb' }));
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'same-origin');
  next();
});

app.get('/api/health', (req, res) => res.json({ status: 'ok', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }));
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/products', require('./routes/productRoutes'));
app.use('/api/menu', require('./routes/productRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/favorites', require('./routes/favoriteRoutes'));
app.use('/api/reviews', require('./routes/reviewRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));

app.use((req, res) => res.status(404).json({ message: 'Route not found.' }));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.name === 'ValidationError' || error.name === 'CastError') {
    return res.status(400).json({ message: 'The submitted data is invalid.' });
  }
  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 600 ? error.status : 500;
  if (status >= 500) console.error('Request failed:', error.message);
  return res.status(status).json({ message: status === 500 ? 'An unexpected server error occurred.' : error.message });
});

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth && socket.handshake.auth.token;
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub).select('_id role');
    if (!user) return next(new Error('Unauthorized'));
    socket.data.user = user;
    return next();
  } catch (error) {
    return next(new Error('Unauthorized'));
  }
});
io.on('connection', socket => {
  socket.join(`user:${socket.data.user._id}`);
  if (socket.data.user.role === 'admin') socket.join('admins');
});

async function bootstrapAdmin() {
  const email = process.env.ADMIN_EMAIL && process.env.ADMIN_EMAIL.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.info('Admin bootstrap skipped: configure ADMIN_EMAIL and ADMIN_PASSWORD to create the initial admin.');
    return;
  }
  if (password.length < 14 || password.length > 128) {
    throw new Error('ADMIN_PASSWORD must be between 14 and 128 characters.');
  }
  const existing = await User.findOne({ email }).select('+passwordHash role');
  if (existing) {
    if (existing.role !== 'admin') console.warn('Admin bootstrap skipped because the configured email is already a student account.');
    else console.info('Configured admin account already exists; credentials were not changed.');
    return;
  }
  await User.create({
    name: (process.env.ADMIN_NAME || 'Canteen Administrator').trim().slice(0, 100),
    email,
    passwordHash: await bcrypt.hash(password, 12),
    role: 'admin'
  });
  console.info('Initial admin account created from environment configuration.');
}

async function start() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI must be configured. Copy .env.example to .env and set it locally.');
  await mongoose.connect(process.env.MONGO_URI);
  await bootstrapAdmin();
  const port = Number(process.env.PORT) || 5000;
  server.listen(port, () => console.info(`Canteen API listening on http://localhost:${port}`));
}

if (require.main === module) {
  start().catch(error => {
    console.error('Server startup failed. Check required environment configuration and database availability.');
    process.exitCode = 1;
  });
}

module.exports = { app, server, io, start, bootstrapAdmin };
