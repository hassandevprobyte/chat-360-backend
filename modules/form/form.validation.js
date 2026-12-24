const Boom = require("@hapi/boom");

// Respositories
const formRepository = require("./form.repository");

// Constants
const { MESSAGE } = require("../../common/constants");

exports.throwErrorIfFormDoesNotExistInContextOfWorkspace = async (formId, workspaceId) => {
  const form = await formRepository.getFormByIdAndWorkspaceId(formId, workspaceId);

  if (!form) {
    throw Boom.notFound(MESSAGE.error.form.notFound);
  }

  return form;
};
