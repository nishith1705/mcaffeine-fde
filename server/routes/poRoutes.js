
const express = require("express");
const router = express.Router();

const { protect, authorizeRoles } =
    require("../middleware/authMiddleware");

const { createPO, getMyOrders, getPendingOrders, updatePO, submitPO, approvePO, rejectPO } =
    require("../controllers/poController");

// Create a Purchase Order
router.post(
    "/",
    protect,
    authorizeRoles("CREATOR"),
    createPO
);

// Creator: View own POs
router.get(
    "/my-orders",
    protect,
    authorizeRoles("CREATOR"),
    getMyOrders
);

// Approver: View pending POs
router.get(
    "/pending",
    protect,
    authorizeRoles("APPROVER"),
    getPendingOrders
);

// Creator: Edit an existing PO
router.put(
    "/:id",
    protect,
    authorizeRoles("CREATOR"),
    updatePO
);

router.post(
    "/:id/submit",
    protect,
    authorizeRoles("CREATOR"),
    submitPO
);

router.post(
    "/:id/approve",
    protect,
    authorizeRoles("APPROVER"),
    approvePO
);

router.post(
    "/:id/reject",
    protect,
    authorizeRoles("APPROVER"),
    rejectPO
);

module.exports = router;
