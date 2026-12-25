// Jobs
const queue = require("../queues");

// Constants
const { JOBS, QUEUES } = require("../../common/constants");

exports.publish = async (payload) => {
  return queue.enqueue(QUEUES.NOTIFICATION, JOBS.SEND_NOTIFICATION, payload);
};
