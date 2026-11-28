
import { useState } from "react";
import "./CreatePO.css";

function CreatePO({ onBack, onCreated, existingPO = null }) {
  const [poDate, setPoDate] = useState(
  existingPO
    ? new Date(existingPO.poDate).toISOString().split("T")[0]
    : new Date().toISOString().split("T")[0]
);

const [vendorName, setVendorName] = useState(
  existingPO?.vendor?.name || ""
);

const [vendorDetails, setVendorDetails] = useState(
  existingPO?.vendor?.details || ""
);

const [lineItems, setLineItems] = useState(
  existingPO?.lineItems?.map((item) => ({
    sku: item.sku,
    description: item.description,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
  })) || [
    {
      sku: "",
      description: "",
      quantity: 1,
      unitPrice: 0,
    },
  ]
);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Add a new line item
  const addLineItem = () => {
    setLineItems([
      ...lineItems,
      {
        sku: "",
        description: "",
        quantity: 1,
        unitPrice: 0,
      },
    ]);
  };

  // Remove a line item
  const removeLineItem = (index) => {
    if (lineItems.length === 1) return;

    setLineItems(lineItems.filter((_, i) => i !== index));
  };

  // Update a line item field
  const updateLineItem = (index, field, value) => {
    const updatedItems = [...lineItems];

    updatedItems[index] = {
      ...updatedItems[index],
      [field]: value,
    };

    setLineItems(updatedItems);
  };

  // Calculate grand total for display
  const grandTotal = lineItems.reduce((total, item) => {
    return total + Number(item.quantity || 0) * Number(item.unitPrice || 0);
  }, 0);

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(amount);
  };

  // Create PO, optionally followed by submission
  
