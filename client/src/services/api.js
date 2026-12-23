import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  withCredentials: true
});

api.interceptors.response.use(response => response, error => {
  const status = error.response?.status;
  const url = error.config?.url || "";
  const isSessionEndpoint = /^\/?auth\/(login|register|logout)(?:$|\?)/.test(url);
  if (status === 401 && !isSessionEndpoint && !error.config?.skipAuthRedirect && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("app:session-expired", { detail: { from: `${window.location.pathname}${window.location.search}` } }));
  }
  if (status === 403 && !isSessionEndpoint && typeof window !== "undefined") window.dispatchEvent(new Event("app:forbidden"));
  return Promise.reject(error);
});

export default api;
