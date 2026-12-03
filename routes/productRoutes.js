const express = require('express');
const Product = require('../models/Product');
const Category = require('../models/Category');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();
const categories = ['Breakfast', 'Lunch', 'Snacks', 'Beverages'];

function productInput(body) {
  const { name, description = '', ingredients = [], price, category, stock = 0, available = true, prepTime = 15 } = body || {};
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 120) throw new Error('Name must be 2–120 characters.');
  if (!Number.isFinite(price) || price < 0 || price > 100000) throw new Error('Price must be between 0 and 100000.');
  if (!categories.includes(category)) throw new Error('Choose a supported menu category.');
  if (!Number.isInteger(stock) || stock < 0) throw new Error('Stock must be a non-negative whole number.');
  if (typeof available !== 'boolean') throw new Error('Availability must be true or false.');
  if (!Number.isInteger(prepTime) || prepTime < 1 || prepTime > 180) throw new Error('Preparation time must be 1–180 minutes.');
  if (!Array.isArray(ingredients) || ingredients.length > 30 || ingredients.some(v => typeof v !== 'string' || v.length > 80)) {
    throw new Error('Ingredients must be a list of up to 30 short text values.');
  }
  if (typeof description !== 'string' || description.length > 1000) throw new Error('Description cannot exceed 1000 characters.');
  return { name: name.trim(), description: description.trim(), ingredients: ingredients.map(v => v.trim()).filter(Boolean), price, category, stock, available, prepTime };
}

router.get('/admin/all', authenticate, requireAdmin, async (req, res, next) => {
  try { return res.json({ products: await Product.find().sort({ category: 1, name: 1 }) }); }
  catch (error) { return next(error); }
});

router.get('/', async (req, res, next) => {
  try {
    const filter = {};
    const pausedCategories = new Set((await Category.find({ active: false }).select('name')).map(item => item.name));
    const activeCategories = categories.filter(name => !pausedCategories.has(name));
    if (categories.includes(req.query.category)) {
      if (!activeCategories.includes(req.query.category)) return res.json({ products: [] });
      filter.category = req.query.category;
    } else {
      filter.category = { $in: activeCategories };
    }
    filter.available = true;
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const escaped = req.query.search.trim().slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [{ name: { $regex: escaped, $options: 'i' } }, { description: { $regex: escaped, $options: 'i' } }];
    }
    return res.json({ products: await Product.find(filter).sort({ category: 1, name: 1 }) });
  } catch (error) { return next(error); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Menu item not found.' });
    return res.json({ product });
  } catch (error) { return next(error); }
});

router.post('/', authenticate, requireAdmin, async (req, res, next) => {
  try { return res.status(201).json({ product: await Product.create(productInput(req.body)) }); }
  catch (error) {
    if (error.name === 'Error' && error.status === undefined) return res.status(400).json({ message: error.message });
    return next(error);
  }
});

router.put('/:id', authenticate, requireAdmin, async (req, res, next) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, productInput(req.body), { new: true, runValidators: true });
    if (!product) return res.status(404).json({ message: 'Menu item not found.' });
    return res.json({ product });
  } catch (error) {
    if (error.name === 'Error' && error.status === undefined) return res.status(400).json({ message: error.message });
    return next(error);
  }
});

router.delete('/:id', authenticate, requireAdmin, async (req, res, next) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ message: 'Menu item not found.' });
    return res.json({ message: 'Menu item deleted.' });
  } catch (error) { return next(error); }
});

module.exports = router;
