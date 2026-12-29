const bcrypt = require("bcrypt");

// Models
const User = require("../modules/user/user.model");

// Constants
const { PLATFORM_ROLES } = require("../common/constants");

// Environment Variables
const env = require("../config/env");

exports.seedSuperAdmin = async () => {
  try {
    await User.findOneAndUpdate(
      { email: env.SUPER_ADMIN.EMAIL },
      {
        $setOnInsert: {
          name: env.SUPER_ADMIN.NAME,
          email: env.SUPER_ADMIN.EMAIL,
          password: await bcrypt.hash(env.SUPER_ADMIN.PASSWORD, 10),
          role: PLATFORM_ROLES.SUPER_ADMIN,
          isActive: true,
          isEmailVerified: true,
          emailVerifiedAt: new Date(),
        },
      },
      {
        upsert: true,
        returnDocument: "after",
      },
    );
  } catch (error) {
    console.error("Error seeding super admin:", error);

    throw error;
  }
};
