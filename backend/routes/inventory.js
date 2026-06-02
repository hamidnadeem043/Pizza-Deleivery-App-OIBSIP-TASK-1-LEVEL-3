const express = require('express');
const router = express.Router();
const Inventory = require('../models/Inventory');
const { protect, admin } = require('../middleware/auth');

// @route   GET /api/inventory
// @desc    Get all inventory items (public or protected, let's keep it protected so only logged-in users can query)
router.get('/', protect, async (req, res) => {
  try {
    const items = await Inventory.find();
    res.status(200).json(items);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   PUT /api/inventory/update
// @desc    Update stock levels (admin only)
router.put('/update', protect, admin, async (req, res) => {
  try {
    const { id, stock, threshold, price } = req.body;

    const item = await Inventory.findById(id);
    if (!item) {
      return res.status(404).json({ message: 'Inventory item not found' });
    }

    if (stock !== undefined) item.stock = stock;
    if (threshold !== undefined) item.threshold = threshold;
    if (price !== undefined) item.price = price;

    await item.save();
    
    // Notify through socket.io (will be wired up in server.js)
    if (req.app.get('socketio')) {
      req.app.get('socketio').emit('inventory-updated', item);
    }

    res.status(200).json({
      success: true,
      message: `${item.name} inventory successfully updated`,
      item,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
