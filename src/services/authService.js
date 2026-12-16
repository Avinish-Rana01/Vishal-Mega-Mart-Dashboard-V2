import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_BASE_URL;

export const loginUser = async (userName, password, otpCode = null, signal) => {
  const payload = { userName, password };
  if (otpCode) {
    payload.otpCode = otpCode;
  }
  const response = await axios.post(`${API_BASE}/api/Auth/login`, payload, {
    headers: {
      'Accept': '*/*',
      'Content-Type': 'application/json'
    },
    timeout: 30000,
    signal
  });
  return response.data;
};

export const requestPasswordReset = async (userName, signal) => {
  // Placeholder for real API reset endpoint
  // const response = await axios.post(`${API_BASE}/api/Auth/reset-password`, { userName }, { signal });
  // return response.data;
  return { success: true };
};

export const changePassword = async (userName, oldPassword, newPassword, signal) => {
  const response = await axios.post(`${API_BASE}/api/Auth/change-password`, {
    userName,
    currentPassword: oldPassword,
    newPassword
  }, {
    headers: {
      'Accept': '*/*',
      'Content-Type': 'application/json'
    },
    timeout: 30000,
    signal
  });
  return response.data;
};
