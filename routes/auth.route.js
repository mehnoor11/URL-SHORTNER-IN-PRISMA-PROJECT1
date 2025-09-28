import { Router } from 'express';
import * as authControllers from '../controller/auth.controller.js';
import multer from 'multer';

const upload = multer();
const router = Router();

//router.get("/register", authControllers.getRegisterPage);
//router.get("/login", authControllers.getLoginPage);
//router.post("/login", authControllers.postLoginPage);

router
  .route('/login')
  .get(authControllers.getLoginPage)
  .post(authControllers.postLogin);

router
  .route('/register')
  .get(authControllers.getRegisterPage)
  .post(authControllers.postRegister);

router.route('/me').get(authControllers.getMe);
router.route('/logout').get(authControllers.logoutUser);

router.route('/profile').get(authControllers.getProfilePage);
router.route('/verify-email').get(authControllers.getVerifyEmailPage);
router
  .route('/resend-verification-link')
  .post(authControllers.resendverificationLink);

router.route('/verify-email-token').get(authControllers.verifyEmailToken);

router
  .route('/edit-profile')
  .get(authControllers.getEditProfilePage)
  .post(upload.none(), authControllers.postEditProfile);

router
  .route('/change-password')
  .get(authControllers.getChangePasswordPage)
  .post(authControllers.postChangePassword);

router
  .route('/reset-password')
  .get(authControllers.getResetPasswordPage)
  .post(authControllers.postForgotPassword);

router
  .route('/reset-password/:token')
  .get(authControllers.getResetPasswordTokenPage)
  .post(authControllers.postResetPasswordToken);

export default router;
