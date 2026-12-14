export const ROLES = {
  ADMIN: "ADMIN",
  KEPALA_SDM: "KEPALA_SDM",
  STAFF_REKRUITMEN: "STAFF_REKRUITMEN",
  STAFF_KONDITE: "STAFF_KONDITE",
};

export const ROLE_LABELS = {
  [ROLES.ADMIN]: "Admin HRIS",
  [ROLES.KEPALA_SDM]: "Kepala SDM",
  [ROLES.STAFF_REKRUITMEN]: "Staff Rekruitmen",
  [ROLES.STAFF_KONDITE]: "Staff Kondite",
};

export const MENU_ITEMS = [
  {
    id: "dashboard",
    label: "Dashboard",
    path: "/dashboard",
    allowedRoles: [
      ROLES.ADMIN,
      ROLES.KEPALA_SDM,
      ROLES.STAFF_REKRUITMEN,
      ROLES.STAFF_KONDITE,
    ],
  },
  {
    id: "visi-misi",
    label: "Visi/Misi",
    path: "/visi-misi",
    allowedRoles: [
      ROLES.ADMIN,
      ROLES.KEPALA_SDM,
      ROLES.STAFF_REKRUITMEN,
      ROLES.STAFF_KONDITE,
    ],
  },
  {
    id: "rekrutmen",
    label: "Rekrutmen",
    path: "/rekrutmen",
    allowedRoles: [ROLES.ADMIN, ROLES.KEPALA_SDM, ROLES.STAFF_REKRUITMEN],
  },
  {
    id: "karyawan",
    label: "Karyawan",
    path: "/karyawan",
    allowedRoles: [
      ROLES.ADMIN,
      ROLES.KEPALA_SDM,
      ROLES.STAFF_REKRUITMEN,
      ROLES.STAFF_KONDITE,
    ],
  },
  {
    id: "kondite-karyawan",
    label: "Kondite Karyawan",
    path: "/kondite-karyawan",
    allowedRoles: [ROLES.ADMIN, ROLES.KEPALA_SDM, ROLES.STAFF_KONDITE],
  },
  {
    id: "master-karyawan",
    label: "Master Karyawan & Role",
    path: "/master-karyawan",
    allowedRoles: [ROLES.ADMIN],
  },
];

export function getMenusByRole(role) {
  if (!role) return [];
  return MENU_ITEMS.filter((item) => item.allowedRoles.includes(role));
}

export function getDefaultPathByRole(role) {
  const menus = getMenusByRole(role);
  return menus[0]?.path || "/dashboard";
}

export function canAccessPath(role, pathname) {
  if (!role) return false;
  const matchedMenu = MENU_ITEMS.find(
    (item) => pathname === item.path || pathname.startsWith(`${item.path}/`),
  );
  if (!matchedMenu) return true;
  return matchedMenu.allowedRoles.includes(role);
}

export function mapWewenangToRole(wewenang) {
  const list = Array.isArray(wewenang) ? wewenang : [wewenang];
  const normalized = list
    .filter(Boolean)
    .map((item) => String(item).trim().toLowerCase());

  if (normalized.some((w) => w.includes("admin"))) return ROLES.ADMIN;
  if (normalized.some((w) => w.includes("kepala") || w.includes("sdm"))) {
    return ROLES.KEPALA_SDM;
  }
  if (
    normalized.some((w) => w.includes("rekruitmen") || w.includes("rekrutmen"))
  ) {
    return ROLES.STAFF_REKRUITMEN;
  }
  if (normalized.some((w) => w.includes("kondite"))) {
    return ROLES.STAFF_KONDITE;
  }

  return null;
}

export function isAdminRole(role) {
  return role === ROLES.ADMIN;
}

export function isAdminUser(userOrRole) {
  if (!userOrRole) return false;
  if (typeof userOrRole === "string") {
    return (
      userOrRole === ROLES.ADMIN ||
      mapWewenangToRole(userOrRole) === ROLES.ADMIN
    );
  }
  const resolvedRole =
    userOrRole.role ||
    mapWewenangToRole(
      userOrRole.wewenang || userOrRole.roles || userOrRole.role_name,
    );
  return resolvedRole === ROLES.ADMIN;
}
