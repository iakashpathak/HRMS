import api from "./api";

export const listDepartments = () => api.get("/departments").then((r) => r.data.data.departments);
export const getDepartment = (id) => api.get(`/departments/${id}`).then((r) => r.data.data.department);
export const createDepartment = (data) => api.post("/departments", data).then((r) => r.data.data.department);
export const updateDepartment = (id, data) => api.put(`/departments/${id}`, data).then((r) => r.data.data.department);
export const deleteDepartment = (id) => api.delete(`/departments/${id}`).then((r) => r.data.data);
