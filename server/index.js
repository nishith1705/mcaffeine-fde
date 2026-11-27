require("dotenv").config();

const express = require("express");
const connectDB = require("./config/db");
const app = express();

//const PORT = 5000;
app.use(express.json());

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
startServer();