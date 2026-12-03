const express = require('express');
const mongoose = require('mongoose');
const Favorite = require('../models/Favorite');
const Product = require('../models/Product');
const { authenticate, requireStudent } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate, requireStudent);

router.get('/', async (req, res, next) => {
  try {
    const favorites = await Favorite.find({ student: req.user._id }).populate('product');
    return res.json({ favorites: favorites.filter(f => f.product) });
  } catch (error) { return next(error); }
});

router.put('/:productId', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.productId)) return res.status(400).json({ message: 'Invalid menu item.' });
    if (!(await Product.exists({ _id: req.params.productId }))) return res.status(404).json({ message: 'Menu item not found.' });
    const favorite = await Favorite.findOneAndUpdate(
      { student: req.user._id, product: req.params.productId },
      { $setOnInsert: { student: req.user._id, product: req.params.productId } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    return res.json({ favorite });
  } catch (error) { return next(error); }
});

router.delete('/:productId', async (req, res, next) => {
  try {
    await Favorite.deleteOne({ student: req.user._id, product: req.params.productId });
    return res.json({ message: 'Favorite removed.' });
  } catch (error) { return next(error); }
});

module.exports = router;
