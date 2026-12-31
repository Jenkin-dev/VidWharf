import * as Network from "expo-network";

const { WIFI, ETHERNET, NONE, UNKNOWN } = Network.NetworkStateType;

// Anything that is not clearly Wi-Fi or cable counts as mobile data
export const isMobileData = (type) =>
  !!type && ![WIFI, ETHERNET, NONE, UNKNOWN].includes(type);
