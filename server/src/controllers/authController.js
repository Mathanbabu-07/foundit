import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { generateToken } from '../utils/jwt.js';
import { loginSchema, registerSchema } from '../validators/authValidator.js';

const formatZodIssues = (zodError) =>
  zodError.issues.map((issue) => ({
    field: issue.path.join('.') || 'body',
    message: issue.message,
  }));

export const register = async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(
        new ApiError(
          400,
          parsed.error.issues[0]?.message || 'Invalid registration data',
          formatZodIssues(parsed.error),
        ),
      );
    }

    const { name, email, password } = parsed.data;

    const existingUser = await User.findOne({ email }).lean();
    if (existingUser) {
      return next(
        new ApiError(409, 'An account with this email already exists.'),
      );
    }

    const user = await User.create({ name, email, password });
    const token = generateToken(user._id);

    return res.status(201).json({
      success: true,
      message: 'Account created successfully',
      data: {
        user: user.toSafeObject(),
        token,
      },
    });
  } catch (error) {
    if (error?.code === 11000) {
      return next(
        new ApiError(409, 'An account with this email already exists.'),
      );
    }
    return next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(
        new ApiError(
          400,
          parsed.error.issues[0]?.message || 'Invalid login data',
          formatZodIssues(parsed.error),
        ),
      );
    }

    const { email, password } = parsed.data;

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return next(new ApiError(401, 'Invalid email or password.'));
    }

    const isPasswordMatch = await user.comparePassword(password);
    if (!isPasswordMatch) {
      return next(new ApiError(401, 'Invalid email or password.'));
    }

    const token = generateToken(user._id);

    return res.status(200).json({
      success: true,
      message: 'Signed in successfully',
      data: {
        user: user.toSafeObject(),
        token,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return next(
        new ApiError(401, 'User account not found. Please sign in again.'),
      );
    }

    return res.status(200).json({
      success: true,
      data: {
        user: user.toSafeObject(),
      },
    });
  } catch (error) {
    return next(error);
  }
};
