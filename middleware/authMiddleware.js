const authMiddleware = (req, res, next) => {
  if (!req.session || !req.session.authenticated || !req.session.userId) {
    return res.status(401).json({
      success: false,
      message: "Authentication required",
    });
  }

  req.userId = req.session.userId;

  next();
};

module.exports = authMiddleware;
