const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, default: '', trim: true, maxlength: 1000 },
  ingredients: { type: [String], default: [] },
  price: { type: Number, required: true, min: 0, max: 100000 },
  category: { type: String, required: true, enum: ['Breakfast', 'Lunch', 'Snacks', 'Beverages'] },
  stock: { type: Number, default: 0, min: 0, validate: Number.isInteger },
  available: { type: Boolean, default: true },
  prepTime: { type: Number, default: 15, min: 1, max: 180 }
}, { timestamps: true });

productSchema.virtual('availability').get(function () {
  return this.available && this.stock > 0 ? 'Available' : 'Out of Stock';
});
productSchema.set('toJSON', { virtuals: true });
productSchema.set('toObject', { virtuals: true });

module.exports = mongoose.models.Product || mongoose.model('Product', productSchema);
