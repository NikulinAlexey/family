export const logError = (message, error) => {
  console.group(`[APP ERROR] ${message}`);
  console.error(error);
  console.groupEnd();
};
