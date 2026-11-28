
const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// Login controller
const login = async (req, res) => {
    try {
        const { username, password } = req.body;

        // Check whether credentials were provided
        if (!username || !password) {
            return res.status(400).json({
                message: "Username and password are required"
            });
        }

        // Find user in MongoDB
        const user = await User.findOne({
            username: username.toLowerCase().trim()
        });

        // Check whether user exists
        if (!user) {
            return res.status(401).json({
                message: "Invalid username or password"
            });
        }

        // Verify password using bcrypt
        const isPasswordValid = await bcrypt.compare(
            password,
            user.passwordHash
        );

        if (!isPasswordValid) {
            return res.status(401).json({
                message: "Invalid username or password"
            });
        }

        // Generate JWT
        const token = jwt.sign(
            {
                userId: user._id,
                username: user.username,
                roles: user.roles
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "1d"
            }
        );

        // Send successful response
        return res.status(200).json({
            message: "Login successful",
            token,
            user: {
                id: user._id,
                username: user.username,
                roles: user.roles
            }
        });

    } catch (error) {
        console.error("Login error:", error.message);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
};

module.exports = { login };
