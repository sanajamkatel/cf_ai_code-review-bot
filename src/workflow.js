/**
 * Workflow to coordinate code review process
 * This orchestrates: receive code → analyze → format response → save
 */

export default {
  async run(event, step) {
    const { code, language, reviewId } = event;

    // Step 1: Validate input
    if (!code || code.trim().length === 0) {
      throw new Error("Code is required");
    }

    // Step 2: Perform AI review (this would call the worker's AI function)
    // Note: In actual implementation, this would call the worker's review function
    // For now, we'll return the event data which will be processed by the worker
    return {
      reviewId,
      code,
      language,
      status: "processing",
      timestamp: new Date().toISOString(),
    };
  },
};

