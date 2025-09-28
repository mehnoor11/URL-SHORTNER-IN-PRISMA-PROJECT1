import {
  ACCESS_TOKEN_EXPIRY,
  MILLISECONDS_PER_SECOND,
  REFRESH_TOKEN_EXPIRY,
} from '../constants/constants.js';
import { db } from '../config/dbClient.js';
import fs from 'fs/promises';
import path from 'path';

import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { is, lt } from 'zod/locales';
import { PrismaClient } from '@prisma/client';
import { link } from 'fs';
import mjml2html from 'mjml';
import ejs from 'ejs';
import { sendEmail } from '../lib/send-email.js';

const prisma = new PrismaClient();
export const getUserByEmail = async (email) => {
  const user = await db.user.findUnique({
    where: { email },
  });

  return user;
};

export const hashPassword = async (password) => {
  //return await bcrypt.hash(password, 10);
  return await argon2.hash(password);
};

export const verifyPassword = async (password, hash) => {
  return await argon2.verify(hash, password);
};

export const createSession = async (userId, { ip, userAgent }) => {
  const session = await db.session.create({
    data: {
      userId,
      ip,
      userAgent,
    },
  });
  return session;
};

export const createAccessToken = ({
  id,
  name,
  email,
  sessionId,
  isEmailValid,
}) => {
  return jwt.sign(
    { id, name, email, sessionId, isEmailValid },
    process.env.JWT_SECRET,
    {
      expiresIn: ACCESS_TOKEN_EXPIRY / MILLISECONDS_PER_SECOND, // ✅ seconds
    }
  );
};

export const createRefreshToken = ({ sessionId }) => {
  return jwt.sign({ sessionId }, process.env.JWT_SECRET, {
    expiresIn: REFRESH_TOKEN_EXPIRY / MILLISECONDS_PER_SECOND,
  });
};

export const verifyJWTToken = (token) => {
  return jwt.verify(token, process.env.JWT_SECRET);
};

export const findSessionById = async (sessionId) => {
  const [session] = await db.session.findUnique({
    where: { id: sessionId },
  });
  return session;
};

export const refreshTokens = async (refreshToken) => {
  try {
    const decoded = jwt.verify(refreshToken, process.env.JWT_SECRET);
    const currentSession = await db.session.findUnique({
      where: { id: decoded.sessionId },
    });

    if (!currentSession || !currentSession.valid) {
      throw new Error('Invalid session');
    }

    const user = await db.user.findUnique({
      where: { id: currentSession.userId },
    });
    console.log('user', user);

    if (!user) {
      throw new Error('Invalid User');
    }
    const userInfo = {
      id: user.id,
      name: user.name,
      email: user.email,
      sessionId: currentSession.id,
      isEmailValid: user.email,
    };
    const newAccessToken = createAccessToken(userInfo);
    const newRefreshToken = createRefreshToken(userInfo);
    return { newAccessToken, newRefreshToken, user: userInfo };
  } catch (error) {
    console.log(error.message);
  }
};

export const createResetPasswordLink = async ({ userId }) => {
  const randomToken = crypto.randomBytes(32).toString('hex');

  const tokenHash = crypto
    .createHash('sha256')
    .update(randomToken)
    .digest('hex');

  await argon2.hash(randomToken);
  await prisma.passwordResetToken.deleteMany({
    where: { userId },
  });

  const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour expiry
  await prisma.passwordResetToken.create({
    data: {
      userId,
      tokenHash,
      expiresAt,
    },
  });

  return `${process.env.FRONTEND_URL}/reset-password/${randomToken}`;
};

export const clearUserSession = async (sessionId) => {
  await db.session.delete({
    where: { id: sessionId },
  });
};

export const getAllShortLinks = async (userId) => {
  await db.urlShortener.findMany({
    where: {
      userId,
    },
  });
};

// Function to generate a random token
export const generateRandomToken = (digit = 8) => {
  const min = 10 ** (digit - 1);
  const max = 10 ** digit;

  return crypto.randomInt(min, max).toString();
};

