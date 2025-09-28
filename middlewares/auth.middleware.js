import jwt from 'jsonwebtoken';
import { refreshTokens } from '../services/auth.services.js';

// export const verifyAuthentication = async (req, res, next) => {

//   if (req.path === "/login" || req.path === "/register" || req.path === "/reset-password" || req.path === "/reset-password/:token") {
//     return next();
//   }
//   const token = req?.cookies?.access_token;
//   if (!token) {
//     req.user = null;
//     return res.redirect("/login");
//   }
//   try {
//     const decoded = jwt.verify(token, process.env.JWT_SECRET); // ✅ use same secret
//     req.user = decoded;
//     console.log("req.user:", req.user);
//     next();
//   } catch (error) {
//     console.error("JWT verification failed:", error.message);
//     req.user = null;
//     return res.redirect("/login");
//   }
// };

export const verifyAuthentication = async (req, res, next) => {
  console.log('🔐 Middleware hit for path:', req.path);
  const accessToken = req?.cookies?.access_token; // ✅ use access token
  const refreshToken = req?.cookies?.refresh_token; // ✅ use refresh token

  req.user = null;

  if (!accessToken && !refreshToken) {
    return next();
  }
  if (accessToken) {
    try {
      const decoded = jwt.verify(accessToken, process.env.JWT_SECRET); // ✅ use same secret
      req.user = decoded;
      console.log('decoded user', req.user);
      return next();
    } catch (error) {
      console.error('JWT verification failed:', error.message);
      return next();
    }
  }
  if (refreshToken) {
    try {
      const { newAccessToken, newRefreshToken, user } =
        await refreshTokens(refreshToken);

      req.user = user;

      const baseConfig = {
        httpOnly: true,
        secure: true,
      };

      res.cookie('access_token', newAccessToken, {
        ...baseConfig,
        maxAge: ACCESS_TOKEN_EXPIRY,
      });
      res.cookie('refresh_token', newRefreshToken, {
        ...baseConfig,
        maxAge: REFRESH_TOKEN_EXPIRY,
      });

      return next();
    } catch (error) {
      console.error('JWT verification failed:', error.message);
      return next();
    }
  }
};
