// Jobs
const queue = require("../queues");

// Constants
const { JOBS, QUEUES } = require("../../common/constants");

exports.publish = async (payload) => {
  return queue.enqueue(QUEUES.EMAIL, JOBS.SEND_EMAIL, payload);
};
