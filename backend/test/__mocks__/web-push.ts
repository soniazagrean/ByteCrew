export const setVapidDetails = jest.fn();
export const sendNotification = jest.fn().mockResolvedValue({});

const webPush = {
  setVapidDetails,
  sendNotification,
};

export default webPush;
