const express = require('express');
const router = express.Router();
const Order = require('../models/Order');
const Inventory = require('../models/Inventory');
const { protect, admin } = require('../middleware/auth');
const { sendEmail } = require('../utils/email');

// @route   POST /api/orders/create
// @desc    Initiate custom pizza order and return dynamic price and mock Razorpay details
router.post('/create', protect, async (req, res) => {
  try {
    const { items } = req.body; // Array of { base, sauce, cheese, veggies, meat }

    if (!items || items.length === 0) {
      return res.status(400).json({ message: 'Order must contain at least one pizza' });
    }

    let calculatedPrice = 0;
    
    // Validate stock and calculate price for each pizza
    for (const item of items) {
      const { base, sauce, cheese, veggies, meat } = item;

      // 1. Check & Fetch Base
      const baseItem = await Inventory.findOne({ name: base, type: 'base' });
      if (!baseItem || baseItem.stock < 1) {
        return res.status(400).json({ message: `Base "${base}" is out of stock or invalid` });
      }
      calculatedPrice += baseItem.price;

      // 2. Check & Fetch Sauce
      const sauceItem = await Inventory.findOne({ name: sauce, type: 'sauce' });
      if (!sauceItem || sauceItem.stock < 1) {
        return res.status(400).json({ message: `Sauce "${sauce}" is out of stock or invalid` });
      }
      calculatedPrice += sauceItem.price;

      // 3. Check & Fetch Cheese
      const cheeseItem = await Inventory.findOne({ name: cheese, type: 'cheese' });
      if (!cheeseItem || cheeseItem.stock < 1) {
        return res.status(400).json({ message: `Cheese type "${cheese}" is out of stock or invalid` });
      }
      calculatedPrice += cheeseItem.price;

      // 4. Check & Fetch Veggies
      if (veggies && veggies.length > 0) {
        for (const veg of veggies) {
          const vegItem = await Inventory.findOne({ name: veg, type: 'veggies' });
          if (!vegItem || vegItem.stock < 1) {
            return res.status(400).json({ message: `Veggie topping "${veg}" is out of stock` });
          }
          calculatedPrice += vegItem.price;
        }
      }

      // 5. Check & Fetch Meats
      if (meat && meat.length > 0) {
        for (const mt of meat) {
          const mtItem = await Inventory.findOne({ name: mt, type: 'meat' });
          if (!mtItem || mtItem.stock < 1) {
            return res.status(400).json({ message: `Meat topping "${mt}" is out of stock` });
          }
          calculatedPrice += mtItem.price;
        }
      }
    }

    // Dynamic mock Razorpay Order ID generation
    const mockRazorpayOrderId = 'order_' + Math.random().toString(36).substring(2, 15);

    res.status(200).json({
      success: true,
      totalPrice: calculatedPrice,
      orderId: mockRazorpayOrderId,
      currency: 'INR',
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/orders/verify-payment
// @desc    Complete simulated payment, deduct inventory stock, trigger stock notifications, and place order
router.post('/verify-payment', protect, async (req, res) => {
  try {
    const { items, totalPrice, orderId, paymentId } = req.body;

    if (!items || items.length === 0 || !totalPrice || !orderId || !paymentId) {
      return res.status(400).json({ message: 'Missing order verification parameters' });
    }

    // Deduct stock for all ordered pizza ingredients
    const depletedItems = [];

    for (const item of items) {
      const { base, sauce, cheese, veggies, meat } = item;

      // Deduct Base
      await Inventory.findOneAndUpdate({ name: base, type: 'base' }, { $inc: { stock: -1 } });
      
      // Deduct Sauce
      await Inventory.findOneAndUpdate({ name: sauce, type: 'sauce' }, { $inc: { stock: -1 } });

      // Deduct Cheese
      await Inventory.findOneAndUpdate({ name: cheese, type: 'cheese' }, { $inc: { stock: -1 } });

      // Deduct Veggies
      if (veggies && veggies.length > 0) {
        for (const veg of veggies) {
          await Inventory.findOneAndUpdate({ name: veg, type: 'veggies' }, { $inc: { stock: -1 } });
        }
      }

      // Deduct Meats
      if (meat && meat.length > 0) {
        for (const mt of meat) {
          await Inventory.findOneAndUpdate({ name: mt, type: 'meat' }, { $inc: { stock: -1 } });
        }
      }
    }

    // Check for stock alerts
    const allStock = await Inventory.find();
    const criticallyLow = allStock.filter(item => item.stock < item.threshold);

    if (criticallyLow.length > 0) {
      console.log(`⚠️ Inventory Warning! ${criticallyLow.length} item(s) have fallen below their safety threshold`);
      
      const adminEmail = process.env.ADMIN_EMAIL || 'admin@pizzadelivery.com';
      const itemsHtml = criticallyLow.map(item => `
        <tr style="border-bottom: 1px solid #eee;">
          <td style="padding: 10px; font-weight: bold; color: #555;">${item.name} (${item.type})</td>
          <td style="padding: 10px; color: #dc2626; font-weight: bold;">${item.stock} remaining</td>
          <td style="padding: 10px; color: #888;">Threshold: ${item.threshold}</td>
        </tr>
      `).join('');

      const emailHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 8px;">
          <h2 style="color: #dc2626; text-align: center;">⚠️ INVENTORY LOW-STOCK ALERT</h2>
          <p>This is an automated notification from the Pizza Delivery Application system.</p>
          <p>The following ingredients have fallen below their safety thresholds after the latest order completion:</p>
          <table style="width: 100%; border-collapse: collapse; margin: 20px 0; text-align: left;">
            <thead>
              <tr style="background-color: #f8f8f8; border-bottom: 2px solid #ddd;">
                <th style="padding: 10px;">Ingredient</th>
                <th style="padding: 10px;">Current Stock</th>
                <th style="padding: 10px;">Threshold</th>
              </tr>
            </thead>
            <tbody>
              ${itemsHtml}
            </tbody>
          </table>
          <p>Please restock these ingredients promptly through your admin dashboard to ensure uninterrupted kitchen operations.</p>
          <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
          <p style="font-size: 11px; color: #999; text-align: center;">Pizza Delivery Inc. Systems</p>
        </div>
      `;

      await sendEmail({
        to: adminEmail,
        subject: `⚠️ Low-Stock Alert: Restock Pizza Ingredients`,
        html: emailHtml,
        text: `Inventory alert! Low stock levels for: ${criticallyLow.map(i => `${i.name} (${i.stock} left)`).join(', ')}`,
      });
    }

    // Create persistent Order database record
    const order = await Order.create({
      user: req.user._id,
      items,
      totalPrice,
      paymentStatus: 'paid',
      status: 'received',
      paymentId,
      orderId,
    });

    // Populate user profile info to attach to live events
    const populatedOrder = await Order.findById(order._id).populate('user', 'username email');

    // Broadcast newly created order to administrators in real-time
    const io = req.app.get('socketio');
    if (io) {
      io.emit('new-order', populatedOrder);
      // Also emit update to sync stock level indicators
      const updatedStockList = await Inventory.find();
      io.emit('stock-update', updatedStockList);
    }

    res.status(201).json({
      success: true,
      message: 'Payment completed successfully and order placed',
      order: populatedOrder,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/orders/my-orders
// @desc    Fetch all orders placed by the authenticated user
router.get('/my-orders', protect, async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.status(200).json(orders);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/orders/all
// @desc    Fetch all orders in the system (admin only)
router.get('/all', protect, admin, async (req, res) => {
  try {
    const orders = await Order.find()
      .populate('user', 'username email')
      .sort({ createdAt: -1 });
    res.status(200).json(orders);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   PUT /api/orders/:id/status
// @desc    Modify order status and broadcast tracking transitions (admin only)
router.put('/:id/status', protect, admin, async (req, res) => {
  try {
    const { status } = req.body;
    const allowedStatuses = ['received', 'in-kitchen', 'sent-to-delivery', 'delivered'];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid order progress status' });
    }

    const order = await Order.findById(req.params.id).populate('user', 'username email');
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    order.status = status;
    await order.save();

    // Broadcast status change immediately to all websocket listeners
    const io = req.app.get('socketio');
    if (io) {
      // Broadcast update to sync user dashboard tracker
      io.emit('order-status-updated', {
        orderId: order._id,
        status: order.status,
      });
    }

    res.status(200).json({
      success: true,
      message: `Order status successfully modified to: ${status}`,
      order,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
