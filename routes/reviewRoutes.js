const express = require('express');
const mongoose = require('mongoose');
const Review = require('../models/Review');
const Order = require('../models/Order');
const { authenticate, requireStudent } = require('../middleware/auth');

const router = express.Router();
router.get('/:productId', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.productId)) return res.status(400).json({ message: 'Invalid menu item.' });
    const reviews = await Review.find({ product: req.params.productId }).populate('student', 'name').sort({ createdAt: -1 }).limit(100);
    return res.json({ reviews });
  } catch (error) { return next(error); }
});

router.post('/:productId', authenticate, requireStudent, async (req, res, next) => {
  try {
    const { rating, comment = '' } = req.body || {};
    if (!mongoose.isValidObjectId(req.params.productId) || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ message: 'Choose a rating from 1 to 5.' });
    }
    if (typeof comment !== 'string' || comment.length > 1000) return res.status(400).json({ message: 'Review must be under 1000 characters.' });
    const hasPurchased = await Order.exists({
      student: req.user._id,
      status: 'Delivered',
      'items.product': req.params.productId
    });
    if (!hasPurchased) return res.status(403).json({ message: 'Reviews are available after a delivered order.' });
    const review = await Review.findOneAndUpdate(
      { student: req.user._id, product: req.params.productId },
      { rating, comment: comment.trim() },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
    return res.status(201).json({ review });
  } catch (error) { return next(error); }
});

module.exports = router;
