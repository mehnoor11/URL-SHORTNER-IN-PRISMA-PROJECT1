import e from 'express';
import { db } from '../config/dbClient.js';
import argon2 from 'argon2';
import {
  clearResetPasswordToken,
  clearUserSession,
  clearVerifyEmailTokens,
  createAccessToken,
  createRefreshToken,
  createResetPasswordLink,
  createSession,
  findVerificationEmailToken,
  getResetPasswordToken,
  getUserByEmail,
  hashPassword,
  sendNewEmailVerificationLink,
  updateUserPassword,
  verifyPassword,
  verifyUserEmailAndUpdate,
} from '../services/auth.services.js';
import {
  ACCESS_TOKEN_EXPIRY,
  REFRESH_TOKEN_EXPIRY,
} from '../constants/constants.js';
import {
  forgotPasswordSchema,
  verifyEmailSchema,
  verifyPasswordSchema,
  verifyResetPasswordSchema,
  verifyUserSchema,
} from '../validators/auth-validator.js';
import { findShortLinkById } from '../services/shortner.services.js';

import fs from 'fs/promises';
import path from 'path';
import { getHtmlFromMjmlTemplate } from '../lib/get-html-from-mjml-template.js';
import { sendEmail } from '../lib/send-email.js';
const app = e();
export const getRegisterPage = (req, res) => {
  return res.render('auth/register', {
    user: req?.session?.user || null,
    errors: req.flash('errors') || [],
  });
};

export const authenticateUser = async ({ req, res, user, name, email }) => {
  const session = await createSession(user.id, {
    ip: req.clientIp,
    userAgent: req.headers['user-agent'],
  });
  const accessToken = createAccessToken({
    id: user.id,
    name: user.name || name,
    email: user.email || email,
    isEmailValid: false,
    sessionId: session.id,
  });

  const refreshToken = createRefreshToken(session.id);
  const baseConfig = { httpOnly: true, secure: true };
  res.cookie('access_token', accessToken, {
    ...baseConfig,
    maxAge: ACCESS_TOKEN_EXPIRY,
  });

  res.cookie('refresh_token', refreshToken, {
    ...baseConfig,
    maxAge: REFRESH_TOKEN_EXPIRY,
  });
};
export const postRegister = async (req, res) => {
  const { name, email, password } = req.body;
  const userExists = await getUserByEmail(email);
  console.log('userExists', userExists);

  if (userExists) {
    req.flash('errors', 'User already exists');
    return res.redirect('/register');
  }

  const hashedPassword = await hashPassword(password);
  const user = await createUser({ name, email, password: hashedPassword });
  console.log('user created ', user);
  await authenticateUser({ req, res, user, name, email });
  await sendNewEmailVerificationLink({ email, userId: user.id });
  res.redirect('/');
};
export const createUser = async ({ name, email, password }) => {
  return await db.user.create({
    data: {
      name,
      email,
      password,
    },
  });
};
export const getLoginPage = async (req, res) => {
  if (req.user) return res.redirect('/');
  try {
    return res.render('auth/login', {
      user: req?.user || null,
      errors: req.flash('errors') || [],
    });
  } catch (error) {
    console.log(error);
    return res.status(500).send('Internal Server Error');
  }
};

export const postLogin = async (req, res) => {
  if (req.user) return res.redirect('/');

  try {
    const { email, password } = req.body;
    console.log('req.body-----------', req.body);
    const user = await db.user.findUnique({
      where: { email },
    });
    console.log('user', user);
    if (!user) {
      req.flash('errors', 'Invalid email or password');
      return res.redirect('/login');
    }
    const validPassword = await argon2.verify(user.password, password);
    if (!validPassword) {
      // ✅ Correct
      req.flash('errors', 'Invalid email or password');
      return res.redirect('/login');
    }
    console.log('user', user);

    const session = await createSession(user.id, {
      ip: req.clientIp,
      userAgent: req.headers['user-agent'],
    });
    console.log('user details here===============', user);
    const access_token = createAccessToken({
      id: user?.id,
      name: user.name,
      email: user.email,
      sessionId: session.id,
      isEmailValid: false,
    });

    const refresh_token = createRefreshToken(session.id);

    const baseConfig = {
      httpOnly: true,
      secure: true,
    };

    res.cookie('access_token', access_token, {
      ...baseConfig,
      maxAge: ACCESS_TOKEN_EXPIRY,
    });
    res.cookie('refresh_token', refresh_token, {
      ...baseConfig,
      maxAge: REFRESH_TOKEN_EXPIRY,
    });

    res.redirect('/');
  } catch (error) {
    console.log(error);
    return res.status(500).send('Internal Server Error');
  }
};
export const getMe = async (req, res) => {
  if (!req.user) {
    return res.send('User not logged in'); // ✅ Show when not logged in
  }

  return res.send(`<h1>Hey ${req.user.name} - ${req.user.email}</h1>`); // ✅ Show user info
};

