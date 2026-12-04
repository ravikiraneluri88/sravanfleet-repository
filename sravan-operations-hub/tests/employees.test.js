import test from "node:test";
import assert from "node:assert/strict";
import { createEmployeeProfile, updateEmployeeProfile } from "../src/employees.js";

test("employee profiles require a valid name, role, department, and joining date", () => {
  assert.throws(() => createEmployeeProfile({
    id: "employee-1",
    name: "Jordan Lee",
    role: "Customs Executive",
    department: "Customs",
    dateOfJoining: ""
  }), /date of joining are required/);

  assert.throws(() => createEmployeeProfile({
    id: "employee-1",
    name: "Jordan Lee",
    role: "Customs Executive",
    department: "Customs",
    dateOfJoining: "2026-02-31"
  }), /valid date of joining/);
});

test("employee department choice is recorded as requested scope, not security state", () => {
  const employee = createEmployeeProfile({
    id: "employee-1",
    name: " Jordan Lee ",
    role: "Customs Executive",
    department: "Customs",
    dateOfJoining: "2024-06-18"
  });

  assert.equal(employee.name, "Jordan Lee");
  assert.equal(employee.requestedDepartmentScope, "Customs");
  assert.equal(employee.dateOfJoining, "2024-06-18");
  assert.equal("kycDocuments" in employee, false);
});

test("editing an employee keeps unrelated preview fields and updates requested department scope", () => {
  const existing = {
    ...createEmployeeProfile({
      id: "employee-2",
      name: "Casey Park",
      role: "Warehouse Associate",
      department: "Warehouse",
      dateOfJoining: "2023-08-01"
    }),
    presence: "Online"
  };

  const updated = updateEmployeeProfile(existing, {
    name: "Casey Park",
    role: "Transport Coordinator",
    department: "Transport",
    dateOfJoining: "2023-08-01"
  });

  assert.equal(updated.presence, "Online");
  assert.equal(updated.dept, "Transport");
  assert.equal(updated.requestedDepartmentScope, "Transport");
});
