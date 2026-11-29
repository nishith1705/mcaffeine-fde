const multer = require("multer");
const { extractPDF } = require("../controllers/pdfController");

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024
    },
    fileFilter: (req, file, cb) => {
        if (file.mimetype !== "application/pdf") {
            return cb(new Error("Only PDF files are allowed"));
        }
        cb(null, true);
    }
});

const express = require("express");
const router = express.Router();

const { protect, authorizeRoles } =
    require("../middleware/authMiddleware");

const { createPO, getMyOrders, getPendingOrders, getOriginalPdf, updatePO, submitPO, approvePO, rejectPO } =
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

// Retrieve original PDF
router.get(
    "/:id/pdf",
    protect,
    authorizeRoles("CREATOR", "APPROVER"),
    getOriginalPdf
);

router.post(
    "/extract-pdf",
    protect,
    authorizeRoles("CREATOR"),
    upload.single("pdf"),
    extractPDF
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
