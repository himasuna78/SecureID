require("dotenv").config();

const path = require("path");
const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const session = require("express-session");

const connectDB = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");

const {
  requireRegistrationStep,
  requireLoginStep,
  requireAuthenticated,
} = require("./middleware/flowGuard");

const app = express();

// =====================================
// DATABASE
// =====================================

connectDB();

// =====================================
// SECURITY HEADERS
// =====================================

app.use(
  helmet({
    contentSecurityPolicy: false,
  }),
);

// =====================================
// AUTH RATE LIMITING
// =====================================

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,

  // 50 authentication requests per 15 minutes
  max: 50,

  standardHeaders: true,
  legacyHeaders: false,

  message: {
    success: false,
    message: "Too many authentication attempts. Please try again later.",
  },
});

// =====================================
// BODY PARSER
// =====================================

app.use(express.json());

app.use(
  express.urlencoded({
    extended: true,
  }),
);

// =====================================
// SESSION
// =====================================

app.use(
  session({
    secret: process.env.SESSION_SECRET,

    resave: false,

    saveUninitialized: false,

    cookie: {
      httpOnly: true,

      sameSite: "lax",

      secure: process.env.NODE_ENV === "production",

      maxAge: 24 * 60 * 60 * 1000,
    },
  }),
);

// =====================================
// STATIC ASSETS
// =====================================
// Only CSS/JS/assets are exposed. HTML pages are routed below so
// authentication flow guards cannot be bypassed by direct URLs.
app.use("/css", express.static(path.join(__dirname, "public", "css")));
app.use("/js", express.static(path.join(__dirname, "public", "js")));
app.use("/images", express.static(path.join(__dirname, "public", "images")));

// =====================================
// HOME / REGISTRATION START
// =====================================

function registrationStart(req, res) {
  if (req.session?.authenticated && req.session?.userId) {
    return res.redirect("/profile.html");
  }

  if (req.session?.registrationPending && req.session?.registrationStep) {
    const stepRoutes = {
      emailOtp: "/email-otp.html",
      smsOtp: "/mobile-otp.html",
      mfaSetup: "/mfa-setup.html",
    };

    const route = stepRoutes[req.session.registrationStep];
    if (route) return res.redirect(route);
  }

  return res.sendFile(path.join(__dirname, "public", "register.html"));
}

app.get("/", registrationStart);

// =====================================
// REGISTRATION PAGES
// =====================================

// Registration page
app.get("/register.html", registrationStart);

// Email verification
app.get("/email-otp.html", requireRegistrationStep("emailOtp"), (req, res) => {
  res.sendFile(path.join(__dirname, "public", "email-otp.html"));
});

// SMS verification
app.get("/mobile-otp.html", requireRegistrationStep("smsOtp"), (req, res) => {
  res.sendFile(path.join(__dirname, "public", "mobile-otp.html"));
});

// MFA setup
app.get("/mfa-setup.html", requireRegistrationStep("mfaSetup"), (req, res) => {
  res.sendFile(path.join(__dirname, "public", "mfa-setup.html"));
});

// =====================================
// REGISTRATION SUCCESS
// =====================================

app.get("/success.html", (req, res) => {
  if (!req.session?.registrationComplete) {
    return res.redirect("/");
  }

  // Consume the one-time completion screen so it cannot be revisited.
  delete req.session.registrationComplete;

  return req.session.save((err) => {
    if (err) {
      console.error("Registration completion session error:", err);
      return res.status(500).send("Unable to open registration completion page.");
    }

    return res.sendFile(path.join(__dirname, "public", "success.html"));
  });
});

// =====================================
// LOGIN PAGES
// =====================================

// Login page
function loginStart(req, res) {
  if (req.session?.authenticated && req.session?.userId) {
    return res.redirect("/profile.html");
  }

  // Registration must finish before login can begin.
  if (req.session?.registrationPending && req.session?.registrationStep) {
    return registrationStart(req, res);
  }

  if (req.session?.mfaPending && req.session?.loginStep) {
    const loginRoutes = {
      chooseMethod: "/choose-method.html",
      emailOtp: "/login-email-otp.html",
      smsOtp: "/login-sms-otp.html",
      authenticator: "/login-authenticator-otp.html",
    };

    const route = loginRoutes[req.session.loginStep];
    if (route) return res.redirect(route);
  }

  return res.sendFile(path.join(__dirname, "public", "login.html"));
}

app.get("/login.html", loginStart);

// Choose verification method
app.get("/choose-method.html", requireLoginStep(["chooseMethod", "emailOtp", "smsOtp", "authenticator"]), (req, res) => {
  res.sendFile(path.join(__dirname, "public", "choose-method.html"));
});

// Login Email OTP
app.get("/login-email-otp.html", requireLoginStep("emailOtp"), (req, res) => {
  res.sendFile(path.join(__dirname, "public", "login-email-otp.html"));
});

// Login SMS OTP
app.get("/login-sms-otp.html", requireLoginStep("smsOtp"), (req, res) => {
  res.sendFile(path.join(__dirname, "public", "login-sms-otp.html"));
});

// Login Authenticator OTP
app.get(
  "/login-authenticator-otp.html",
  requireLoginStep("authenticator"),
  (req, res) => {
    res.sendFile(
      path.join(__dirname, "public", "login-authenticator-otp.html"),
    );
  },
);

// =====================================
// AUTHENTICATED PAGES
// =====================================

app.get("/profile.html", requireAuthenticated, (req, res) => {
  res.sendFile(path.join(__dirname, "public", "profile.html"));
});

// =====================================
// API ROUTES
// =====================================

app.use("/api", authLimiter, authRoutes);

app.use("/api", userRoutes);

// =====================================
// HEALTH CHECK
// =====================================

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "IAM Authentication API is running",
  });
});

// =====================================
// 404
// =====================================

app.use((req, res) => {
  res.status(404).send("Page not found");
});

// =====================================
// SERVER
// =====================================

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
