const express = require('express');
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const Category = require('../models/Category');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate, requireAdmin);

router.get('/students', async (req, res, next) => {
  try {
    const students = await User.find({ role: 'student' }).select('name email createdAt').sort({ createdAt: -1 }).limit(500);
    return res.json({ students });
  } catch (error) { return next(error); }
});

router.get('/categories', async (req, res, next) => {
  try {
    const names = ['Breakfast', 'Lunch', 'Snacks', 'Beverages'];
    const stored = await Category.find().select('name active');
    const byName = new Map(stored.map(category => [category.name, category.active]));
    return res.json({ categories: names.map(name => ({ name, active: byName.has(name) ? byName.get(name) : true })) });
  }
  catch (error) { return next(error); }
});

router.put('/categories/:name', async (req, res, next) => {
  try {
    const allowed = ['Breakfast', 'Lunch', 'Snacks', 'Beverages'];
    if (!allowed.includes(req.params.name) || typeof req.body.active !== 'boolean') {
      return res.status(400).json({ message: 'Invalid category or active value.' });
    }
    const category = await Category.findOneAndUpdate(
      { name: req.params.name },
      { name: req.params.name, active: req.body.active },
      { upsert: true, new: true, runValidators: true }
    );
    return res.json({ category });
  } catch (error) { return next(error); }
});

router.get('/reports', async (req, res, next) => {
  try {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const [today, popular] = await Promise.all([
      Order.aggregate([
        { $match: { createdAt: { $gte: start }, status: { $ne: 'Rejected' } } },
        { $group: { _id: null, orders: { $sum: 1 }, sales: { $sum: '$total' } } }
      ]),
      Order.aggregate([
        { $match: { status: { $ne: 'Rejected' } } },
        { $unwind: '$items' },
        { $group: { _id: '$items.product', name: { $first: '$items.name' }, quantity: { $sum: '$items.quantity' } } },
        { $sort: { quantity: -1 } },
        { $limit: 5 }
      ])
    ]);
    return res.json({
      today: { orderCount: today[0] ? today[0].orders : 0, sales: today[0] ? today[0].sales : 0 },
      popularItems: popular
    });
  } catch (error) { return next(error); }
});

router.get('/dashboard', async (req, res, next) => {
  try {
    const [products, students, pendingOrders] = await Promise.all([
      Product.countDocuments(), User.countDocuments({ role: 'student' }),
      Order.countDocuments({ status: { $in: ['Placed', 'Preparing'] } })
    ]);
    return res.json({ products, students, pendingOrders });
  } catch (error) { return next(error); }
});

module.exports = router;
