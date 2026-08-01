/**
 * 404 Not Found Handler Middleware
 */
const notFoundHandler = (req, res, next) => {
  res.status(404).json({
    success: false,
    message: `Cannot ${req.method} ${req.originalUrl} - Resource Not Found`,
  });
};

export default notFoundHandler;
