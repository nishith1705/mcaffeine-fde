const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
import { useEffect, useState } from "react";
import "./CreatorDashboard.css";
import CreatePO from "./CreatePO";

function CreatorDashboard({ user, onLogout }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreatePO, setShowCreatePO] = useState(false);
  const [editingPO, setEditingPO] = useState(null);

  // Fetch the logged-in creator's purchase orders
  const fetchOrders = async () => {
    try {
      setLoading(true);
      setError("");

      const token = localStorage.getItem("token");

      const response = await fetch(`${API_URL}/api/pos/my-orders`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to fetch purchase orders");
      }

      setOrders(data.orders || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // View original purchase order PDF
const handleViewPDF = async (poId) => {
  try {
    const token = localStorage.getItem("token");

    const response = await fetch(
      `${API_URL}/api/pos/${poId}/pdf`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Could not retrieve PDF");
    }

    window.open(data.url, "_blank", "noopener,noreferrer");

  } catch (err) {
    alert(err.message);
  }
};

  useEffect(() => {
    fetchOrders();
  }, []);

  // Calculate dashboard statistics from the fetched orders
  const stats = {
    total: orders.length,
    draft: orders.filter((po) => po.status === "DRAFT").length,
    pending: orders.filter((po) => po.status === "SUBMITTED").length,
    approved: orders.filter((po) => po.status === "APPROVED").length,
    rejected: orders.filter((po) => po.status === "REJECTED").length,
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(amount || 0);
  };

  const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const getStatusClass = (status) => {
    return status.toLowerCase();
  };

  if (showCreatePO) {
  return (
    <CreatePO
      existingPO={editingPO}
      onBack={() => {
        setShowCreatePO(false);
        setEditingPO(null);
      }}
      onCreated={async () => {
        setShowCreatePO(false);
        setEditingPO(null);
        await fetchOrders();
      }}
    />
  );
}

  return (
    <div className="creator-dashboard">
      <nav className="creator-navbar">
        <div className="dashboard-brand">
          <div className="dashboard-brand-icon">m</div>
          <div>
            <h2>mCaffeine</h2>
            <span>Purchase Order Manager</span>
          </div>
        </div>

        <div className="navbar-user">
          <div className="user-info">
            <strong>{user.username}</strong>
            <span>Purchase Order Creator</span>
          </div>

          <button className="dashboard-logout" onClick={onLogout}>
            Logout
          </button>
        </div>
      </nav>

      <main className="dashboard-content">
        <section className="dashboard-heading">
          <div>
            <p className="dashboard-eyebrow">CREATOR WORKSPACE</p>
            <h1>Welcome, {user.username}!</h1>
            <p>Manage and track all your purchase orders in one place.</p>
          </div>

        <button className="create-po-btn" onClick={() => {
  setEditingPO(null);
  setShowCreatePO(true);
}}>
            + Create New PO
        </button>
        </section>

        <section className="stats-grid">
          <div className="stat-card">
            <span>Total Orders</span>
            <h2>{stats.total}</h2>
            <p>All your purchase orders</p>
          </div>

          <div className="stat-card">
            <span>Drafts</span>
            <h2>{stats.draft}</h2>
            <p>Orders not yet submitted</p>
          </div>

          <div className="stat-card">
            <span>Pending Approval</span>
            <h2>{stats.pending}</h2>
            <p>Awaiting approver action</p>
          </div>

          <div className="stat-card">
            <span>Approved</span>
            <h2>{stats.approved}</h2>
            <p>Successfully approved</p>
          </div>

          <div className="stat-card">
            <span>Rejected</span>
            <h2>{stats.rejected}</h2>
            <p>Require your attention</p>
          </div>
        </section>

        <section className="orders-section">
          <div className="orders-heading">
            <div>
              <h2>My Purchase Orders</h2>
              <p>View and track your purchase order requests.</p>
            </div>

            <button
              className="refresh-btn"
              onClick={fetchOrders}
              disabled={loading}
            >
              {loading ? "Loading..." : "↻ Refresh"}
            </button>
          </div>

          {error && <div className="dashboard-error">{error}</div>}

          {loading ? (
            <div className="empty-state">Loading your purchase orders...</div>
          ) : orders.length === 0 ? (
            <div className="empty-state">
              <h3>No purchase orders yet</h3>
              <p>Create your first purchase order to get started.</p>
            </div>
          ) : (
            <div className="orders-table-wrapper">
              <table className="orders-table">
                <thead>
                  <tr>
                    <th>PO Number</th>
                    <th>Vendor</th>
                    <th>PO Date</th>
                    <th>Total Amount</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {orders.map((po) => (
                    <tr key={po._id}>
                      <td className="po-number">{po.poNumber}</td>
                      <td>{po.vendor?.name || "—"}</td>
                      <td>{formatDate(po.poDate)}</td>
                      <td className="amount">
                        {formatCurrency(po.totalAmount)}
                      </td>
                      <td>
                        <span className={`status-badge ${getStatusClass(po.status)}`}>
                          {po.status}
                        </span>
                      </td>
                      <td>
  {po.originalPdf?.publicId && (
    <button
      className="edit-po-btn"
      onClick={() => handleViewPDF(po._id)}
    >
      View PDF
    </button>
  )}

  {["DRAFT", "REJECTED"].includes(po.status) ? (
    <button
      className="edit-po-btn"
      onClick={() => {
        setEditingPO(po);
        setShowCreatePO(true);
      }}
    >
      Edit
    </button>
  ) : null}

  {!po.originalPdf?.publicId &&
    !["DRAFT", "REJECTED"].includes(po.status) && (
      <span className="not-editable">—</span>
    )}
</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default CreatorDashboard;
