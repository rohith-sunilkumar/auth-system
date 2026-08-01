import AuthService from '../services/auth.service.js';
import { getRefreshCookieOptions, getClearCookieOptions } from '../helpers/cookie.helper.js';
import { sendSuccess } from '../helpers/response.helper.js';

/**
 * Controller: Register User
 */
export const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    const user = await AuthService.registerUser({ name, email, password });

    return sendSuccess(res, {
      statusCode: 201,
      message: 'User registered successfully',
      user,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Controller: Login User
 */
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const userAgent = req.headers['user-agent'];
    const ipAddress = req.ip || req.connection.remoteAddress;

    const { accessToken, refreshToken, user } = await AuthService.loginUser({
      email,
      password,
      userAgent,
      ipAddress,
    });

    // Set Refresh Token in HttpOnly cookie
    res.cookie('refreshToken', refreshToken, getRefreshCookieOptions());

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Login Successful',
      accessToken,
      user,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Controller: Refresh Access Token
 */
export const refresh = async (req, res, next) => {
  try {
    const refreshTokenString = req.cookies.refreshToken;
    const userAgent = req.headers['user-agent'];
    const ipAddress = req.ip || req.connection.remoteAddress;

    const { newAccessToken, newRefreshToken, user } = await AuthService.refreshToken({
      refreshTokenString,
      userAgent,
      ipAddress,
    });

    // Update HttpOnly Cookie with rotated refresh token (if newly generated)
    if (newRefreshToken) {
      res.cookie('refreshToken', newRefreshToken, getRefreshCookieOptions());
    }

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Token refreshed successfully',
      accessToken: newAccessToken,
      user,
    });
  } catch (error) {
    // If refresh fails, clear cookie
    res.clearCookie('refreshToken', getRefreshCookieOptions());
    next(error);
  }
};

/**
 * Controller: Logout (Single Device)
 */
export const logout = async (req, res, next) => {
  try {
    const refreshTokenString = req.cookies.refreshToken;

    if (refreshTokenString) {
      await AuthService.logoutUser({ refreshTokenString });
    }

    res.clearCookie('refreshToken', getRefreshCookieOptions());

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Logged out successfully',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Controller: Logout (All Devices)
 */
export const logoutAll = async (req, res, next) => {
  try {
    const userId = req.user.userId;

    await AuthService.logoutAllDevices({ userId });

    res.clearCookie('refreshToken', getRefreshCookieOptions());

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Logged out from all devices successfully',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Controller: Get Current User (Protected)
 */
export const getMe = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const user = await AuthService.getCurrentUser({ userId });

    return sendSuccess(res, {
      statusCode: 200,
      user,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Controller: Change Password (Protected)
 */
export const changePassword = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const { oldPassword, newPassword } = req.body;

    const result = await AuthService.changePassword({ userId, oldPassword, newPassword });

    // Clear HttpOnly cookie on current device to force re-login
    res.clearCookie('refreshToken', getClearCookieOptions());

    return sendSuccess(res, {
      statusCode: 200,
      message: result.message,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Controller: Get Active User Sessions (Protected)
 */
export const getSessions = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const sessions = await AuthService.getUserSessions({ userId });

    return sendSuccess(res, {
      statusCode: 200,
      sessions,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Controller: Revoke Specific User Session (Protected)
 */
export const deleteSession = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const { sessionId } = req.params;

    await AuthService.revokeUserSession({ userId, sessionId });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Session revoked successfully',
    });
  } catch (error) {
    next(error);
  }
};
