import api from "./api";

export const checkIn = (data = {}) => api.post("/attendance/checkin", data).then((r) => r.data.data.attendance);
export const checkOut = (data = {}) => api.post("/attendance/checkout", data).then((r) => r.data.data.attendance);
export const getMyToday = () => api.get("/attendance/today").then((r) => r.data.data.attendance);
export const getMyHistory = (params = {}) => api.get("/attendance/my", { params }).then((r) => r.data.data.attendance);
export const listAttendance = (params = {}) => api.get("/attendance", { params }).then((r) => r.data.data);
export const getTodayOverview = () => api.get("/attendance/overview/today").then((r) => r.data.data);
export const adminMarkAttendance = (data) => api.post("/attendance/admin", data).then((r) => r.data.data.attendance);
