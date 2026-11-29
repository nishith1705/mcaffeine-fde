const cloudinary = require("../config/cloudinary");
const PurchaseOrder = require("../models/PurchaseOrder");

// Create a new Purchase Order
const createPO = async (req, res) => {
    try {
        const {
            poNumber: suppliedPONumber,
            poDate,
            vendor,
            lineItems,
            originalPdf
        } = req.body;

        // Basic validation
        if (!poDate || !vendor?.name || !Array.isArray(lineItems) || lineItems.length === 0) {
            return res.status(400).json({
                message: "PO date, vendor name and line items are required"
            });
        }

        // Validate and calculate line item totals
        let totalAmount = 0;

        const processedItems = [];

        for (const item of lineItems) {
            const quantity = Number(item.quantity);
            const unitPrice = Number(item.unitPrice);

            if (
                !item.description ||
                !Number.isFinite(quantity) ||
                !Number.isFinite(unitPrice) ||
                quantity <= 0 ||
                unitPrice < 0
            ) {
                return res.status(400).json({
                    message: "Invalid line item details"
                });
            }

            const lineTotal = Math.round(
                quantity * unitPrice * 100
            ) / 100;

            totalAmount += lineTotal;

            processedItems.push({
                sku: item.sku || "",
                description: item.description,
                quantity,
                unitPrice,
                lineTotal
            });
        }

        totalAmount = Math.round(totalAmount * 100) / 100;

        // Use supplied PO number or generate one automatically
        const poNumber = suppliedPONumber?.trim() || `PO-${Date.now()}`;

        // Check for duplicate PO numbers
        const existingPO = await PurchaseOrder.findOne({ poNumber });

        if (existingPO) {
            return res.status(409).json({
            message: `Duplicate PO number: ${poNumber}. This purchase order already exists.`
            });
        }

        // Create the purchase order
        const purchaseOrder = await PurchaseOrder.create({
            poNumber,
            poDate,
            vendor: {
                name: vendor.name,
                details: vendor.details || ""
            },
            lineItems: processedItems,
            totalAmount,
            status: "DRAFT",

            originalPdf: originalPdf?.publicId
                ? {
                    fileName: originalPdf.fileName || "",
                    publicId: originalPdf.publicId,
                    resourceType: "raw",
                    format: "pdf",
                    deliveryType: "authenticated"
                }
                : undefined,
            // User ID obtained from verified JWT
            createdBy: req.user.userId,

            // Initial audit entry
            approvalHistory: [{
                action: "CREATED",
                performedBy: req.user.userId,
                remarks: "Purchase order created"
            }]
        });

        return res.status(201).json({
            message: "Purchase order created successfully",
            purchaseOrder
        });

    } catch (error) {
        console.error("Create PO error:", error.message);

        return res.status(500).json({
            message: "Failed to create purchase order"
        });
    }
};


const getMyOrders = async (req, res) => {
    try {
        const orders = await PurchaseOrder.find({
            createdBy: req.user.userId
        }).sort({ createdAt: -1 });

        return res.status(200).json({
            count: orders.length,
            orders
        });

    } catch (error) {
        console.error("Get my orders error:", error.message);

        return res.status(500).json({
            message: "Failed to retrieve purchase orders"
        });
    }
};


const getPendingOrders = async (req, res) => {
    try {
        const orders = await PurchaseOrder.find({
            status: "SUBMITTED"
        })
        .populate("createdBy", "username")
        .sort({ createdAt: -1 });

        return res.status(200).json({
            count: orders.length,
            orders
        });

    } catch (error) {
        console.error("Get pending orders error:", error.message);

        return res.status(500).json({
            message: "Failed to retrieve pending orders"
        });
    }
};

// Retrieve original PDF with permission checks
const getOriginalPdf = async (req, res) => {
    try {
        const { id } = req.params;

        const purchaseOrder = await PurchaseOrder.findById(id);

        if (!purchaseOrder) {
            return res.status(404).json({
                message: "Purchase order not found"
            });
        }

        const userId = req.user.userId;
        const roles = req.user.roles || [];

        const isCreator = roles.includes("CREATOR");
        const isApprover = roles.includes("APPROVER");

        // Creator can access only their own purchase orders.
        if (isCreator && purchaseOrder.createdBy.toString() === userId) {
            // Authorized
        }
        // Approver can access orders awaiting approval.
        else if (isApprover && purchaseOrder.status === "SUBMITTED") {
            // Authorized
        }
        else {
            return res.status(403).json({
                message: "You are not authorized to access this PDF"
            });
        }

        if (!purchaseOrder.originalPdf?.publicId) {
            return res.status(404).json({
                message: "No original PDF is attached to this purchase order"
            });
        }

        const downloadUrl = cloudinary.utils.private_download_url(
            purchaseOrder.originalPdf.publicId,
            "pdf",
            {
                resource_type: "raw",
                type: "authenticated",
                expires_at: Math.floor(Date.now() / 1000) + 300,
                attachment: false
            }
        );

        return res.status(200).json({
            success: true,
            url: downloadUrl,
            expiresIn: 300
        });

    } catch (error) {
        console.error("Get original PDF error:", error.message);

        return res.status(500).json({
            message: "Could not retrieve the original PDF"
        });
    }
};

