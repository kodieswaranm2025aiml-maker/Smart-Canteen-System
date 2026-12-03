const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  name: { type: String, required: true },
  quantity: { type: Number, required: true, min: 1 },
  unitPrice: { type: Number, required: true, min: 0 }
}, { _id: false });

const orderSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  items: { type: [orderItemSchema], required: true },
  total: { type: Number, required: true, min: 0 },
  paymentMethod: { type: String, enum: ['simulated-online', 'cod'], required: true },
  paymentStatus: { type: String, enum: ['simulated-paid', 'pay-on-delivery'], required: true },
  status: {
    type: String,
    enum: ['Placed', 'Preparing', 'Ready for Pickup', 'Delivered', 'Rejected'],
    default: 'Placed',
    index: true
  },
  note: { type: String, default: '', maxlength: 500 },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.models.Order || mongoose.model('Order', orderSchema);
