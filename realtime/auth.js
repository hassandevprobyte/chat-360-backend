const Boom = require("@hapi/boom");
const jwt = require("jsonwebtoken");

// Repositories
const membershipReposotory = require("../modules/membership/membership.repository");

// Validations
const userValidation = require("../modules/user/user.validation");
const visitorValidation = require("../modules/visitor/visitor.validation");
const workspaceValidation = require("../modules/workspace/workspace.validation");
const websiteValidation = require("../modules/website/website.validation");

// Helpers
const widgetHelpers = require("../modules/widget/widget.helper");
const visitorHelpers = require("../modules/visitor/visitor.helper");

// Events
const { SOCKET_ROOMS } = require("../common/constants");

// Environment Variables
const env = require("../config/env");

// Constants
const { MESSAGE, PERMISSIONS, PLATFORM_ROLES, STATUSES, TYPES } = require("../common/constants");

exports.joinWorkspace = async (socket) => {
  const { user, workspace } = socket.data;

  if (!user || !workspace) {
    throw Boom.forbidden(MESSAGE.error.auth.forbidden);
  }

  if (user.role === PLATFORM_ROLES.SUPER_ADMIN) {
    socket.data.access = {
      role: PLATFORM_ROLES.SUPER_ADMIN,
      permissions: PERMISSIONS.SUPER_ADMIN,
    };

    await socket.join(SOCKET_ROOMS.workspace(workspace?.slug));

    return socket.data.access;
  }

  const membership = await membershipReposotory.getMembershipByuserIdAndWorkspaceId(String(user?._id), String(workspace?._id));
  if (membership) {
    socket.data.access = {
      role: membership?.role,
      permissions: PERMISSIONS[membership?.role?.toUpperCase()],
    };

    await socket.join(SOCKET_ROOMS.workspace(workspace?.slug));

    return socket.data.access;
  }

  throw Boom.forbidden(MESSAGE.error.auth.forbidden);
};

const authenticateDashboard = async (socket) => {
  const { accessToken, slug } = socket.handshake.auth;

  if (!accessToken || !slug) {
    throw Boom.unauthorized(MESSAGE.error.auth.unauthorized);
  }

  const [scheme, token] = accessToken.split(" ");

  if (scheme !== "Bearer" || !token) {
    throw Boom.unauthorized(MESSAGE.error.auth.unauthorized);
  }

  const decoded = jwt.verify(token, env.JWT.ACCESS_TOKEN_SECRET);

  const user = await userValidation.throwErrorIfUserDoesNotExist(decoded.id);

  if (!user.isActive) {
    throw Boom.forbidden(MESSAGE.error.auth.forbidden);
  }

  const workspace = await workspaceValidation.throwErrorIfWorkspaceSlugDoesNotExist(slug);

  if (workspace?.status !== STATUSES.WORKSPACE.ACTIVE) {
    throw Boom.forbidden(MESSAGE.error.workspace.currentStatus(workspace?.status));
  }

  socket.data = {
    type: TYPES.SOCKET.DASHBOARD,
    workspace,
    user,
  };

  return exports.joinWorkspace(socket);
};

const authenticateWidget = async (socket) => {
  const { token } = socket.handshake.auth || {};

  if (!token) {
    throw Boom.unauthorized(MESSAGE.error.auth.unauthorized);
  }

  const payload = visitorHelpers.verifyVisitorToken(token);

  const { widget, website, workspace } = await widgetHelpers.resolveByIds(payload);

  const originHost = widgetHelpers.requestOriginHost({
    get: (header) => socket.handshake.headers[header.toLowerCase()],
  });

  await websiteValidation.throwErrorIfAllowedDomainDoesNotExist(String(website._id), originHost);

  const visitor = await visitorValidation.throwErrorIfVisitorDoesNotExistInContextOfWorkspace(payload.sub, workspace._id);

  if (visitor.anonymousId !== payload.aid) {
    throw Boom.unauthorized(MESSAGE.error.visitor.sessionExpired);
  }

  socket.data = {
    type: TYPES.SOCKET.WIDGET,
    workspace,
    website,
    widget,
    visitor,
  };
};

exports.socketAuth = async (socket, next) => {
  try {
    const { type } = socket.handshake.auth;

    switch (type) {
      case TYPES.SOCKET.DASHBOARD:
        await authenticateDashboard(socket);
        break;

      case TYPES.SOCKET.WIDGET:
        await authenticateWidget(socket);
        break;

      default:
        throw Boom.unauthorized(MESSAGE.error.auth.unauthorized);
    }

    return next();
  } catch (err) {
    console.log(error);

    throw Boom.unauthorized(MESSAGE.error.auth.unauthorized);
  }
};
