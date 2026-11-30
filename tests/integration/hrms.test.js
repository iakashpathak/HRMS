import { describe, expect, it } from "vitest";
import { Attendance, createProject, Department, Employee, Leave, loginAgent, Task, useTestDb, User } from "../helpers.js";

useTestDb();

async function addEmployee(user, fields = {}) {
  const employee = await Employee.create({ user: user._id, ...fields });
  user.employeeProfile = employee._id;
  await user.save();
  return employee;
}

describe("HRMS employee access and workflows", () => {
  it("links an existing admin account without changing its role or password", async () => {
    const admin = await loginAgent({ name: "Existing Admin" });
    await User.findByIdAndUpdate(admin.user._id, { role: "admin" });

    const response = await admin.agent.post("/api/employees").send({
      name: "Existing Admin",
      email: admin.credentials.email,
    });

    expect(response.status).toBe(201);
    expect(response.body.data.createdUser).toBe(false);
    expect(response.body.data.temporaryPassword).toBeUndefined();
    expect((await User.findById(admin.user._id)).role).toBe("admin");
    expect((await admin.agent.get("/api/auth/me")).status).toBe(200);
  });

  it("creates an employee login with a one-time generated password when the admin leaves it blank", async () => {
    const admin = await loginAgent({ name: "Account Admin" });
    await User.findByIdAndUpdate(admin.user._id, { role: "admin" });

    const response = await admin.agent.post("/api/employees").send({
      name: "New Hire",
      email: "newhire@example.com",
    });

    expect(response.status).toBe(201);
    expect(response.body.data.employee.employeeId).toMatch(/^EMP-\d{4,}$/);
    expect(response.body.data.temporaryPassword).toMatch(/^(?=.*[A-Za-z])(?=.*\d).{8,}$/);
    expect(response.body.data.employee.user.password).toBeUndefined();
    const login = await request(app).post("/api/auth/login").send({
      email: "newhire@example.com",
      password: response.body.data.temporaryPassword,
    });
    expect(login.status).toBe(200);
  });

  it("deactivates employee logins while retaining profiles and permits admin reactivation", async () => {
    const admin = await loginAgent({ name: "Workforce Admin" });
    const employee = await loginAgent({ name: "Employee To Deactivate" });
    await User.findByIdAndUpdate(admin.user._id, { role: "admin" });
    const employeeProfile = await addEmployee(await User.findById(employee.user._id));

    const deactivated = await admin.agent.delete(`/api/employees/${employeeProfile._id}`);
    expect(deactivated.status).toBe(200);
    expect((await Employee.findById(employeeProfile._id)).status).toBe("Inactive");
    expect((await User.findById(employee.user._id)).isActive).toBe(false);
    expect((await employee.agent.get("/api/auth/me")).status).toBe(401);
    expect((await request(app).post("/api/auth/login").send(employee.credentials)).status).toBe(401);

    const reactivated = await admin.agent.put(`/api/employees/${employeeProfile._id}`).send({ status: "Active" });
    expect(reactivated.status).toBe(200);
    expect((await User.findById(employee.user._id)).isActive).toBe(true);
    expect((await request(app).post("/api/auth/login").send(employee.credentials)).status).toBe(200);
  });

  it("prevents deactivating the current or last active admin", async () => {
    const admin = await loginAgent({ name: "Only Admin" });
    await User.findByIdAndUpdate(admin.user._id, { role: "admin" });
    const adminProfile = await addEmployee(await User.findById(admin.user._id));
    const employee = await loginAgent({ name: "Second Admin" });
    await User.findByIdAndUpdate(employee.user._id, { role: "admin", isActive: false });
    const employeeProfile = await addEmployee(await User.findById(employee.user._id));

    expect((await admin.agent.delete(`/api/employees/${adminProfile._id}`)).status).toBe(400);
    expect((await admin.agent.delete(`/api/employees/${employeeProfile._id}`)).status).toBe(400);
  });

  it("does not let task search bypass employee task ownership", async () => {
    const owner = await loginAgent({ name: "Task Owner" });
    const other = await loginAgent({ name: "Other User" });
    const project = await createProject(owner.agent);
    await owner.agent.post("/api/tasks").send({ title: "Confidential roadmap", project: project._id });

    const response = await other.agent.get("/api/tasks?q=Confidential");
    expect(response.status).toBe(200);
    expect(response.body.data.tasks).toHaveLength(0);
  });

  it("limits employee directory access and profile editing to self, assigned managers, or admins", async () => {
    const admin = await loginAgent({ name: "Admin" });
    const manager = await loginAgent({ name: "Team Manager" });
    const member = await loginAgent({ name: "Team Member" });
    const outsider = await loginAgent({ name: "Outside Member" });
    await User.findByIdAndUpdate(admin.user._id, { role: "admin" });
    await User.findByIdAndUpdate(manager.user._id, { role: "manager" });

    const department = await Department.create({ name: "Engineering" });
    const unmanagedDepartment = await Department.create({ name: "Finance" });
    const managerEmployee = await addEmployee(await User.findById(manager.user._id), { department: department._id });
    department.manager = managerEmployee._id;
    await department.save();
    const memberEmployee = await addEmployee(await User.findById(member.user._id), { department: department._id });
    const outsiderEmployee = await addEmployee(await User.findById(outsider.user._id));

    const managerDirectory = await manager.agent.get("/api/employees");
    expect(managerDirectory.status).toBe(200);
    expect(managerDirectory.body.data.employees.map((employee) => employee._id)).toEqual(
      expect.arrayContaining([String(managerEmployee._id), String(memberEmployee._id)])
    );
    expect(managerDirectory.body.data.employees).toHaveLength(2);
    const managerDepartments = await manager.agent.get("/api/departments");
    expect(managerDepartments.body.data.departments.map((record) => record._id)).toEqual([String(department._id)]);
    expect((await manager.agent.get(`/api/departments/${unmanagedDepartment._id}`)).status).toBe(404);
    expect((await manager.agent.get(`/api/employees/${outsiderEmployee._id}`)).status).toBe(404);
    expect((await member.agent.get(`/api/employees/${outsiderEmployee._id}`)).status).toBe(404);
    expect((await member.agent.put(`/api/employees/${memberEmployee._id}`).send({ role: "admin" })).status).toBe(403);
    expect((await admin.agent.get(`/api/employees/${outsiderEmployee._id}`)).status).toBe(200);
  });

  it("does not expose unassigned departments to a manager without an employee profile", async () => {
    const manager = await loginAgent({ name: "Unlinked Manager" });
    await User.findByIdAndUpdate(manager.user._id, { role: "manager" });
    const department = await Department.create({ name: "Unassigned Department" });
    const employee = await loginAgent({ name: "Unassigned Employee" });
    await addEmployee(await User.findById(employee.user._id), { department: department._id });

    const [response, directory, report, dashboard] = await Promise.all([
      manager.agent.get("/api/departments"),
      manager.agent.get("/api/employees"),
      manager.agent.get("/api/hrm/reports/employees"),
      manager.agent.get("/api/hrm/dashboard"),
    ]);
    expect(response.status).toBe(200);
    expect(response.body.data.departments).toEqual([]);
    expect(directory.body.data.employees).toEqual([]);
    expect(report.body.data.employees).toEqual([]);
    expect(dashboard.body.data.stats.totalEmployees).toBe(0);
  });

  it("prevents duplicate check-ins and does not accept a client-selected attendance status", async () => {
    const employee = await loginAgent({ name: "Attendance User" });
    await addEmployee(await User.findById(employee.user._id));

    const first = await employee.agent.post("/api/attendance/checkin").send({ status: "Absent" });
    expect(first.status).toBe(201);
    expect(first.body.data.attendance.status).toBe("Present");
    expect((await employee.agent.post("/api/attendance/checkin").send({})).status).toBe(400);
    expect(await Attendance.countDocuments()).toBe(1);
  });

  it("returns annual leave balances based on approved leave and scopes leave reviews to the manager's team", async () => {
    const manager = await loginAgent({ name: "Leave Manager" });
    const employee = await loginAgent({ name: "Leave Employee" });
    const outsider = await loginAgent({ name: "Other Employee" });
    await User.findByIdAndUpdate(manager.user._id, { role: "manager" });
    const department = await Department.create({ name: "People" });
    const managerEmployee = await addEmployee(await User.findById(manager.user._id), { department: department._id });
    department.manager = managerEmployee._id;
    await department.save();
    const teamEmployee = await addEmployee(await User.findById(employee.user._id), { department: department._id });
    const outsiderEmployee = await addEmployee(await User.findById(outsider.user._id));

    const year = new Date().getUTCFullYear();
    await Leave.create({
      employee: teamEmployee._id,
      leaveType: "Casual",
      startDate: new Date(Date.UTC(year, 0, 2)),
      endDate: new Date(Date.UTC(year, 0, 4)),
      reason: "Personal",
      status: "Approved",
    });
    const balance = await employee.agent.get(`/api/leaves/balance/my?year=${year}`);
    expect(balance.status).toBe(200);
    expect(balance.body.data.balances.Casual).toMatchObject({ entitlement: 10, used: 3, remaining: 7 });

    const outsiderLeave = await Leave.create({
      employee: outsiderEmployee._id,
      leaveType: "Sick",
      startDate: new Date(Date.UTC(year, 1, 2)),
      endDate: new Date(Date.UTC(year, 1, 2)),
      reason: "Medical",
    });
    expect((await manager.agent.patch(`/api/leaves/${outsiderLeave._id}/review`).send({ status: "Approved" })).status).toBe(403);
    expect((await manager.agent.get(`/api/leaves/${outsiderLeave._id}`)).status).toBe(404);
  });

  it("lets a manager assign team tasks while employees can only change assigned task status", async () => {
    const manager = await loginAgent({ name: "Task Manager" });
    const employee = await loginAgent({ name: "Task Employee" });
    await User.findByIdAndUpdate(manager.user._id, { role: "manager" });
    const department = await Department.create({ name: "Product" });
    const managerEmployee = await addEmployee(await User.findById(manager.user._id), { department: department._id });
    department.manager = managerEmployee._id;
    await department.save();
    const employeeRecord = await addEmployee(await User.findById(employee.user._id), { department: department._id });
    const project = await createProject(manager.agent, { name: "Roadmap" });

    const created = await manager.agent.post("/api/tasks").send({
      title: "Prepare release notes",
      project: project._id,
      assignedTo: employee.user._id,
    });
    expect(created.status).toBe(201);
    expect(created.body.data.task.department).toBe(String(department._id));
    expect((await employee.agent.get("/api/tasks")).body.data.tasks).toHaveLength(1);
    expect((await employee.agent.put(`/api/tasks/${created.body.data.task._id}`).send({ status: "In Progress" })).status).toBe(200);
    expect((await employee.agent.put(`/api/tasks/${created.body.data.task._id}`).send({ title: "Changed title" })).status).toBe(403);
    expect((await employee.agent.delete(`/api/tasks/${created.body.data.task._id}`)).status).toBe(403);
    expect(await Task.countDocuments({ assignedTo: employee.user._id, department: department._id })).toBe(1);
  });
});
