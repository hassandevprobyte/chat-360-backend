const bcrypt = require("bcrypt");

// Repository
const userRepository = require("./user.repository");

// Validations
const joi = require("../../config/joi");
const joiSchema = require("./user.schema");
const userValidation = require("./user.validation");

// Constants
const { MODELS } = require("../../common/constants");

// Helpers
const attachmentHelpers = require("../attachment/attachment.helper");

// Commons
const removeUploadedFiles = require("../../common/utils/removeUploadedFiles");

exports.getAllUsers = async (filters) => {
  return userRepository.getAllUsers(filters);
};

exports.getUsersWithPagination = async (payload) => {
  const { filters, page, pageSize, sort } = payload;
  const offset = (page - 1) * pageSize;

  const [users, totalCount] = await Promise.all([userRepository.getUsersWithPagination(filters, offset, pageSize, sort), userRepository.getUsersCount(filters)]);

  const meta = { totalCount, totalPages: Math.ceil(totalCount / pageSize), page, pageSize };

  return { data: users, meta };
};

exports.getUserById = async (userId) => {
  joi.validate(userId, joiSchema.getUserById);

  return userValidation.throwErrorIfUserDoesNotExist(userId);
};

exports.createUser = async (payload, attachmentPayload) => {
  try {
    const validatedPayload = joi.validate(payload, joiSchema.createUser);

    await userValidation.throwErrorIfUserEmailExists(validatedPayload.email);

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(validatedPayload.password, salt);

    const createPayload = { ...validatedPayload, password: hashedPassword };

    const createdUser = await userRepository.createUser(createPayload);
    // Read back so the password hash is never returned
    const user = await userRepository.getUserById(createdUser._id);

    const updatePayload = {};
    if (attachmentPayload?.avatar?.length) {
      await attachmentHelpers.buildAttachmentUpdate({
        update: updatePayload,
        field: "avatar",
        resource: MODELS.USER,
        resourceId: user._id,
        files: attachmentPayload?.avatar,
        uploadedBy: attachmentPayload?.uploadedBy,
      });
    }

    if (!Object.keys(updatePayload).length) return user;

    return userRepository.updateUserById(user._id, updatePayload);
  } catch (error) {
    await removeUploadedFiles({ files: attachmentPayload });
    throw error;
  }
};

exports.updateUser = async (payload, attachmentPayload) => {
  try {
    const validatedPayload = joi.validate(payload, joiSchema.updateUser);

    const existingUser = await userValidation.throwErrorIfUserDoesNotExist(validatedPayload.id);
    const updatePayload = {};

    if (validatedPayload.name && existingUser.name !== validatedPayload.name) {
      updatePayload.name = validatedPayload.name;
    }

    if (validatedPayload.email && existingUser.email !== validatedPayload.email) {
      await userValidation.throwErrorIfUserEmailExists(validatedPayload.email);
      updatePayload.email = validatedPayload.email;
    }

    if (validatedPayload.password) {
      const oldPassword = await userRepository.getUserPasswordById(existingUser._id);

      const compare = await bcrypt.compare(validatedPayload.password, oldPassword);

      if (!compare) {
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(validatedPayload.password, salt);

        updatePayload.password = hashedPassword;
      }
    }

    if (validatedPayload.role && validatedPayload.role !== existingUser.role) {
      updatePayload.role = validatedPayload.role;
    }

    if (validatedPayload.status && validatedPayload.status !== existingUser.status) {
      updatePayload.status = validatedPayload.status;
    }

    if (validatedPayload.hasOwnProperty("isActive") && validatedPayload.isActive !== existingUser.isActive) {
      updatePayload.isActive = validatedPayload.isActive;
    }

    if (validatedPayload.isEmailVerified !== undefined && validatedPayload.isEmailVerified !== existingUser.isEmailVerified) {
      updatePayload.isEmailVerified = validatedPayload.isEmailVerified;
      updatePayload.emailVerifiedAt = new Date();
    }

    const isAvatarReplaced = attachmentPayload?.avatar?.length || validatedPayload.removedAvatar?.length;

    await attachmentHelpers.buildAttachmentUpdate({
      update: updatePayload,
      field: "avatar",
      resource: MODELS.USER,
      resourceId: existingUser?._id,
      removedIds: isAvatarReplaced && existingUser?.avatar ? [existingUser.avatar] : [],
      files: attachmentPayload?.avatar,
      uploadedBy: attachmentPayload?.uploadedBy,
    });

    if (updatePayload.$set?.avatar) {
      updatePayload.$set.avatar = updatePayload.$set.avatar[0] ?? null;
    }

    if (!Object.keys(updatePayload).length) return existingUser;

    return userRepository.updateUserById(validatedPayload.id, updatePayload);
  } catch (error) {
    await removeUploadedFiles({ files: attachmentPayload });
    throw error;
  }
};

exports.deleteUser = async (userId) => {
  joi.validate(userId, joiSchema.getUserById);

  await userValidation.throwErrorIfUserDoesNotExist(userId);

  await userRepository.deleteUserById(userId);

  return { deletedId: userId };
};