export const logoutUser = (req, res) => {
  try {
    console.log('logoutUser route hit');
    console.log('req.user', req.user);
    const clearSession = clearUserSession(req.user.sessionId);
    // Clear the access token cookie
    res.clearCookie('access_token');
    res.clearCookie('refresh_token');
    console.log('clearSession', clearSession);

    return res.redirect('/login');

    // Redirect to home page
  } catch (error) {
    console.error('Logout error:', error);
    return res.status(500).send('Logout failed');
  }
};

export const getResetPasswordPage = async (req, res) => {
  return res.render('auth/forgot-password', {
    formSubmitted: req.flash('formSubmitted')[0],
    errors: req.flash('errors'),
  });
};
export const postForgotPassword = async (req, res) => {
  const { data, error } = forgotPasswordSchema.safeParse(req.body);

  if (error) {
    const errorMessages = error.errors.map((err) => err.message);
    req.flash('errors', errorMessages[0]);
    return res.redirect('/reset-password');
  }

  const user = await getUserByEmail(data.email);

  if (user) {
    const resetPasswordLink = await createResetPasswordLink({
      userId: user.id,
    });

    const html = await getHtmlFromMjmlTemplate('reset-password-email', {
      name: user.name,
      link: resetPasswordLink,
    });

    sendEmail({
      to: user.email,
      subject: 'Reset Your Password',
      html,
    });
  }

  req.flash('formSubmitted', true);
  return res.redirect('/reset-password');
};

//getResetPasswordTokenPage
export const getResetPasswordTokenPage = async (req, res) => {
  const { token } = req.params;
  const passwordResetData = await getResetPasswordToken(token);
  if (!passwordResetData) return res.render('auth/wrong-reset-password-token');

  return res.render('auth/reset-password', {
    formSubmitted: req.flash('formSubmitted')[0],
    errors: req.flash('errors'),
    token,
  });
};

//postResetPasswordToken
export const postResetPasswordToken = async (req, res) => {
  const { token } = req.params;
  const passwordResetData = await getResetPasswordToken(token);
  if (!passwordResetData) {
    req.flash('errors', 'Password Token is not matching');
    return res.render('auth/wrong-reset-password-token');
  }

  const { data, error } = verifyResetPasswordSchema.safeParse(req.body);
  if (error) {
    const errorMessages = error.errors.map((err) => err.message);
    req.flash('errors', errorMessages[0]);
    res.redirect(`/reset-password/${token}`);
  }

  const { newPassword } = data;
  console.log('newPassword-----------', newPassword);
  console.log('passwordResetData', passwordResetData);
  console.log('req-----------', req.body);
  const user = await db.user.findUnique({
    where: { id: passwordResetData.userId },
  });
  console.log('user in postResetPasswordToken', user);
  await clearResetPasswordToken(user.id);
  await updateUserPassword(user.id, newPassword);

  return res.redirect('/login');
};

