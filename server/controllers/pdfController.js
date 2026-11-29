const cloudinary = require("../config/cloudinary");
const { Readable } = require("stream");
const pdfParse = require("pdf-parse");
const PurchaseOrder = require("../models/PurchaseOrder");

const uploadPDFToCloudinary = (file) => {
    return new Promise((resolve, reject) => {
        const safeFileName = file.originalname
            .replace(/[^a-zA-Z0-9.-]/g, "_")
            .replace(/\.pdf$/i, "");

        const publicId = `purchase-orders/${Date.now()}-${safeFileName}.pdf`;

        const uploadStream = cloudinary.uploader.upload_stream(
            {
                resource_type: "raw",
                type: "authenticated",
                public_id: publicId
            },
            (error, result) => {
                if (error) return reject(error);

                resolve({
                    fileName: file.originalname,
                    publicId: result.public_id,
                    resourceType: result.resource_type,
                    format: "pdf",
                    deliveryType: result.type
                });
            }
        );

        Readable.from(file.buffer).pipe(uploadStream);
    });
};

// Convert Indian/US formatted currency strings into numbers.
// Examples: "₹2,54,200.00", "INR 60,000.00", "120.00"
const parseAmount = (value) => {
    if (!value) return NaN;

    const cleaned = value
        .replace(/₹|INR/gi, "")
        .replace(/,/g, "")
        .trim();

    return Number(cleaned);
};

// Parse dates such as 15-11-2026, 20.11.2026,
// and 15 Nov 2026.
const parsePODate = (value) => {
    if (!value) return null;

    const cleaned = value.trim();

    let match = cleaned.match(/^(\d{1,2})[-./](\d{1,2})[-./](\d{4})$/);

    if (match) {
        const [, day, month, year] = match;
        return new Date(Number(year), Number(month) - 1, Number(day));
    }

    const parsed = new Date(cleaned);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const extractPDF = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                message: "Please upload a PDF file"
            });
        }

        // Check the actual PDF file signature.
        if (req.file.buffer.subarray(0, 5).toString() !== "%PDF-") {
            return res.status(400).json({
                message: "Invalid PDF file"
            });
        }

        const originalPdf = await uploadPDFToCloudinary(req.file);

        const parsedPDF = await pdfParse(req.file.buffer);
//         console.log("========== EXTRACTED PDF TEXT ==========");
// console.log(parsedPDF.text);
// console.log("========== END PDF TEXT ==========");

        const text = parsedPDF.text || "";

        // Garbled or scanned PDF fallback.
        if (text.replace(/\s/g, "").length < 30) {
            return res.status(200).json({
                success: true,
                readable: false,
                extractionMethod: "MANUAL",
                fileName: req.file.originalname,
                originalPdf,
                message: "Could not read text from this PDF. Please enter the PO details manually.",
                extractedData: null,
                warnings: ["PDF text is missing or unreadable"]
            });
        }

        const lines = text
            .split(/\r?\n/)
            .map(line => line.trim())
            .filter(Boolean);

        // Extract PO number.
        
const poNumberMatch = text.match(
    /(?:PO\s*Number|P\.?\s*O\.?\s*#)\s*:\s*(PO-\d{4}-\d{3})/i
);

const poDateMatch = text.match(
    /(?:PO\s*Date|Date)\s*:\s*(\d{1,2}(?:[-./]\d{1,2}[-./]\d{4}|\s+[A-Za-z]{3,9}\s+\d{4}))/i
);

const vendorMatch = text.match(
    /Vendor\s*:\s*([^\r\n]+)/i
);

const totalMatch = text.match(
    /PO\s*TOTAL\s*:\s*(?:₹|INR)?\s*([\d,]+(?:\.\d{1,2})?)/i
);

const poNumber = poNumberMatch ? poNumberMatch[1].trim() : "";
const poDate = poDateMatch ? parsePODate(poDateMatch[1]) : null;
const vendorName = vendorMatch ? vendorMatch[1].trim() : "";
const printedTotal = totalMatch ? parseAmount(totalMatch[1]) : null;

// Detect PDFs that contain text but no usable PO information.
// const hasUsableData =
//     Boolean(poNumber) ||
//     Boolean(poDate) ||
//     Boolean(vendorName) ||
//     lineItems.length > 0 ||
//     printedTotal !== null;

// if (!hasUsableData) {
//     return res.status(200).json({
//         success: true,
//         readable: false,
//         extractionMethod: "MANUAL",
//         fileName: req.file.originalname,
//         message: "PDF text is unreadable. Please enter the PO details manually.",
//         extractedData: null,
//         warnings: [
//             "Could not extract usable purchase order information"
//         ]
//     });
// }

// Extract line items from individual PDF text lines.
const lineItems = [];

const pdfLines = text
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);

