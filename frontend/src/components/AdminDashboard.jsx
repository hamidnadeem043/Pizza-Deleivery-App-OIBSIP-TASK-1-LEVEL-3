import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { ChefHat, ShoppingBag, ShieldAlert, Edit, Save, ArrowRight, TrendingUp, DollarSign } from 'lucide-react';

export const AdminDashboard = () => {
  const { apiFetch, socket } = useAuth();
  
  // Admin logs databases
  const [orders, setOrders] = useState([]);
  const [inventory, setInventory] = useState([]);

  // Editing state for inventory
  const [editingItemId, setEditingItemId] = useState(null);
  const [editStock, setEditStock] = useState(0);
  const [editThreshold, setEditThreshold] = useState(0);
  const [editPrice, setEditPrice] = useState(0);

  // Status triggers
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Fetch orders and inventory logs on mount
  useEffect(() => {
    fetchOrders();
    fetchInventory();
  }, []);

  // Set up socket listeners for incoming user orders and stock counts
  useEffect(() => {
    if (socket) {
      socket.on('new-order', (newOrder) => {
        setOrders(prevOrders => [newOrder, ...prevOrders]);
        setSuccess(`🔔 Alert: A new order (₹${newOrder.totalPrice}) has been placed!`);
        setTimeout(() => setSuccess(''), 6000);
      });

      socket.on('order-status-updated', ({ orderId, status }) => {
        setOrders(prevOrders => 
          prevOrders.map(order => 
            order._id === orderId ? { ...order, status } : order
          )
        );
      });

      socket.on('stock-update', (updatedStockList) => {
        setInventory(updatedStockList);
      });

      return () => {
        socket.off('new-order');
        socket.off('order-status-updated');
        socket.off('stock-update');
      };
    }
  }, [socket]);

  const fetchOrders = async () => {
    try {
      const res = await apiFetch('/api/orders/all');
      if (res.ok) {
        const data = await res.json();
        setOrders(data);
      }
    } catch (err) {
      console.error('Failed to load orders', err.message);
    }
  };

  const fetchInventory = async () => {
    try {
      const res = await apiFetch('/api/inventory');
      if (res.ok) {
        const data = await res.json();
        setInventory(data);
      }
    } catch (err) {
      console.error('Failed to load inventory', err.message);
    }
  };

  // Modify order progress status and sync via backend + socket
  const handleUpdateStatus = async (orderId, currentStatus) => {
    let nextStatus = '';
    if (currentStatus === 'received') nextStatus = 'in-kitchen';
    else if (currentStatus === 'in-kitchen') nextStatus = 'sent-to-delivery';
    else if (currentStatus === 'sent-to-delivery') nextStatus = 'delivered';
    else return; // Already delivered

    try {
      const res = await apiFetch(`/api/orders/${orderId}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.message || 'Failed to modify status');

      // Locally update order item
      setOrders(prevOrders => 
        prevOrders.map(o => o._id === orderId ? { ...o, status: nextStatus } : o)
      );
    } catch (err) {
      setError(err.message);
    }
  };

  const handleStartEdit = (item) => {
    setEditingItemId(item._id);
    setEditStock(item.stock);
    setEditThreshold(item.threshold);
    setEditPrice(item.price);
  };

  const handleSaveInventory = async (id) => {
    try {
      const res = await apiFetch('/api/inventory/update', {
        method: 'PUT',
        body: JSON.stringify({
          id,
          stock: parseInt(editStock),
          threshold: parseInt(editThreshold),
          price: parseFloat(editPrice),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update stock');

      setSuccess(`${data.item.name} stock changes saved successfully.`);
      setEditingItemId(null);
      await fetchInventory();

      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setError(err.message);
    }
  };

  // Status text display formatting
  const getStatusButtonText = (status) => {
    switch (status) {
      case 'received': return 'Start Baking';
      case 'in-kitchen': return 'Ship to Courier';
      case 'sent-to-delivery': return 'Mark Delivered';
      default: return 'Completed';
    }
  };

  // Calculate statistics metrics
  const totalRevenue = orders
    .filter(o => o.paymentStatus === 'paid')
    .reduce((sum, o) => sum + o.totalPrice, 0);

  const lowStockWarnings = inventory.filter(i => i.stock < i.threshold);

  return (
    <div className="admin-container">
      {/* STATS HIGHLIGHT GRID CARDS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.5rem' }}>
        <div className="card" style={{ padding: '1.5rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ background: 'rgba(16, 185, 129, 0.1)', color: 'var(--success)', padding: '0.75rem', borderRadius: 'var(--radius-md)' }}>
            <DollarSign size={24} />
          </div>
          <div>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total Sales Revenue</span>
            <h3 style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>₹{totalRevenue}</h3>
          </div>
        </div>

        <div className="card" style={{ padding: '1.5rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ background: 'rgba(56, 189, 248, 0.1)', color: 'var(--info)', padding: '0.75rem', borderRadius: 'var(--radius-md)' }}>
            <ShoppingBag size={24} />
          </div>
          <div>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total Pizza Orders</span>
            <h3 style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>{orders.length}</h3>
          </div>
        </div>

        <div className="card" style={{ padding: '1.5rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ background: lowStockWarnings.length > 0 ? 'rgba(239, 68, 68, 0.1)' : 'rgba(16, 185, 129, 0.1)', color: lowStockWarnings.length > 0 ? 'var(--danger)' : 'var(--success)', padding: '0.75rem', borderRadius: 'var(--radius-md)' }}>
            <ShieldAlert size={24} />
          </div>
          <div>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Low Stock Ingredients</span>
            <h3 style={{ fontSize: '1.5rem', fontWeight: 'bold', color: lowStockWarnings.length > 0 ? 'var(--danger)' : 'var(--text-primary)' }}>
              {lowStockWarnings.length} Alert{lowStockWarnings.length !== 1 ? 's' : ''}
            </h3>
          </div>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="admin-grid">
        {/* LEFT COLUMN: ACTIVE ORDERS MANAGEMENT */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="card" style={{ padding: '1.5rem' }}>
            <div className="admin-section-title">
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontFamily: 'var(--font-serif)', fontSize: '1.3rem' }}>
                <ChefHat size={22} style={{ color: 'var(--accent)' }} /> Kitchen Orders Queue
              </span>
            </div>

            {orders.length === 0 ? (
              <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>No orders have been submitted yet...</p>
            ) : (
              <div className="table-wrapper">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Customer Details</th>
                      <th>Pizza Choices</th>
                      <th>Total price</th>
                      <th>Status Stage</th>
                      <th>Actions Control</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map(order => (
                      <tr key={order._id}>
                        <td>
                          <div style={{ fontWeight: '600' }}>{order.user?.username || 'Customer'}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{order.user?.email}</div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>{new Date(order.createdAt).toLocaleTimeString()}</div>
                        </td>
                        <td>
                          <div style={{ fontSize: '0.85rem' }}>
                            <strong>Base:</strong> {order.items[0]?.base} <br />
                            <strong>Sauce:</strong> {order.items[0]?.sauce} <br />
                            <strong>Cheese:</strong> {order.items[0]?.cheese}
                            {order.items[0]?.veggies?.length > 0 && (
                              <div><strong>Veg:</strong> {order.items[0].veggies.join(', ')}</div>
                            )}
                            {order.items[0]?.meat?.length > 0 && (
                              <div><strong>Meat:</strong> {order.items[0].meat.join(', ')}</div>
                            )}
                          </div>
                        </td>
                        <td style={{ fontWeight: '700', color: 'var(--accent)' }}>₹{order.totalPrice}</td>
                        <td>
                          <span className={`status-badge ${order.status}`}>
                            {order.status}
                          </span>
                        </td>
                        <td>
                          {order.status !== 'delivered' ? (
                            <button 
                              className="btn btn-primary btn-sm"
                              style={{ width: '100%', gap: '0.25rem' }}
                              onClick={() => handleUpdateStatus(order._id, order.status)}
                            >
                              {getStatusButtonText(order.status)} <ArrowRight size={14} />
                            </button>
                          ) : (
                            <span style={{ fontSize: '0.8rem', color: 'var(--success)', fontWeight: 'bold' }}>Delivered ✓</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: MINI INVENTORY MANAGEMENT SYSTEM */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="inventory-monitor-card">
            <h3 className="admin-section-title" style={{ fontFamily: 'var(--font-serif)', fontSize: '1.2rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem', marginBottom: '1.25rem' }}>
              📦 Inventory Control panel
            </h3>

            <div className="inventory-list">
              {inventory.map(item => (
                <div key={item._id} className="inventory-row">
                  <div className="inventory-info">
                    <h5>
                      {item.name} 
                      {item.stock < item.threshold && (
                        <span style={{ marginLeft: '0.5rem', background: 'rgba(239,68,68,0.15)', color: 'var(--danger)', fontSize: '0.65rem', fontWeight: 'bold', padding: '0.1rem 0.4rem', borderRadius: '4px' }}>LOW</span>
                      )}
                    </h5>
                    <p style={{ textTransform: 'capitalize' }}>
                      Type: {item.type} • Price: ₹{item.price}
                    </p>
                  </div>

                  {editingItemId === item._id ? (
                    <div className="inventory-editor">
                      <div>
                        <span style={{ fontSize: '0.65rem', display: 'block', color: 'var(--text-muted)' }}>Stock</span>
                        <input 
                          type="number" 
                          value={editStock} 
                          onChange={(e) => setEditStock(e.target.value)} 
                        />
                      </div>
                      <div>
                        <span style={{ fontSize: '0.65rem', display: 'block', color: 'var(--text-muted)' }}>Limit</span>
                        <input 
                          type="number" 
                          value={editThreshold} 
                          onChange={(e) => setEditThreshold(e.target.value)} 
                        />
                      </div>
                      <div>
                        <span style={{ fontSize: '0.65rem', display: 'block', color: 'var(--text-muted)' }}>Price</span>
                        <input 
                          type="number" 
                          value={editPrice} 
                          onChange={(e) => setEditPrice(e.target.value)} 
                        />
                      </div>
                      <button 
                        className="btn btn-primary btn-sm"
                        style={{ padding: '0.4rem', minWidth: 'auto', background: 'var(--success)' }}
                        onClick={() => handleSaveInventory(item._id)}
                      >
                        <Save size={14} />
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontWeight: '700', fontSize: '0.95rem', color: item.stock < item.threshold ? 'var(--danger)' : 'var(--text-primary)' }}>
                          {item.stock} left
                        </div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Limit: {item.threshold}</div>
                      </div>
                      <button 
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '0.4rem', minWidth: 'auto' }}
                        onClick={() => handleStartEdit(item)}
                      >
                        <Edit size={14} />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
export default AdminDashboard;
