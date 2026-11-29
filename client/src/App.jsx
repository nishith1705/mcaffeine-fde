const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
import { useState } from "react";
import "./App.css";
import CreatorDashboard from "./CreatorDashboard";
import ApproverDashboard from "./ApproverDashboard";

function App() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem("user");
    return savedUser ? JSON.parse(savedUser) : null;
  });

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Login failed");
      }

      // Save the JWT token and user details
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));

      setUser(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    setUsername("");
    setPassword("");
  };

  // Show dashboard after successful login
  if (user) {
  // Users with both roles currently get the creator dashboard.
  if (user.roles?.includes("CREATOR")) {
    return (
      <CreatorDashboard
        user={user}
        onLogout={handleLogout}
      />
    );
  }

  if (user.roles?.includes("APPROVER")) {
    return (
      <ApproverDashboard
        user={user}
        onLogout={handleLogout}
      />
    );
  }
}

  // Login screen
  return (
    <div className="login-page">
      <div className="login-card">
        <div className="brand">
          <div className="brand-icon">m</div>
          <h2>mCaffeine</h2>
        </div>

        <p className="eyebrow">PURCHASE ORDER MANAGEMENT</p>
        <h1>Welcome back</h1>
        <p className="subtitle">
          Sign in to manage your purchase orders.
        </p>

        <form onSubmit={handleLogin}>
          <label htmlFor="username">Username</label>
          <input
            id="username"
            type="text"
            placeholder="Enter your username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />

          <div className="password-input-wrapper">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
            type = "button"
            className="password-toggle"
            onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          {/* <label htmlFor="password">Password</label>
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button
           type = "button"
           className="password-toggle"
           onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword ? "Hide" : "Show"}
          </button> */}

          {error && <div className="error-message">{error}</div>}

          <button type="submit" disabled={loading}>
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p className="login-footer">
          Secure purchase order management system
        </p>
      </div>
    </div>
  );
}

export default App;
