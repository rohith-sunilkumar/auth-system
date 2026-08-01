/**
 * Standard Success Response Format
 */
export const sendSuccess = (res, { statusCode = 200, message, accessToken, user, data = {} }) => {
  const response = {
    success: true,
    ...(message && { message }),
    ...(accessToken && { accessToken }),
    ...(user && { user }),
    ...data,
  };
  return res.status(statusCode).json(response);
};

/**
 * Standard Error Response Format
 */
export const sendError = (res, { statusCode = 500, message = 'An error occurred', errors = null }) => {
  const response = {
    success: false,
    message,
    ...(errors && { errors }),
  };
  return res.status(statusCode).json(response);
};
