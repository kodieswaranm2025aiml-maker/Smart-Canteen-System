const express = require('express');
const mongoose = require('mongoose');
const Product = require('../models/Product');
const Order = require('../models/Order');
const { authenticate, requireAdmin, requireStudent } = require('../middleware/auth');
const { canTransition, validateQuantity, validateCheckoutRequest } = require('../lib/orderRules');

const router = express.Router();
router.use(authenticate);

router.post('/', requireStudent, async (req, res, next) => {
  const reserved = [];
  try {
    const { items, paymentMethod, note } = req.body || {};
    const invalidRequest = validateCheckoutRequest(items, paymentMethod);
    if (invalidRequest) return res.status(400).json({ message: invalidRequest });
    const quantities = new Map();
    for (const item of items) {
      if (!item || !mongoose.isValidObjectId(item.productId) || !validateQuantity(item.quantity)) {
        return res.status(400).json({ message: 'Cart contains an invalid item or quantity.' });
      }
      quantities.set(item.productId, (quantities.get(item.productId) || 0) + item.quantity);
    }
    for (const quantity of quantities.values()) {
      if (!validateQuantity(quantity)) return res.status(400).json({ message: 'Maximum quantity per item is 50.' });
    }
    const orderItems = [];
    let total = 0;
    for (const [productId, quantity] of quantities.entries()) {
      const product = await Product.findOneAndUpdate(
        { _id: productId, available: true, stock: { $gte: quantity } },
        { $inc: { stock: -quantity } },
        { new: true }
      );
      if (!product) {
        const exists = await Product.exists({ _id: productId });
        const error = new Error(exists ? 'An item is unavailable or has insufficient stock.' : 'An item no longer exists.');
        error.status = 409;
        throw error;
      }
      reserved.push({ productId, quantity });
      orderItems.push({ product: product._id, name: product.name, quantity, unitPrice: product.price });
      total += product.price * quantity;
    }
    const order = await Order.create({
      student: req.user._id,
      items: orderItems,
      total: Math.round(total * 100) / 100,
      paymentMethod,
      paymentStatus: paymentMethod === 'simulated-online' ? 'simulated-paid' : 'pay-on-delivery',
      note: typeof note === 'string' ? note.trim().slice(0, 500) : ''
    });
    return res.status(201).json({ order });
  } catch (error) {
    await Promise.all(reserved.map(({ productId, quantity }) =>
      Product.updateOne({ _id: productId }, { $inc: { stock: quantity } })
    )).catch(() => {});
    return next(error);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const orders = await Order.find({ student: req.user._id }).sort({ createdAt: -1 }).limit(100);
    return res.json({ orders });
  } catch (error) { return next(error); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const order = await Order.findOne({ _id: req.params.id, student: req.user._id });
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    return res.json({ order });
  } catch (error) { return next(error); }
});

router.post('/:id/reorder', requireStudent, async (req, res, next) => {
  try {
    const original = await Order.findOne({ _id: req.params.id, student: req.user._id });
    if (!original) return res.status(404).json({ message: 'Order not found.' });
    const items = [];
    for (const item of original.items) {
      const product = await Product.findOne({ _id: item.product, available: true, stock: { $gt: 0 } });
      if (product) items.push({ productId: product._id, quantity: Math.min(item.quantity, product.stock) });
    }
    if (!items.length) return res.status(409).json({ message: 'None of the original items are currently available.' });
    return res.json({ items });
  } catch (error) { return next(error); }
});

router.patch('/:id/status', requireAdmin, async (req, res, next) => {
  try {
    const { status } = req.body || {};
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    if (!canTransition(order.status, status)) {
      return res.status(400).json({ message: `Cannot change an order from ${order.status} to ${status}.` });
    }
    order.status = status;
    await order.save();
    if (status === 'Rejected') {
      await Promise.all(order.items.map(item =>
        Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } })
      ));
    }
    const io = req.app.get('io');
    io.to(`user:${order.student}`).emit('order:updated', { orderId: order._id, status: order.status });
    io.to('admins').emit('order:updated', { orderId: order._id, status: order.status });
    return res.json({ order });
  } catch (error) { return next(error); }
});

router.get('/admin/all', requireAdmin, async (req, res, next) => {
  try {
    const orders = await Order.find().populate('student', 'name email').sort({ createdAt: -1 }).limit(200);
    return res.json({ orders });
  } catch (error) { return next(error); }
});

module.exports = router;