export const getProfilePage = async (req, res) => {
  try {
    console.log('getProfilePage route hit');
    console.log('req.user', req.user); // Log just req.user for clarity

    if (!req.user) {
      return res.send('User not logged in');
    }

    const user = await db.user.findUnique({
      where: { email: req.user.email }, // use req.user.id here
    });

    if (!user) {
      return res.redirect('/login');
    }

    const userShortLinks = await findShortLinkById(user.id);
    console.log('userShortLinks================', userShortLinks);
    return res.render('auth/profile', {
      user,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
      linksCount: userShortLinks?.length,
      isEmailValid: user.email,
      userShortLinks,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).send('Internal Server Error');
  }
};

//getVerifyEmailPage
export const getVerifyEmailPage = async (req, res) => {
  // Check if the user is authenticated and if the email is valid
  if (!req.user || !req.user.isEmailValid) {
    // If the user is not authenticated or email is invalid, fetch user data from DB
    const user = await db.user.findUnique({
      where: { email: req.user ? req.user.email : '' },
    });

    // Check if the user exists and if the email is valid
    if (!user || !user.isEmailValid) {
      return res.render('auth/verify-email', {
        email: req.user ? req.user.email : '',
      });
    }
  }

  // If the user is authenticated and email is valid, redirect or show another page
  return res.redirect('/login'); // Adjust this as necessary
};

export const resendverificationLink = async (req, res) => {
  console.log('resendverificationLink route hit');
  console.log('req.user in resendverificationLink', req.user);
  if (!req.user) {
    const user = await db.user.findUnique({
      where: { email: req.user ? req.user.email : '' },
    });
    if (!user || !user.isEmailValid) {
      return res.render('auth/verify-email', {
        email: req.user ? req.user.email : '',
      });
    }
  }

  await sendNewEmailVerificationLink({
    email: req.user.email,
    userId: req.user.id,
  });
  return res.redirect('/verify-email');
};

export const verifyEmailToken = async (req, res) => {
  console.log('req.query----------', req.query);
  const { data, error } = verifyEmailSchema.safeParse(req.query);
  console.log('data-----------', data);
  if (error) {
    return res.send('Invalid verification link');
  }

  const token = await findVerificationEmailToken(data);
  console.log('token after findVerificationToken ', token);

  if (!token) {
    return res.send('Invalid or expired verification link');
  }
  await verifyUserEmailAndUpdate(data.email);
  clearVerifyEmailTokens(data.email).catch((err) => console.log(err));

  return res.redirect('/profile');
};

export const getEditProfilePage = async (req, res) => {
  if (!req.user) return res.redirect('/');
  const user = await db.user.findUnique({
    where: { id: req.user.id },
  });
  console.log('user in edit profile', user);
  if (!user) return res.status(404).send('User not found');

  return res.render('auth/edit-profile', {
    name: user.name,
    errors: req.flash('errors'),
    avatarUrl: '',
  });
};

export const postEditProfile = async (req, res) => {
  if (!req.user) return res.redirect('/');
  console.log('req.body in edit profile', req.body);
  const { data, error } = verifyUserSchema.safeParse(req.body);
  if (error) {
    console.log('error in edit profile', error);
    const errorMessages = error?.errors?.map((err) => err.message);
    req.flash('errors', errorMessages);
    return res.redirect('/edit-profile');
  }
  const result = await db.user.update({
    where: {
      id: req.user.id,
    },
    data: {
      name: data.name,
    },
  });
  console.log('result', result);
  return res.redirect('/profile');
};

export const getChangePasswordPage = async (req, res) => {
  if (!req.user) return res.redirect('/');
  return res.render('auth/change-password', {
    errors: req.flash('errors'),
  });
};

export const postChangePassword = async (req, res) => {
  console.log('req.body---------', req.body);
  const { data, error } = verifyPasswordSchema.safeParse(req.body);
  if (error) {
    const errorMessages = error?.issues?.map((err) => err.message);
    req.flash('errors', errorMessages);
    req.flash('formData', req.body);
    return res.redirect('/change-password');
  }

  const { currentPassword, newPassword } = data;

  const user = await db.user.findUnique({
    where: { id: req.user.id },
  });
  if (!user) return res.status(404).send('User not found');

  const isPasswordValid = verifyPassword(currentPassword, user.password);
  if (!isPasswordValid) {
    req.flash('errors', ['Current password is incorrect']);
    return res.redirect('/change-password');
  }
  console.log('data---------', data);
  const result = await updateUserPassword(req.user.id, data.newPassword);
  console.log('result', result);
  return res.redirect('/profile');
};
