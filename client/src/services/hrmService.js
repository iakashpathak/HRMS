import api from "./api";

export const getHRMDashboard = () => api.get("/hrm/dashboard").then((r) => r.data.data);
export const getEmployeeReport = (params = {}) => api.get("/hrm/reports/employees", { params }).then((r) => r.data.data);
export const getAttendanceReport = (params = {}) => api.get("/hrm/reports/attendance", { params }).then((r) => r.data.data);
export const getLeaveReport = (params = {}) => api.get("/hrm/reports/leaves", { params }).then((r) => r.data.data);
export const getTaskReport = (params = {}) => api.get("/hrm/reports/tasks", { params }).then((r) => r.data.data);
export const getEmployeePerformance = (employeeId, params = {}) => api.get(`/hrm/performance/${employeeId}`, { params }).then((r) => r.data.data);
export const addPerformanceFeedback = (employeeId, data) => api.post(`/hrm/performance/${employeeId}/feedback`, data).then((r) => r.data.data.feedback);