const handleCreatePO = async (shouldSubmit) => {
  setError("");

  if (!vendorName.trim()) {
    setError("Please enter the vendor name.");
    return;
  }

  if (!poDate) {
    setError("Please select the PO date.");
    return;
  }

  const validItems = lineItems.every(
    (item) =>
      item.sku.trim() &&
      item.description.trim() &&
      Number(item.quantity) > 0 &&
      Number(item.unitPrice) >= 0
  );

  if (!validItems) {
    setError(
      "Please complete every line item. Quantity must be greater than zero."
    );
    return;
  }

  try {
    setLoading(true);

    const token = localStorage.getItem("token");

    const poPayload = {
      poDate,
      vendor: {
        name: vendorName.trim(),
        details: vendorDetails.trim(),
      },
      lineItems: lineItems.map((item) => ({
        sku: item.sku.trim(),
        description: item.description.trim(),
        quantity: Number(item.quantity),
        unitPrice: Number(item.unitPrice),
      })),
    };

    // Choose POST for creation and PUT for editing
    const url = existingPO
      ? `http://localhost:5000/api/pos/${existingPO._id}`
      : "http://localhost:5000/api/pos";

    const response = await fetch(url, {
      method: existingPO ? "PUT" : "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(poPayload),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Could not save purchase order.");
    }

    // If requested, submit the PO after saving it
    if (shouldSubmit) {
      const poId = existingPO ? existingPO._id : data.purchaseOrder._id;

      const submitResponse = await fetch(
        `http://localhost:5000/api/pos/${poId}/submit`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const submitData = await submitResponse.json();

      if (!submitResponse.ok) {
        throw new Error(
          submitData.message ||
            "PO was saved, but submission failed. You can submit it again from the dashboard."
        );
      }
    }

    const message = existingPO
      ? shouldSubmit
        ? "Purchase order updated and submitted successfully!"
        : "Purchase order updated successfully!"
      : shouldSubmit
        ? "Purchase order created and submitted successfully!"
        : "Purchase order saved as draft successfully!";

    alert(message);

    if (onCreated) {
      onCreated();
    }
  } catch (err) {
    setError(err.message);
  } finally {
    setLoading(false);
  }
};


  return (
    <div className="create-po-page">
      <nav className="create-po-navbar">
        <div className="create-po-brand">
          <div className="create-po-brand-icon">m</div>
          <div>
            <h2>mCaffeine</h2>
            <span>Purchase Order Manager</span>
          </div>
        </div>

        <button className="create-po-back" onClick={onBack}>
          ← Back to Dashboard
        </button>
      </nav>

      <main className="create-po-content">
        <div className="create-po-heading">
          <p className="create-po-eyebrow">CREATOR WORKSPACE</p>
          <h1>{existingPO ? "Edit Purchase Order" : "Create Purchase Order"}</h1>

<p>
  {existingPO
    ? "Update the vendor information and line items."
    : "Enter vendor information and add the items required."}
</p>
        </div>

        {error && (
          <div className="create-po-error">
            {error}
          </div>
        )}

        <section className="po-form-section">
          <h2>Purchase Order Information</h2>

          <div className="po-form-grid">
            <div className="po-field">
              <label>PO Date</label>
              <input
                type="date"
                value={poDate}
                onChange={(e) => setPoDate(e.target.value)}
                required
              />
            </div>
          </div>
        </section>

        <section className="po-form-section">
          <h2>Vendor Details</h2>

          <div className="po-form-grid">
            <div className="po-field">
              <label>Vendor Name *</label>
              <input
                type="text"
                placeholder="Enter vendor name"
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
              />
            </div>

            <div className="po-field">
              <label>Vendor Details</label>
              <input
                type="text"
                placeholder="Address or contact details"
                value={vendorDetails}
                onChange={(e) => setVendorDetails(e.target.value)}
              />
            </div>
          </div>
        </section>

        <section className="po-form-section">
          <div className="line-items-heading">
            <div>
              <h2>Line Items</h2>
              <p>Add the products or services in this purchase order.</p>
            </div>

            <button
              type="button"
              className="add-item-btn"
              onClick={addLineItem}
            >
              + Add Item
            </button>
          </div>

          <div className="line-items-list">
            {lineItems.map((item, index) => (
              <div className="line-item-card" key={index}>
                <div className="line-item-title">
                  <h3>Item {index + 1}</h3>

                  <button
                    type="button"
                    className="remove-item-btn"
                    onClick={() => removeLineItem(index)}
                    disabled={lineItems.length === 1}
                  >
                    Remove
                  </button>
                </div>

                <div className="po-form-grid">
                  <div className="po-field">
                    <label>SKU *</label>
                    <input
                      type="text"
                      placeholder="e.g. LAP001"
                      value={item.sku}
                      onChange={(e) =>
                        updateLineItem(index, "sku", e.target.value)
                      }
                    />
                  </div>

                  <div className="po-field">
                    <label>Description *</label>
                    <input
                      type="text"
                      placeholder="Item description"
                      value={item.description}
                      onChange={(e) =>
                        updateLineItem(index, "description", e.target.value)
                      }
                    />
                  </div>

                  <div className="po-field">
                    <label>Quantity *</label>
                    <input
                      type="number"
                      min="1"
                      value={item.quantity}
                      onChange={(e) =>
                        updateLineItem(index, "quantity", e.target.value)
                      }
                    />
                  </div>

                  <div className="po-field">
                    <label>Unit Price (₹) *</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.unitPrice}
                      onChange={(e) =>
                        updateLineItem(index, "unitPrice", e.target.value)
                      }
                    />
                  </div>
                </div>

                <div className="line-item-total">
                  Item Total:{" "}
                  <strong>
                    {formatCurrency(
                      Number(item.quantity || 0) *
                        Number(item.unitPrice || 0)
                    )}
                  </strong>
                </div>
              </div>
            ))}
          </div>

          <div className="grand-total">
            <span>Grand Total</span>
            <strong>{formatCurrency(grandTotal)}</strong>
          </div>
        </section>

        <div className="create-po-actions">
  <button
    type="button"
    className="save-draft-btn"
    onClick={() => handleCreatePO(false)}
    disabled={loading}
  >
    {loading
      ? "Processing..."
      : existingPO
        ? "Save Changes"
        : "Save as Draft"}
  </button>

  <button
    type="button"
    className="submit-po-btn"
    onClick={() => handleCreatePO(true)}
    disabled={loading}
  >
    {loading
      ? "Processing..."
      : existingPO
        ? "Update & Submit"
        : "Submit for Approval"}
  </button>
</div>

        <p className="create-po-note">
          The final purchase order amount is calculated and validated by the
          server.
        </p>
      </main>
    </div>
  );
}

export default CreatePO;
