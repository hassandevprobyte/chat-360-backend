const Boom = require("@hapi/boom");
const jwt = require("jsonwebtoken");
const { parseCookie } = require("cookie");

// Repositories
const membershipRepository = require("../modules/membership/membership.repository");

// Validations
const userValidation = require("../modules/user/user.validation");
const visitorValidation = require("../modules/visitor/visitor.validation");
const workspaceValidation = require("../modules/workspace/workspace.validation");
const websiteValidation = require("../modules/website/website.validation");

// Helpers
const widgetHelpers = require("../modules/widget/widget.helper");
const visitorHelpers = require("../modules/visitor/visitor.helper");

// Environment Variables
const env = require("../config/env");

// Commons
const { MESSAGE, PERMISSIONS, PLATFORM_ROLES, STATUSES, TYPES } = require("../common/constants");
const authHelpers = require("../common/helpers/authHelper");

exports.joinWorkspace = async (socket, workspaceId) => {
  const { user } = socket.data;

  if (!user) {
    throw Boom.forbidden(MESSAGE.error.auth.forbidden);
  }

  const workspace = await workspaceValidation.throwErrorIfWorkspaceDoesNotExist(workspaceId);

  if (workspace.status !== STATUSES.WORKSPACE.ACTIVE) {
    throw Boom.forbidden(MESSAGE.error.workspace.currentStatus(workspace.status));
  }

  const workspaceAccess = {
    workspace,
    membership: null,
    role: null,
    permissions: null,
  };

  if (user.role === PLATFORM_ROLES.SUPER_ADMIN) {
    workspaceAccess.role = PLATFORM_ROLES.SUPER_ADMIN;
    workspaceAccess.permissions = PERMISSIONS[user.role];

    return workspaceAccess;
  }

  const membership = await membershipRepository.getMembershipByuserIdAndWorkspaceId(String(user?._id), workspaceId);
  if (membership) {
    const permissions = PERMISSIONS[membership?.role];

    if (!permissions) {
      throw Boom.forbidden(MESSAGE.error.auth.forbidden);
    }

    workspaceAccess.membership = membership;
    workspaceAccess.role = membership.role;
    workspaceAccess.permissions = permissions;

    return workspaceAccess;
  }

  throw Boom.forbidden(MESSAGE.error.auth.forbidden);
};

const authenticateDashboard = async (socket) => {
  const cookies = parseCookie(socket.handshake.headers.cookie) || "";

  if (!cookies) {
    throw Boom.unauthorized(MESSAGE.error.auth.unauthorized);
  }

  const token = cookies.accessToken;

  if (!token) {
    throw Boom.unauthorized(MESSAGE.error.auth.unauthorized);
  }

  const decoded = authHelpers.verifyToken({ token, secret: env.JWT.ACCESS_TOKEN_SECRET, audience: TYPES.JWT_AUDIENCE.DASHBOARD, type: TYPES.JWT_TOKEN.ACCESS });

  const user = await userValidation.throwErrorIfUserDoesNotExist(decoded.id);

  if (!user.isActive) {
    throw Boom.forbidden(MESSAGE.error.auth.forbidden);
  }

  socket.data = {
    type: TYPES.SOCKET.DASHBOARD,
    user,
    memberships: new Map(),
  };
};

const authenticateWidget = async (socket) => {
  const { token } = socket.handshake.auth || {};

  if (!token) {
    throw Boom.unauthorized(MESSAGE.error.auth.unauthorized);
  }

  const decoded = authHelpers.verifyToken({ token, secret: env.JWT.WIDGET_TOKEN_SECRET, audience: TYPES.JWT_AUDIENCE.WIDGET, type: TYPES.JWT_TOKEN.VISITOR });

  const { widget, website, workspace } = await widgetHelpers.resolveByIds(decoded);

  const originHost = widgetHelpers.requestOriginHost({
    get: (header) => socket.handshake.headers[header.toLowerCase()],
  });

  if (!widgetHelpers.isWidgetHost(originHost)) {
    await websiteValidation.throwErrorIfAllowedDomainDoesNotExist(String(website._id), originHost);
  }

  const visitor = await visitorValidation.throwErrorIfVisitorDoesNotExistInContextOfWorkspace(decoded.sub, workspace._id);

  if (visitor.anonymousId !== decoded.anonymousId) {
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
    const { type } = socket.handshake.auth || {};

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
  } catch (error) {
    return next(Boom.unauthorized(MESSAGE.error.auth.unauthorized));
  }
};
