import api from "./api";

export const applyLeave = (data) => api.post("/leaves", data).then((r) => r.data.data.leave);
export const getMyLeaves = () => api.get("/leaves/my").then((r) => r.data.data.leaves);
export const getMyLeaveBalance = (year) => api.get("/leaves/balance/my", { params: { year } }).then((r) => r.data.data);
export const listLeaves = (params = {}) => api.get("/leaves", { params }).then((r) => r.data.data);
export const getLeave = (id) => api.get(`/leaves/${id}`).then((r) => r.data.data.leave);
export const reviewLeave = (id, data) => api.patch(`/leaves/${id}/review`, data).then((r) => r.data.data.leave);
export const cancelLeave = (id) => api.delete(`/leaves/${id}`).then((r) => r.data.data);
