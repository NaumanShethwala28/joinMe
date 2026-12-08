import axios from "axios";
import type { Activity, ChatMessage, JoinRequest, User } from "./types";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:4000/api",
  timeout: 8000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("together-token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const activityApi = {
  list: async (params?: Record<string, string>) => (await api.get<{ activities: Activity[] }>("/activities", { params })).data.activities,
  create: async (input: Record<string, unknown>) => (await api.post<{ activity: Activity }>("/activities", input)).data.activity,
  requestToJoin: async (activityId: string, message?: string) =>
    (await api.post(`/activities/${activityId}/requests`, { message })).data,
  myRequests: async () => (await api.get<{ requests: Activity[] }>("/activities/mine/requests")).data.requests,
  myHosted: async () => (await api.get<{ activities: Activity[] }>("/activities/mine/hosted")).data.activities,
  getRequests: async (activityId: string) => (await api.get<{ requests: JoinRequest[] }>(`/activities/${activityId}/requests`)).data.requests,
  respondToRequest: async (requestId: string, status: "ACCEPTED" | "DECLINED") =>
    (await api.patch(`/activities/requests/${requestId}`, { status })).data,
  getMessages: async (activityId: string) =>
    (await api.get<{ messages: ChatMessage[] }>(`/activities/${activityId}/messages`)).data.messages,
  sendMessage: async (activityId: string, content: string) =>
    (await api.post<{ message: ChatMessage }>(`/activities/${activityId}/messages`, { content })).data.message,
};

export const authApi = {
  login: async (email: string, password: string) =>
    (await api.post<{ token: string; user: User }>("/auth/login", { email, password })).data,
  register: async (input: Record<string, unknown>) =>
    (await api.post<{ token: string; user: User }>("/auth/register", input)).data,
  me: async () => (await api.get<{ user: User }>("/auth/me")).data.user,
};

export const getErrorMessage = (error: unknown) =>
  axios.isAxiosError(error)
    ? (error.response?.data as { error?: string } | undefined)?.error
      || (error.code === "ECONNABORTED"
        ? "The Together server took too long to respond. Check that the backend and MongoDB are running."
        : !error.response
          ? "Can't reach the Together server. Start MongoDB and the backend, then try again."
          : "Something went wrong. Please try again.")
    : "Something went wrong. Please try again.";
