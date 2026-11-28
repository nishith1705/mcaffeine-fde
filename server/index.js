require("dotenv").config();

const cors = require("cors");
const poRoutes = require("./routes/poRoutes");
const { protect } = require("./middleware/authMiddleware");
const authRoutes = require("./routes/authRoutes");
const express = require("express");
const connectDB = require("./config/db");

const app = express();

app.use(cors({
  origin: [
    "http://localhost:5173",
    process.env.CLIENT_URL
  ].filter(Boolean)
}));


//const PORT = 5000;
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/pos", poRoutes);

app.get("/health", (req, res)=>{
    res.status(200).json({
        status: "OK",
        message: "Server is running"
    });
});

const startServer = async ()=>{
    await connectDB();
    const PORT = process.env.PORT || 5000;

    app.listen(PORT, ()=>{
        console.log(`App is running on port ${PORT}`);
    });
}

app.get("/api/auth/me", protect, (req, res) => {
    res.status(200).json({
        message: "Authenticated successfully",
        user: req.user
    });
});

const { authorizeRoles } =
    require("./middleware/authMiddleware");

app.get(
    "/api/auth/approver-test",
    protect,
    authorizeRoles("APPROVER"),
    (req, res) => {
        res.json({
            message: "Welcome, Approver!",
            user: req.user.username
        });
    }
);

startServer();