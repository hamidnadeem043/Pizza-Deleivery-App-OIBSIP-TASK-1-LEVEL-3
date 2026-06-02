require('dotenv').config();
const express = require('express');
const http = require('http');
const socketio = require('socket.io');
const cors = require('cors');
const connectDB = require('./config/db');
const Inventory = require('./models/Inventory');

// Initialize express app
const app = express();
const server = http.createServer(app);

// Configure Websocket connection
const io = socketio(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    credentials: true,
  },
});

// Expose socketio instance on express app object
app.set('socketio', io);

// Express Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json());

// Socket.io connection pipeline
io.on('connection', (socket) => {
  console.log(`🔌 New client connected: ${socket.id}`);

  socket.on('disconnect', () => {
    console.log(`🔌 Client disconnected: ${socket.id}`);
  });
});

// Seed Initial Inventory Items if collection is empty
const seedInventory = async () => {
  try {
    const count = await Inventory.countDocuments();
    if (count === 0) {
      console.log('🌱 Seeding initial inventory database...');
      
      const seedItems = [
        // Bases (5 options)
        { name: 'Thin Crust', type: 'base', stock: 100, threshold: 20, price: 10 },
        { name: 'Thick Crust', type: 'base', stock: 100, threshold: 20, price: 15 },
        { name: 'Cheese Burst', type: 'base', stock: 100, threshold: 20, price: 25 },
        { name: 'Gluten Free', type: 'base', stock: 100, threshold: 20, price: 20 },
        { name: 'Whole Wheat', type: 'base', stock: 100, threshold: 20, price: 12 },

        // Sauces (5 options)
        { name: 'Classic Tomato', type: 'sauce', stock: 100, threshold: 20, price: 5 },
        { name: 'Spicy Marinara', type: 'sauce', stock: 100, threshold: 20, price: 8 },
        { name: 'Creamy Alfredo', type: 'sauce', stock: 100, threshold: 20, price: 12 },
        { name: 'Tangy BBQ', type: 'sauce', stock: 100, threshold: 20, price: 10 },
        { name: 'Basil Pesto', type: 'sauce', stock: 100, threshold: 20, price: 15 },

        // Cheeses
        { name: 'Mozzarella', type: 'cheese', stock: 100, threshold: 20, price: 15 },
        { name: 'Cheddar', type: 'cheese', stock: 100, threshold: 20, price: 18 },
        { name: 'Parmesan', type: 'cheese', stock: 100, threshold: 20, price: 22 },
        { name: 'Feta', type: 'cheese', stock: 100, threshold: 20, price: 20 },

        // Veggies
        { name: 'Mushrooms', type: 'veggies', stock: 100, threshold: 20, price: 8 },
        { name: 'Black Olives', type: 'veggies', stock: 100, threshold: 20, price: 10 },
        { name: 'Onions', type: 'veggies', stock: 100, threshold: 20, price: 5 },
        { name: 'Bell Peppers', type: 'veggies', stock: 100, threshold: 20, price: 8 },
        { name: 'Jalapenos', type: 'veggies', stock: 100, threshold: 20, price: 10 },
        { name: 'Sweet Corn', type: 'veggies', stock: 100, threshold: 20, price: 7 },

        // Meat
        { name: 'Pepperoni', type: 'meat', stock: 100, threshold: 20, price: 25 },
        { name: 'Grilled Chicken', type: 'meat', stock: 100, threshold: 20, price: 22 },
        { name: 'Smoked Ham', type: 'meat', stock: 100, threshold: 20, price: 24 },
        { name: 'Italian Sausage', type: 'meat', stock: 100, threshold: 20, price: 26 },
      ];

      await Inventory.insertMany(seedItems);
      console.log('✅ Inventory database successfully seeded');
    }
  } catch (error) {
    console.error('Error seeding inventory:', error.message);
  }
};

// Connect to Database and Seed
connectDB().then(() => {
  seedInventory();
});

// Import route modules
const authRoutes = require('./routes/auth');
const inventoryRoutes = require('./routes/inventory');
const orderRoutes = require('./routes/order');

// Define API Root Endpoints
app.use('/api/auth', authRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/orders', orderRoutes);

// Simple heartbeat route
app.get('/', (req, res) => {
  res.send('Pizza Delivery Application Backend Server is Running');
});

// Start Express Server
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`🚀 Server successfully launched on port ${PORT}`);
});
