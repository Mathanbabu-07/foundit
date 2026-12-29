import mongoose from 'mongoose';
import Notification from '../models/Notification.js';
import { ApiError } from '../utils/ApiError.js';

const ensureValidObjectId = (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid notification identifier.');
  }
};

export const getNotifications = async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 15),
    );
    const skip = (page - 1) * limit;

    const filter = { recipientId: req.userId };
    if (req.query.unreadOnly === 'true') {
      filter.isRead = false;
    }

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Notification.countDocuments(filter),
      Notification.countDocuments({ recipientId: req.userId, isRead: false }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    return res.status(200).json({
      success: true,
      data: {
        notifications: notifications.map((n) => n.toSafeJSON()),
        unreadCount,
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const getUnreadCount = async (req, res, next) => {
  try {
    const unreadCount = await Notification.countDocuments({
      recipientId: req.userId,
      isRead: false,
    });

    return res.status(200).json({
      success: true,
      data: { unreadCount },
    });
  } catch (error) {
    return next(error);
  }
};

export const markAsRead = async (req, res, next) => {
  try {
    ensureValidObjectId(req.params.id);

    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipientId: req.userId },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true },
    );

    if (!notification) {
      return next(new ApiError(404, 'Notification not found.'));
    }

    return res.status(200).json({
      success: true,
      data: { notification: notification.toSafeJSON() },
    });
  } catch (error) {
    return next(error);
  }
};

export const markAllAsRead = async (req, res, next) => {
  try {
    await Notification.updateMany(
      { recipientId: req.userId, isRead: false },
      { $set: { isRead: true, readAt: new Date() } },
    );

    return res.status(200).json({
      success: true,
      message: 'All notifications marked as read.',
      data: { unreadCount: 0 },
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteNotification = async (req, res, next) => {
  try {
    ensureValidObjectId(req.params.id);

    const deleted = await Notification.findOneAndDelete({
      _id: req.params.id,
      recipientId: req.userId,
    });

    if (!deleted) {
      return next(new ApiError(404, 'Notification not found.'));
    }

    return res.status(200).json({
      success: true,
      message: 'Notification deleted.',
      data: { deletedId: req.params.id },
    });
  } catch (error) {
    return next(error);
  }
};
