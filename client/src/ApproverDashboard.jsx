const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
import { useEffect, useState } from "react";
import "./ApproverDashboard.css";

function ApproverDashboard({ user, onLogout }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [remarks, setRemarks] = useState({});
  const [processingId, setProcessingId] = useState(null);

  const token = localStorage.getItem("token");

  // Fetch all submitted purchase orders
  const fetchPendingOrders = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `${API_URL}/api/pos/pending`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not fetch pending orders");
      }

      setOrders(data.orders || data.purchaseOrders || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // View original purchase order PDF
const handleViewPDF = async (poId) => {
  try {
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
    fetchPendingOrders();
  }, []);

  const formatCurrency = (amount) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(amount || 0);

  const formatDate = (date) =>
    date
      ? new Date(date).toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
      : "—";

  // Approve a purchase order
  const handleApprove = async (poId) => {
    if (!window.confirm("Are you sure you want to approve this PO?")) {
      return;
    }

    try {
      setProcessingId(poId);
      setError("");

      const response = await fetch(
        `${API_URL}/api/pos/${poId}/approve`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not approve PO");
      }

      alert("Purchase order approved successfully!");
      await fetchPendingOrders();
    } catch (err) {
      setError(err.message);
    } finally {
      setProcessingId(null);
    }
  };

  // Reject a purchase order
  const handleReject = async (poId) => {
    const reason = (remarks[poId] || "").trim();

    if (!reason) {
      setError("Please enter a rejection reason before rejecting a PO.");
      return;
    }

    try {
      setProcessingId(poId);
      setError("");

      const response = await fetch(
        `${API_URL}/api/pos/${poId}/reject`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ remarks: reason }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not reject PO");
      }

      alert("Purchase order rejected successfully!");

      setRemarks((previous) => ({
        ...previous,
        [poId]: "",
      }));

      await fetchPendingOrders();
    } catch (err) {
      setError(err.message);
    } finally {
      setProcessingId(null);
    }
  };

  const totalPendingValue = orders.reduce(
    (sum, po) => sum + Number(po.totalAmount || 0),
    0
  );

  return (
    <div className="approver-dashboard">
      <nav className="approver-navbar">
        <div className="approver-brand">
          <div className="approver-brand-icon">m</div>
          <div>
            <h2>mCaffeine</h2>
            <span>Purchase Order Manager</span>
          </div>
        </div>

        <div className="approver-user">
          <div>
            <strong>{user.username}</strong>
            <span>Purchase Order Approver</span>
          </div>

          <button onClick={onLogout}>Logout</button>
        </div>
      </nav>

      <main className="approver-content">
        <section className="approver-heading">
          <div>
            <p className="approver-eyebrow">APPROVER WORKSPACE</p>
            <h1>Pending Approvals</h1>
            <p>Review purchase orders submitted by creators.</p>
          </div>

          <button
            className="approver-refresh"
            onClick={fetchPendingOrders}
            disabled={loading}
          >
            {loading ? "Loading..." : "↻ Refresh"}
          </button>
        </section>

        <section className="approver-stats">
          <div className="approver-stat-card">
            <span>Pending Orders</span>
            <h2>{orders.length}</h2>
          </div>

          <div className="approver-stat-card">
            <span>Total Pending Value</span>
            <h2>{formatCurrency(totalPendingValue)}</h2>
          </div>
        </section>

        {error && <div className="approver-error">{error}</div>}

        <section className="pending-orders-section">
          <div className="pending-orders-heading">
            <div>
              <h2>Submitted Purchase Orders</h2>
              <p>These orders are waiting for your decision.</p>
            </div>
          </div>

          {loading ? (
            <div className="approver-empty">Loading pending orders...</div>
          ) : orders.length === 0 ? (
            <div className="approver-empty">
              <h3>No pending purchase orders</h3>
              <p>Newly submitted orders will appear here.</p>
            </div>
          ) : (
            <div className="pending-order-list">
              {orders.map((po) => (
                <article className="pending-order-card" key={po._id}>
                  <div className="pending-order-top">
                    <div>
                      <span className="pending-label">PURCHASE ORDER</span>
                      <h3>{po.poNumber}</h3>
                    </div>

                    <span className="pending-status">SUBMITTED</span>
                  </div>

                  <div className="pending-order-info">
                    <div>
                      <span>Vendor</span>
                      <strong>{po.vendor?.name || "—"}</strong>
                    </div>

                    <div>
                      <span>Created By</span>
                      <strong>
                        {po.createdBy?.username ||
                          po.createdBy?.name ||
                          "Creator"}
                      </strong>
                    </div>

                    <div>
                      <span>PO Date</span>
                      <strong>{formatDate(po.poDate)}</strong>
                    </div>

                    <div>
                      <span>Total Amount</span>
                      <strong>{formatCurrency(po.totalAmount)}</strong>
                    </div>
                  </div>
                  
                  {po.originalPdf?.publicId && (
  <button
    className="view-original-pdf-btn"
    onClick={() => handleViewPDF(po._id)}
  >
    View Original PDF
  </button>
)}

                  <details className="po-review-details">
                    <summary>View line items and details</summary>

                    <div className="review-table-wrapper">
                      <table className="review-table">
                        <thead>
                          <tr>
                            <th>SKU</th>
                            <th>Description</th>
                            <th>Quantity</th>
                            <th>Unit Price</th>
                            <th>Line Total</th>
                          </tr>
                        </thead>

                        <tbody>
                          {(po.lineItems || []).map((item, index) => (
                            <tr key={index}>
                              <td>{item.sku}</td>
                              <td>{item.description}</td>
                              <td>{item.quantity}</td>
                              <td>{formatCurrency(item.unitPrice)}</td>
                              <td>
                                {formatCurrency(
                                  item.lineTotal ??
                                    item.quantity * item.unitPrice
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <p className="vendor-details">
                      Vendor details: {po.vendor?.details || "Not provided"}
                    </p>
                  </details>

                  <div className="rejection-input">
                    <label htmlFor={`remarks-${po._id}`}>
                      Rejection remarks (required only when rejecting)
                    </label>

                    <textarea
                      id={`remarks-${po._id}`}
                      rows="2"
                      placeholder="Explain why this purchase order should be rejected..."
                      value={remarks[po._id] || ""}
                      onChange={(e) =>
                        setRemarks((previous) => ({
                          ...previous,
                          [po._id]: e.target.value,
                        }))
                      }
                    />
                  </div>

                  <div className="approver-actions">
                    <button
                      className="reject-po-btn"
                      onClick={() => handleReject(po._id)}
                      disabled={processingId === po._id}
                    >
                      Reject
                    </button>

                    <button
                      className="approve-po-btn"
                      onClick={() => handleApprove(po._id)}
                      disabled={processingId === po._id}
                    >
                      {processingId === po._id
                        ? "Processing..."
                        : "Approve"}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default ApproverDashboard;
