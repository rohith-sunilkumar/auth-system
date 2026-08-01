import { RBAC } from '../modules/authorization/RBAC.js';

export const authorizeRoles = (...allowedRoles) => {
  return RBAC.authorize(...allowedRoles);
};
