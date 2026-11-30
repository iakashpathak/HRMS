import api from "./api";

export const listEmployees = (params = {}) => api.get("/employees", { params }).then((r) => r.data.data);
export const getEmployee = (id) => api.get(`/employees/${id}`).then((r) => r.data.data.employee);
export const getMyProfile = () => api.get("/employees/me").then((r) => r.data.data.employee);
export const createEmployee = (data) => api.post("/employees", data).then((r) => r.data.data);
export const updateEmployee = (id, data) => api.put(`/employees/${id}`, data).then((r) => r.data.data.employee);
export const deleteEmployee = (id) => api.delete(`/employees/${id}`).then((r) => r.data.data);
