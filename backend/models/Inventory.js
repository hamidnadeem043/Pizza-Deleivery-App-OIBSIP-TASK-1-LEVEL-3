const mongoose = require('mongoose');

const InventorySchema = new mongoose.Schema({
  type: {
    type: String,
    required: [true, 'Please specify stock type'],
    enum: ['base', 'sauce', 'cheese', 'veggies', 'meat'],
  },
  name: {
    type: String,
    required: [true, 'Please provide the ingredient name'],
    unique: true,
    trim: true,
  },
  stock: {
    type: Number,
    required: [true, 'Please specify current stock quantity'],
    min: [0, 'Stock cannot be negative'],
    default: 100,
  },
  threshold: {
    type: Number,
    required: [true, 'Please specify low-stock threshold alert value'],
    default: 20,
  },
  price: {
    type: Number,
    required: [true, 'Please specify ingredient price'],
    default: 0,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Inventory', InventorySchema);
