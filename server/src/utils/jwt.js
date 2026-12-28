import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const getJwtSecret = () => {
  if (!env.jwtSecret) {
    throw new Error('JWT_SECRET is not defined in environment variables.');
  }
  return env.jwtSecret;
};

export const generateToken = (userId) =>
  jwt.sign({ sub: userId.toString() }, getJwtSecret(), {
    expiresIn: env.jwtExpiresIn,
  });

export const verifyToken = (token) => jwt.verify(token, getJwtSecret());
