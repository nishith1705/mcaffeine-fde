
const mongoose = require("mongoose");

// Individual product/line item
const lineItemSchema = new mongoose.Schema(
    {
        sku: {
            type: String,
            trim: true
        },
        description: {
            type: String,
            required: true,
            trim: true
        },
        quantity: {
            type: Number,
            required: true,
            min: 0.01
        },
        unitPrice: {
            type: Number,
            required: true,
            min: 0
        },
        lineTotal: {
            type: Number,
            required: true,
            min: 0
        }
    }
);

// Audit history
const auditSchema = new mongoose.Schema(
    {
        action: {
            type: String,
            required: true
        },
        performedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        remarks: {
            type: String,
            default: ""
        },
        timestamp: {
            type: Date,
            default: Date.now
        }
    },
    { _id: false }
);

// Main Purchase Order schema
const purchaseOrderSchema = new mongoose.Schema(
    {
        poNumber: {
            type: String,
            required: true,
            unique: true,
            trim: true
        },

        poDate: {
            type: Date,
            required: true
        },

        vendor: {
            name: {
                type: String,
                required: true,
                trim: true
            },
            details: {
                type: String,
                default: ""
            }
        },

        lineItems: {
            type: [lineItemSchema],
            required: true,
            validate: {
                validator: items => items.length > 0,
                message: "At least one line item is required"
            }
        },

        totalAmount: {
            type: Number,
            required: true,
            min: 0
        },

        originalPdf: {
            fileName: {
                type: String,
                default: ""
            },
            publicId: {
                type: String,
                default: ""
            },
            resourceType: {
                type: String,
                default: "raw"
            },
            format: {
                type: String,
                default: "pdf"
            },
            deliveryType: {
                type: String,
                default: "authenticated"
            }
        },

        status: {
            type: String,
            enum: [
                "DRAFT",
                "SUBMITTED",
                "APPROVED",
                "REJECTED"
            ],
            default: "DRAFT"
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        approvalHistory: [auditSchema]
    },
    {
        timestamps: true
    }
);

const PurchaseOrder = mongoose.model(
    "PurchaseOrder",
    purchaseOrderSchema
);

module.exports = PurchaseOrder;