const itemPattern =
    /^([A-Z]{2,5}-\d{3})(.*?)(\d+(?:\.\d+)?)\s*(?:₹|INR)\s*([\d,]+\.\d{2})\s*(?:₹|INR)\s*([\d,]+\.\d{2})$/i;

for (let i = 0; i < pdfLines.length; i++) {
    const match = pdfLines[i].match(itemPattern);

    if (!match) continue;

    const sku = match[1];
    const descriptionAndQuantity = match[2].trim();
    const quantity = Number(match[3]);
    const unitPrice = parseAmount(match[4]);
    const lineTotal = parseAmount(match[5]);

    // Preserve the complete description, including sizes like 200ml.
let description = descriptionAndQuantity;

    // Include a continued description from the next line.
    const nextLine = pdfLines[i + 1];

    if (
        nextLine &&
        /^(and|with|for|of)\b/i.test(nextLine)
    ) {
        description += " " + nextLine;
        i++;
    }

    if (
        description &&
        Number.isFinite(quantity) &&
        Number.isFinite(unitPrice) &&
        Number.isFinite(lineTotal)
    ) {
        lineItems.push({
            sku,
            description,
            quantity,
            unitPrice,
            lineTotal
        });
    }
}

const hasUsableData =
    Boolean(poNumber) ||
    Boolean(poDate) ||
    Boolean(vendorName) ||
    lineItems.length > 0 ||
    printedTotal !== null;

if (!hasUsableData) {
    return res.status(200).json({
        success: true,
        readable: false,
        extractionMethod: "MANUAL",
        fileName: req.file.originalname,
        originalPdf,
        message: "PDF text is unreadable. Please enter the PO details manually.",
        extractedData: null,
        warnings: [
            "Could not extract usable purchase order information"
        ]
    });
}


        const calculatedTotal = Math.round(
            lineItems.reduce((sum, item) => sum + item.lineTotal, 0) * 100
        ) / 100;

        const warnings = [];

        if (!poNumber) warnings.push("PO number could not be extracted");
        if (!poDate) warnings.push("PO date could not be extracted");
        if (!vendorName) warnings.push("Vendor name could not be extracted");
        if (lineItems.length === 0) warnings.push("No line items could be extracted");
        if (printedTotal === null) warnings.push("Printed PO total could not be extracted");

        const totalMatches =
            printedTotal !== null &&
            lineItems.length > 0 &&
            Math.abs(printedTotal - calculatedTotal) < 0.01;

        if (printedTotal !== null && !totalMatches) {
            warnings.push(
                `Total mismatch: printed total is ${printedTotal}, but calculated total is ${calculatedTotal}`
            );
        }

        // Check whether this PO number already exists.
        let duplicate = false;

        if (poNumber) {
            duplicate = Boolean(
                await PurchaseOrder.exists({ poNumber })
            );

            if (duplicate) {
                warnings.push(`Duplicate PO number: ${poNumber}`);
            }
        }

        return res.status(200).json({
            success: true,
            readable: true,
            extractionMethod: "TEXT",
            fileName: req.file.originalname, originalPdf,
            extractedData: {
                poNumber,
                poDate,
                vendor: {
                    name: vendorName,
                    details: ""
                },
                lineItems,
                printedTotal,
                calculatedTotal
            },
            validation: {
                totalMatches,
                duplicate
            },
            warnings
        });

    } catch (error) {
        console.error("PDF extraction error:", error);

        return res.status(500).json({
            message: "Failed to extract PDF. Please enter the details manually."
        });
    }
};

module.exports = { extractPDF };