export const createVerifyEmailLink = async ({ email, token }) => {
  const uriEncodedEmail = encodeURIComponent(email);
  return `${process.env.FRONTEND_URL}/verify-email?token=${token}&email=${uriEncodedEmail}`;
};
export const insertVerifyEmailToken = async ({ userId, token }) => {
  try {
    // Ensure userId is defined
    console.log('UserId:', userId);
    if (!userId) {
      throw new Error('UserId is undefined or null.');
    }

    // Start transaction
    await prisma.$transaction(async (tx) => {
      console.log('Deleting existing token for user...');

      // First, delete the existing token for this user
      const deleteResult = await tx.verifyEmailToken.deleteMany({
        where: {
          userId, // Ensure to delete token by userId
        },
      });

      console.log(
        `Deleted ${deleteResult.count} existing tokens for user ${userId}.`
      );

      console.log('Inserting new verification token...');

      // Then, insert the new token and connect it to the existing user
      const createResult = await tx.verifyEmailToken.create({
        data: {
          token,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours from now
          user: {
            connect: {
              id: userId, // Connect to the user by userId
            },
          },
        },
      });

      console.log('New token inserted:', createResult);
    });
  } catch (error) {
    console.error('Transaction failed:', error.message);
    throw new Error('Failed to delete existing token and insert new one');
  }
};

export const findVerificationEmailToken = async ({ token, email }) => {
  console.log('token here-------------', token);
  console.log('email-----------', email);

  // Query the token and check if it exists and is valid
  const tokenData = await prisma.verifyEmailToken.findFirst({
    where: {
      token,
      user: {
        email, // Here we use the 'email' to check the relation with User
      },
      expiresAt: {
        gte: new Date(), // Check if the token is still valid
      },
    },
    select: {
      userId: true,
      token: true,
      expiresAt: true,
    },
  });

  if (!tokenData) {
    return null; // No token found or expired
  }

  // Fetch the user details associated with the token
  const userData = await prisma.user.findUnique({
    where: {
      id: tokenData.userId, // Now we use the userId to fetch user details
    },
    select: {
      id: true,
      email: true,
    },
  });

  if (!userData) {
    return null; // User not found
  }

  console.log('tokenData', tokenData);
  console.log('userData----------', userData);

  return { tokenData, userData };
};

export const verifyUserEmailAndUpdate = async (email) => {
  const updatedUser = await prisma.user.update({
    where: {
      email: email, // Find the user by their email
    },
    data: {
      isEmailValid: true, // Set 'isEmailValid' to true
    },
  });
  return updatedUser;
};

export const clearVerifyEmailTokens = async (email) => {
  // find user by email
  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) return null;

  // delete all verifyEmailTokens for that user
  return await prisma.verifyEmailToken.deleteMany({
    where: { userId: user.id },
  });
};

export const sendNewEmailVerificationLink = async ({ email, userId }) => {
  const randomToken = generateRandomToken();

  await insertVerifyEmailToken({ userId, token: randomToken });
  const verifyEmailLink = await createVerifyEmailLink({
    email,
    token: randomToken,
  });

  const mjmlTemplete = await fs.readFile(
    path.join(import.meta.dirname, '..', 'emails', 'verify-email.mjml'),
    'utf-8'
  );
  console.log('mjmlTemplete', mjmlTemplete);

  const filledTemplete = ejs.render(mjmlTemplete, {
    code: randomToken,
    link: verifyEmailLink,
  });

  const htmlOutput = mjml2html(filledTemplete).html;

  // ✅ Now call sendEmail with the right email
  sendEmail({
    to: email,
    subject: 'Verify Your Email',
    html: htmlOutput,
  }).catch((err) => console.log(err));
};

export const updateUserPassword = async (userId, newPassword) => {
  const newHashPassword = await argon2.hash(newPassword); // use argon2.hash
  const updatedUser = await prisma.user.update({
    where: {
      id: userId,
    },
    data: {
      password: newHashPassword, // lowercase n
    },
  });
  return updatedUser;
};

export const getResetPasswordToken = async (token) => {
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

  return await prisma.passwordResetToken.findFirst({
    where: {
      tokenHash,
      expiresAt: {
        gt: new Date(), // ensure token not expired
      },
    },
  });
};

export const clearResetPasswordToken = async (userId) => {
  // find user by email
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) return null;

  // delete all verifyEmailTokens for that user
  return await prisma.passwordResetToken.deleteMany({
    where: { userId: user.id },
  });
};