const updatePO = async (req, res) => {
    try {
        const { id } = req.params;

        const { poDate, vendor, lineItems } = req.body;

        // 1. Find the requested PO
        const purchaseOrder = await PurchaseOrder.findById(id);

        if (!purchaseOrder) {
            return res.status(404).json({
                message: "Purchase order not found"
            });
        }

        // 2. Check ownership
        if (
            purchaseOrder.createdBy.toString() !==
            req.user.userId
        ) {
            return res.status(403).json({
                message: "You cannot edit another user's purchase order"
            });
        }

        // 3. Check whether PO is editable
        if (!["DRAFT", "REJECTED"].includes(purchaseOrder.status)) {
            return res.status(400).json({
                message: "Only draft or rejected POs can be edited"
            });
        }

        // 4. Validate incoming data
        if (
            !poDate ||
            !vendor?.name ||
            !Array.isArray(lineItems) ||
            lineItems.length === 0
        ) {
            return res.status(400).json({
                message: "PO date, vendor name and line items are required"
            });
        }

        const parsedDate = new Date(poDate);

        if (Number.isNaN(parsedDate.getTime())) {
            return res.status(400).json({
                message: "Invalid PO date"
            });
        }

        // 5. Recalculate line-item totals
        let totalAmount = 0;
        const processedItems = [];

        for (const item of lineItems) {
            const quantity = Number(item.quantity);
            const unitPrice = Number(item.unitPrice);

            if (
                !item.description ||
                !Number.isFinite(quantity) ||
                !Number.isFinite(unitPrice) ||
                quantity <= 0 ||
                unitPrice < 0
            ) {
                return res.status(400).json({
                    message: "Invalid line item details"
                });
            }

            const lineTotal = Math.round(
                quantity * unitPrice * 100
            ) / 100;

            totalAmount += lineTotal;

            processedItems.push({
                sku: item.sku || "",
                description: item.description,
                quantity,
                unitPrice,
                lineTotal
            });
        }

        totalAmount = Math.round(totalAmount * 100) / 100;

        // 6. Update editable fields
        purchaseOrder.poDate = parsedDate;
        purchaseOrder.vendor = {
            name: vendor.name,
            details: vendor.details || ""
        };
        purchaseOrder.lineItems = processedItems;
        purchaseOrder.totalAmount = totalAmount;

        // 7. Record the edit in audit history
        purchaseOrder.approvalHistory.push({
            action: "EDITED",
            performedBy: req.user.userId,
            remarks: "Purchase order details updated"
        });

        // 8. Save changes
        await purchaseOrder.save();

        return res.status(200).json({
            message: "Purchase order updated successfully",
            purchaseOrder
        });

    } catch (error) {
        console.error("Update PO error:", error.message);

        return res.status(500).json({
            message: "Failed to update purchase order"
        });
    }
};


const submitPO = async (req, res) => {
    try {
        const { id } = req.params;

        // Find PO
        const purchaseOrder = await PurchaseOrder.findById(id);

        if (!purchaseOrder) {
            return res.status(404).json({
                message: "Purchase order not found"
            });
        }

        // Check ownership
        if (
            purchaseOrder.createdBy.toString() !==
            req.user.userId
        ) {
            return res.status(403).json({
                message: "You cannot submit another user's PO"
            });
        }

        // Check status
        if (!["DRAFT", "REJECTED"].includes(purchaseOrder.status)) {
            return res.status(400).json({
                message: "Only draft or rejected POs can be submitted"
            });
        }

        // Change status
        purchaseOrder.status = "SUBMITTED";

        // Add audit entry
        purchaseOrder.approvalHistory.push({
            action: "SUBMITTED",
            performedBy: req.user.userId,
            remarks: "Purchase order submitted for approval"
        });

        await purchaseOrder.save();

        return res.status(200).json({
            message: "Purchase order submitted successfully",
            purchaseOrder
        });

    } catch (error) {
        console.error("Submit PO error:", error.message);

        return res.status(500).json({
            message: "Failed to submit purchase order"
        });
    }
};

// Approve a purchase order
const approvePO = async (req, res) => {
    try {
        const purchaseOrder = await PurchaseOrder.findById(req.params.id);

        if (!purchaseOrder) {
            return res.status(404).json({ message: "Purchase order not found" });
        }

        // Prevent users from approving their own orders
        if (purchaseOrder.createdBy.toString() === req.user.userId) {
            return res.status(403).json({
                message: "You cannot approve your own purchase order"
            });
        }

        if (purchaseOrder.status !== "SUBMITTED") {
            return res.status(400).json({
                message: "Only submitted orders can be approved"
            });
        }

        purchaseOrder.status = "APPROVED";

        purchaseOrder.approvalHistory.push({
            action: "APPROVED",
            performedBy: req.user.userId,
            remarks: "Purchase order approved"
        });

        await purchaseOrder.save();

        res.status(200).json({
            message: "Purchase order approved successfully",
            purchaseOrder
        });

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};


// Reject a purchase order
const rejectPO = async (req, res) => {
    try {
        const { remarks } = req.body;

        if (!remarks || !remarks.trim()) {
            return res.status(400).json({
                message: "Rejection reason is required"
            });
        }

        const purchaseOrder = await PurchaseOrder.findById(req.params.id);

        if (!purchaseOrder) {
            return res.status(404).json({ message: "Purchase order not found" });
        }

        if (purchaseOrder.createdBy.toString() === req.user.userId) {
            return res.status(403).json({
                message: "You cannot reject your own purchase order"
            });
        }

        if (purchaseOrder.status !== "SUBMITTED") {
            return res.status(400).json({
                message: "Only submitted orders can be rejected"
            });
        }

        purchaseOrder.status = "REJECTED";

        purchaseOrder.approvalHistory.push({
            action: "REJECTED",
            performedBy: req.user.userId,
            remarks: remarks.trim()
        });

        await purchaseOrder.save();

        res.status(200).json({
            message: "Purchase order rejected successfully",
            purchaseOrder
        });

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    createPO,
    getMyOrders,
    getPendingOrders,
    getOriginalPdf,
    updatePO,
    submitPO,
    approvePO,
    rejectPO
};
