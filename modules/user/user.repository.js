const User = require("./user.model");

// Common
const normalizers = require("../../common/normalizers");

const POPULATION_PIPELINE = [];

exports.getAllUsers = async (filters) => {
  return User.find(filters).sort({ name: 1 }).populate(POPULATION_PIPELINE).lean();
};

exports.getUsersWithPagination = async (filters, offset, pageSize, sort) => {
  return User.find(filters).skip(offset).limit(pageSize).sort(sort).populate(POPULATION_PIPELINE).lean();
};

exports.getUsersCount = async (filters) => {
  return User.countDocuments(filters);
};

exports.getUserById = async (userId) => {
  return User.findById(userId).populate(POPULATION_PIPELINE).lean();
};

exports.getUsersByIds = async (userIds) => {
  return User.find({ _id: { $in: normalizers.normalizeToArray(userIds) } })
    .populate(POPULATION_PIPELINE)
    .lean();
};

exports.getUserPasswordById = async (userId) => {
  const user = await User.findById(userId).select("+password").lean();

  return user?.password;
};

exports.getUserByEmail = async (email) => {
  return User.findOne({ email });
};

exports.getUserByEmailWithPassword = async (email) => {
  return User.findOne({ email }).select("+password");
};

exports.createUser = async (payload) => {
  return User.create(payload);
};

exports.updateUserById = async (userId, payload) => {
  return User.findByIdAndUpdate(userId, payload, { returnDocument: "after" });
};

exports.deleteUserById = async (userId) => {
  return User.findByIdAndDelete(userId);
};
