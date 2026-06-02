import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { ChevronRight, ChevronLeft, CreditCard, ShoppingBag, Plus, Minus, Clock, Eye, Pizza as PizzaIcon } from 'lucide-react';

export const UserDashboard = () => {
  const { apiFetch, socket, user } = useAuth();
  
  // Available ingredients loaded from DB
  const [inventory, setInventory] = useState([]);
  
  // Custom builder states
  const [step, setStep] = useState(1);
  const [selectedBase, setSelectedBase] = useState('');
  const [selectedSauce, setSelectedSauce] = useState('');
  const [selectedCheese, setSelectedCheese] = useState('');
  const [selectedVeggies, setSelectedVeggies] = useState([]);
  const [selectedMeats, setSelectedMeats] = useState([]);

  // Checkout and tracking states
  const [totalPrice, setTotalPrice] = useState(0);
  const [orderId, setOrderId] = useState('');
  const [isProcessingCheckout, setIsProcessingCheckout] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  // User's order list & active order tracking
  const [myOrders, setMyOrders] = useState([]);
  const [activeTrackingOrder, setActiveTrackingOrder] = useState(null);

  // Feedback states
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Random coordinates for topping particles
  const [toppingDots, setToppingDots] = useState([]);

  // Fetch inventory options and user's order logs on mount
  useEffect(() => {
    fetchInventory();
    fetchMyOrders();
  }, []);

  // Listen to socket status updates for real-time changes
  useEffect(() => {
    if (socket) {
      socket.on('order-status-updated', ({ orderId, status }) => {
        // Sync myOrders list
        setMyOrders(prevOrders => 
          prevOrders.map(order => 
            order._id === orderId ? { ...order, status } : order
          )
        );

        // Sync currently tracking order
        setActiveTrackingOrder(prevActive => {
          if (prevActive && prevActive._id === orderId) {
            return { ...prevActive, status };
          }
          return prevActive;
        });
      });

      socket.on('stock-update', (updatedStock) => {
        setInventory(updatedStock);
      });

      return () => {
        socket.off('order-status-updated');
        socket.off('stock-update');
      };
    }
  }, [socket]);

  // Recalculate dynamic pizza price based on selections
  useEffect(() => {
    let cost = 0;
    if (selectedBase) {
      const item = inventory.find(i => i.name === selectedBase);
      if (item) cost += item.price;
    }
    if (selectedSauce) {
      const item = inventory.find(i => i.name === selectedSauce);
      if (item) cost += item.price;
    }
    if (selectedCheese) {
      const item = inventory.find(i => i.name === selectedCheese);
      if (item) cost += item.price;
    }
    selectedVeggies.forEach(veg => {
      const item = inventory.find(i => i.name === veg);
      if (item) cost += item.price;
    });
    selectedMeats.forEach(mt => {
      const item = inventory.find(i => i.name === mt);
      if (item) cost += item.price;
    });
    setTotalPrice(cost);
  }, [selectedBase, selectedSauce, selectedCheese, selectedVeggies, selectedMeats, inventory]);

  const fetchInventory = async () => {
    try {
      const res = await apiFetch('/api/inventory');
      if (res.ok) {
        const data = await res.json();
        setInventory(data);
      }
    } catch (err) {
      console.error('Failed to load ingredients', err.message);
    }
  };

  const fetchMyOrders = async () => {
    try {
      const res = await apiFetch('/api/orders/my-orders');
      if (res.ok) {
        const data = await res.json();
        setMyOrders(data);
        // Default tracking to latest active order if exists
        const incomplete = data.find(o => o.status !== 'delivered');
        if (incomplete) {
          setActiveTrackingOrder(incomplete);
        }
      }
    } catch (err) {
      console.error('Failed to load user orders', err.message);
    }
  };

  const generateToppingDots = (name, type) => {
    // Generate random coordinates inside the 140px pizza visual ring
    const dots = [];
    for (let i = 0; i < 4; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 10 + Math.random() * 45; // Keep particles within pizza boundaries
      const x = Math.cos(angle) * radius + 70; // Center offset
      const y = Math.sin(angle) * radius + 70; // Center offset
      dots.push({ id: `${name}-${i}`, x, y, type });
    }
    setToppingDots(prev => [...prev, ...dots]);
  };

  const removeToppingDots = (name) => {
    setToppingDots(prev => prev.filter(dot => !dot.id.startsWith(name)));
  };

  // Toggle multiple veggie selection
  const handleVeggieToggle = (name) => {
    const item = inventory.find(i => i.name === name);
    if (!item || item.stock < 1) return;

    if (selectedVeggies.includes(name)) {
      setSelectedVeggies(prev => prev.filter(v => v !== name));
      removeToppingDots(name);
    } else {
      setSelectedVeggies(prev => [...prev, name]);
      generateToppingDots(name, 'veggies');
    }
  };

  // Toggle multiple meat selection
  const handleMeatToggle = (name) => {
    const item = inventory.find(i => i.name === name);
    if (!item || item.stock < 1) return;

    if (selectedMeats.includes(name)) {
      setSelectedMeats(prev => prev.filter(m => m !== name));
      removeToppingDots(name);
    } else {
      setSelectedMeats(prev => [...prev, name]);
      generateToppingDots(name, 'meat');
    }
  };

  // Initiate dynamic payment ordering with mock backend Razorpay checkout id
  const handleCheckoutInitiate = async () => {
    setError('');
    setIsProcessingCheckout(true);

    try {
      const res = await apiFetch('/api/orders/create', {
        method: 'POST',
        body: JSON.stringify({
          items: [{
            base: selectedBase,
            sauce: selectedSauce,
            cheese: selectedCheese,
            veggies: selectedVeggies,
            meat: selectedMeats
          }]
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Verification failed');

      setOrderId(data.orderId);
      setShowPaymentModal(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsProcessingCheckout(false);
    }
  };

  // Complete simulated payment and verify on backend
  const handleSimulatePaymentSuccess = async () => {
    setShowPaymentModal(false);
    setIsProcessingCheckout(true);
    setError('');

    const mockPaymentId = 'pay_' + Math.random().toString(36).substring(2, 15);

    try {
      const res = await apiFetch('/api/orders/verify-payment', {
        method: 'POST',
        body: JSON.stringify({
          items: [{
            base: selectedBase,
            sauce: selectedSauce,
            cheese: selectedCheese,
            veggies: selectedVeggies,
            meat: selectedMeats
          }],
          totalPrice,
          orderId,
          paymentId: mockPaymentId
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Payment verification failed');

      setSuccess('Order successfully placed! Live kitchen status is now tracked.');
      
      // Update data logs
      await fetchInventory();
      await fetchMyOrders();
      
      // Set active tracking to this new order
      setActiveTrackingOrder(data.order);

      // Reset pizza builder form wizard back to step 1
      setStep(1);
      setSelectedBase('');
      setSelectedSauce('');
      setSelectedCheese('');
      setSelectedVeggies([]);
      setSelectedMeats([]);
      setToppingDots([]);

      setTimeout(() => {
        setSuccess('');
      }, 5000);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsProcessingCheckout(false);
    }
  };

  // Helper arrays for step components
  const bases = inventory.filter(i => i.type === 'base');
  const sauces = inventory.filter(i => i.type === 'sauce');
  const cheeses = inventory.filter(i => i.type === 'cheese');
  const veggiesList = inventory.filter(i => i.type === 'veggies');
  const meatsList = inventory.filter(i => i.type === 'meat');

  const getStepProgressText = () => {
    switch (step) {
      case 1: return 'Choose custom pizza base crust type';
      case 2: return 'Select standard signature pizza sauce layer';
      case 3: return 'Choose premium melted cheese style';
      case 4: return 'Add fresh garden veggies & savory meats';
      default: return 'Review order and check out';
    }
  };

  return (
    <div className="dashboard-grid">
      {/* LEFT COLUMN: Pizza builder wizard workflow */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h2 className="builder-title">Dynamic Pizza Architect</h2>
            <div className="nav-user">
              <span className="role-tag">Step {step} of 4</span>
            </div>
          </div>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', fontSize: '0.95rem' }}>{getStepProgressText()}</p>

          {/* Graphical timeline step bubble track indicators */}
          <div className="wizard-steps">
            <div className={`step-indicator ${step >= 1 ? 'active' : ''} ${step > 1 ? 'completed' : ''}`}>1</div>
            <div className={`step-indicator ${step >= 2 ? 'active' : ''} ${step > 2 ? 'completed' : ''}`}>2</div>
            <div className={`step-indicator ${step >= 3 ? 'active' : ''} ${step > 3 ? 'completed' : ''}`}>3</div>
            <div className={`step-indicator ${step >= 4 ? 'active' : ''} ${step > 4 ? 'completed' : ''}`}>4</div>
          </div>

          {error && <div className="alert alert-danger" style={{ marginBottom: '1.5rem' }}>{error}</div>}
          {success && <div className="alert alert-success" style={{ marginBottom: '1.5rem' }}>{success}</div>}

          {/* STEP 1: PIZZA BASES */}
          {step === 1 && (
            <div className="options-grid">
              {bases.map(b => (
                <div 
                  key={b._id} 
                  className={`option-card ${selectedBase === b.name ? 'selected' : ''} ${b.stock < 1 ? 'out-of-stock' : ''}`}
                  onClick={() => b.stock >= 1 && setSelectedBase(b.name)}
                >
                  <span className="option-name">{b.name}</span>
                  <span className="option-price">₹{b.price}</span>
                  <span className={`option-stock-indicator ${b.stock < b.threshold ? 'warning' : ''}`}>
                    {b.stock} left
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* STEP 2: PIZZA SAUCES */}
          {step === 2 && (
            <div className="options-grid">
              {sauces.map(s => (
                <div 
                  key={s._id} 
                  className={`option-card ${selectedSauce === s.name ? 'selected' : ''} ${s.stock < 1 ? 'out-of-stock' : ''}`}
                  onClick={() => s.stock >= 1 && setSelectedSauce(s.name)}
                >
                  <span className="option-name">{s.name}</span>
                  <span className="option-price">₹{s.price}</span>
                  <span className={`option-stock-indicator ${s.stock < s.threshold ? 'warning' : ''}`}>
                    {s.stock} left
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* STEP 3: PIZZA CHEESE */}
          {step === 3 && (
            <div className="options-grid">
              {cheeses.map(c => (
                <div 
                  key={c._id} 
                  className={`option-card ${selectedCheese === c.name ? 'selected' : ''} ${c.stock < 1 ? 'out-of-stock' : ''}`}
                  onClick={() => c.stock >= 1 && setSelectedCheese(c.name)}
                >
                  <span className="option-name">{c.name}</span>
                  <span className="option-price">₹{c.price}</span>
                  <span className={`option-stock-indicator ${c.stock < c.threshold ? 'warning' : ''}`}>
                    {c.stock} left
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* STEP 4: PIZZA TOPPINGS AND MEATS */}
          {step === 4 && (
            <div>
              <h4 style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Fresh Garden Veggies</h4>
              <div className="options-grid" style={{ marginBottom: '1.5rem' }}>
                {veggiesList.map(v => (
                  <div 
                    key={v._id} 
                    className={`option-card ${selectedVeggies.includes(v.name) ? 'selected' : ''} ${v.stock < 1 ? 'out-of-stock' : ''}`}
                    onClick={() => handleVeggieToggle(v.name)}
                  >
                    <span className="option-name">{v.name}</span>
                    <span className="option-price">₹{v.price}</span>
                    <span className={`option-stock-indicator ${v.stock < v.threshold ? 'warning' : ''}`}>
                      {v.stock} left
                    </span>
                  </div>
                ))}
              </div>

              <h4 style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Premium Savory Meats</h4>
              <div className="options-grid">
                {meatsList.map(m => (
                  <div 
                    key={m._id} 
                    className={`option-card ${selectedMeats.includes(m.name) ? 'selected' : ''} ${m.stock < 1 ? 'out-of-stock' : ''}`}
                    onClick={() => handleMeatToggle(m.name)}
                  >
                    <span className="option-name">{m.name}</span>
                    <span className="option-price">₹{m.price}</span>
                    <span className={`option-stock-indicator ${m.stock < m.threshold ? 'warning' : ''}`}>
                      {m.stock} left
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* NAV STEP BUTTONS */}
          <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border-color)', paddingTop: '1.5rem', marginTop: '1.5rem' }}>
            <button 
              className="btn btn-secondary" 
              onClick={() => setStep(prev => Math.max(1, prev - 1))}
              disabled={step === 1}
            >
              <ChevronLeft size={18} /> Prev Step
            </button>

            {step < 4 ? (
              <button 
                className="btn btn-primary"
                onClick={() => setStep(prev => Math.min(4, prev + 1))}
                disabled={
                  (step === 1 && !selectedBase) ||
                  (step === 2 && !selectedSauce) ||
                  (step === 3 && !selectedCheese)
                }
              >
                Next Step <ChevronRight size={18} />
              </button>
            ) : (
              <button 
                className="btn btn-primary"
                onClick={handleCheckoutInitiate}
                disabled={!selectedBase || !selectedSauce || !selectedCheese || isProcessingCheckout}
                style={{ background: 'var(--success)', boxShadow: '0 4px 14px 0 var(--success-glow)' }}
              >
                <ShoppingBag size={18} /> {isProcessingCheckout ? 'Verifying...' : 'Order Pizza now'}
              </button>
            )}
          </div>
        </div>

        {/* ACTIVE LIVE ORDER TRACKER PANEL */}
        {activeTrackingOrder && (
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
              <h3 style={{ fontStyle: 'italic', fontFamily: 'var(--font-serif)' }}>👨‍🍳 Live Kitchen Order Tracker</h3>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>ID: {activeTrackingOrder._id}</span>
            </div>
            
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
              We are handcrafting: <strong style={{ color: 'var(--accent)' }}>
                {activeTrackingOrder.items[0]?.base} base, {activeTrackingOrder.items[0]?.sauce} sauce, {activeTrackingOrder.items[0]?.cheese} cheese
              </strong>
              {activeTrackingOrder.items[0]?.veggies?.length > 0 && ` with ${activeTrackingOrder.items[0]?.veggies.join(', ')}`}
              {activeTrackingOrder.items[0]?.meat?.length > 0 && ` and ${activeTrackingOrder.items[0]?.meat.join(', ')}`}
            </p>

            <div className="tracker-timeline">
              <div className={`tracker-node ${activeTrackingOrder.status === 'received' ? 'active' : ''} ${['in-kitchen', 'sent-to-delivery', 'delivered'].includes(activeTrackingOrder.status) ? 'completed' : ''}`}>
                <div className="tracker-dot"></div>
                <div className="tracker-content">
                  <h4>Order Received</h4>
                  <p>Order is accepted and verified by our chefs</p>
                </div>
              </div>

              <div className={`tracker-node ${activeTrackingOrder.status === 'in-kitchen' ? 'active' : ''} ${['sent-to-delivery', 'delivered'].includes(activeTrackingOrder.status) ? 'completed' : ''}`}>
                <div className="tracker-dot"></div>
                <div className="tracker-content">
                  <h4>Baking in Kitchen</h4>
                  <p>Pizza is custom layered and woodfired baked</p>
                </div>
              </div>

              <div className={`tracker-node ${activeTrackingOrder.status === 'sent-to-delivery' ? 'active' : ''} ${['delivered'].includes(activeTrackingOrder.status) ? 'completed' : ''}`}>
                <div className="tracker-dot"></div>
                <div className="tracker-content">
                  <h4>Sent to Delivery</h4>
                  <p>Out for delivery with our courier riders</p>
                </div>
              </div>

              <div className={`tracker-node ${activeTrackingOrder.status === 'delivered' ? 'active completed' : ''}`}>
                <div className="tracker-dot"></div>
                <div className="tracker-content">
                  <h4>Delivered successfully</h4>
                  <p>Hot, delicious, custom pizza has arrived</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* RIGHT COLUMN: Visual canvas preview render & Price Cart summary */}
      <div className="summary-container">
        {/* Live CSS visual pizza mockup preview canvas */}
        <div className="pizza-preview-render">
          {step >= 1 && selectedBase ? (
            <div className="pizza-visual-base">
              <div className={`pizza-visual-sauce ${step >= 2 && selectedSauce ? 'active' : ''}`}></div>
              <div className={`pizza-visual-cheese ${step >= 3 && selectedCheese ? 'active' : ''}`}></div>
              <div className="pizza-visual-toppings">
                {toppingDots.map(dot => (
                  <div 
                    key={dot.id} 
                    className={`topping-dot ${dot.type}`}
                    style={{ left: `${dot.x}px`, top: `${dot.y}px` }}
                  ></div>
                ))}
              </div>
            </div>
          ) : (
            <div style={{ textTransform: 'uppercase', color: 'var(--text-muted)', fontSize: '0.8rem', letterSpacing: '2px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
              <PizzaIcon size={32} />
              <span>Canvas Visualizer</span>
            </div>
          )}
        </div>

        {/* Current dynamic cost receipt summary */}
        <div className="card" style={{ padding: '1.5rem' }}>
          <h3 className="summary-heading">
            <span>Bill Receipt</span>
            <ShoppingBag size={18} style={{ color: 'var(--accent)' }} />
          </h3>

          <div className="summary-list">
            {selectedBase ? (
              <div className="summary-item">
                <span className="label">Base: {selectedBase}</span>
                <span className="value">₹{inventory.find(i => i.name === selectedBase)?.price}</span>
              </div>
            ) : (
              <div className="summary-item" style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>Please specify a crust...</div>
            )}

            {selectedSauce && (
              <div className="summary-item">
                <span className="label">Sauce: {selectedSauce}</span>
                <span className="value">₹{inventory.find(i => i.name === selectedSauce)?.price}</span>
              </div>
            )}

            {selectedCheese && (
              <div className="summary-item">
                <span className="label">Cheese: {selectedCheese}</span>
                <span className="value">₹{inventory.find(i => i.name === selectedCheese)?.price}</span>
              </div>
            )}

            {selectedVeggies.map(veg => (
              <div key={veg} className="summary-item">
                <span className="label">Veggie: {veg}</span>
                <span className="value">₹{inventory.find(i => i.name === veg)?.price}</span>
              </div>
            ))}

            {selectedMeats.map(mt => (
              <div key={mt} className="summary-item">
                <span className="label">Meat: {mt}</span>
                <span className="value">₹{inventory.find(i => i.name === mt)?.price}</span>
              </div>
            ))}
          </div>

          <div className="summary-total">
            <span>Total Cost</span>
            <span>₹{totalPrice}</span>
          </div>
        </div>

        {/* ALL PAST ORDER LOGS SELECTOR CARD */}
        {myOrders.length > 0 && (
          <div className="card" style={{ padding: '1.5rem' }}>
            <h4 style={{ fontSize: '0.95rem', fontWeight: 'bold', marginBottom: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>My Order History</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '180px', overflowY: 'auto' }}>
              {myOrders.map(order => (
                <div 
                  key={order._id} 
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.85rem', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)', padding: '0.6rem', borderRadius: 'var(--radius-sm)' }}
                >
                  <div>
                    <div style={{ fontWeight: '600' }}>₹{order.totalPrice} • {new Date(order.createdAt).toLocaleDateString()}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                      Status: <strong style={{ color: order.status === 'delivered' ? 'var(--success)' : 'var(--warning)' }}>{order.status}</strong>
                    </div>
                  </div>
                  <button 
                    className="btn btn-secondary btn-sm"
                    style={{ padding: '0.2rem 0.5rem' }}
                    onClick={() => setActiveTrackingOrder(order)}
                  >
                    <Clock size={12} /> Track
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* RAZORPAY SIMULATED CHECKOUT OVERLAY MODAL */}
      {showPaymentModal && (
        <div className="payment-modal-overlay">
          <div className="payment-modal">
            <div className="payment-modal-header">
              <h3><CreditCard size={18} /> razorpay checkout</h3>
              <span style={{ fontSize: '0.7rem', textTransform: 'uppercase', background: 'rgba(56, 189, 248, 0.1)', color: '#38bdf8', padding: '0.2rem 0.5rem', borderRadius: '4px', fontWeight: 'bold' }}>test mode</span>
            </div>

            <div className="payment-modal-body">
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
                Simulating payments for Razorpay order channel. Complete checkout to finalize.
              </p>

              <div className="payment-meta">
                <div className="payment-row">
                  <span>Merchant:</span>
                  <span>Pizza Delivery Application</span>
                </div>
                <div className="payment-row">
                  <span>Order Reference:</span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{orderId}</span>
                </div>
                <div className="payment-row" style={{ borderTop: '1px solid var(--border-color)', paddingTop: '0.5rem', marginTop: '0.25rem' }}>
                  <span>Amount Due:</span>
                  <span style={{ color: '#10b981', fontSize: '1rem' }}>₹{totalPrice}.00</span>
                </div>
              </div>

              <div className="payment-actions">
                <button 
                  className="btn btn-primary" 
                  style={{ background: '#10b981', border: 'none', boxShadow: '0 4px 14px 0 var(--success-glow)' }}
                  onClick={handleSimulatePaymentSuccess}
                >
                  Simulate Payment Success
                </button>
                
                <button 
                  className="btn btn-secondary"
                  onClick={() => setShowPaymentModal(false)}
                >
                  Cancel Checkout
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default UserDashboard;
