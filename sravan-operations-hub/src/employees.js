function normalizeEmployeeFields({ name, role, department, dateOfJoining }) {
  const normalizedName = name.trim();
  const normalizedRole = role.trim();
  const normalizedDepartment = department.trim();
  const date = new Date(`${dateOfJoining}T00:00:00.000Z`);

  if (!normalizedName || !normalizedRole || !normalizedDepartment || !dateOfJoining) {
    throw new Error("Name, role, department, and date of joining are required.");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfJoining) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== dateOfJoining) {
    throw new Error("Enter a valid date of joining.");
  }

  return {
    name: normalizedName,
    role: normalizedRole,
    dept: normalizedDepartment,
    dateOfJoining,
    requestedDepartmentScope: normalizedDepartment,
    initials: normalizedName.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase()
  };
}

export function createEmployeeProfile({ id, ...fields }) {
  if (!id) {
    throw new Error("An employee profile ID is required.");
  }

  return {
    id,
    ...normalizeEmployeeFields(fields),
    presence: "Offline"
  };
}

export function updateEmployeeProfile(existingProfile, fields) {
  if (!existingProfile?.id) {
    throw new Error("The employee profile to update was not found.");
  }

  return {
    ...existingProfile,
    ...normalizeEmployeeFields(fields)
  };
}
