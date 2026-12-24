// Required by the specs that load tasks.js or targets.js directly. CHT gives tasks/targets a global `cht` object
// (cht.v1.hasPermissions etc). This stub answers from base_settings.json for the
// roles set with setRoles(); default is a nurse.
const { baseSettings } = require('./config');

let currentRoles = ['nurse'];

global.cht = {
  v1: {
    hasPermissions: (permissions, userRoles = currentRoles) => {
      const wanted = Array.isArray(permissions) ? permissions : [permissions];
      return wanted.every(p => (baseSettings.permissions[p] || []).some(role => userRoles.includes(role)));
    },
    hasAnyPermission: (groups, userRoles = currentRoles) => groups.some(g => global.cht.v1.hasPermissions(g, userRoles)),
  },
};

module.exports = {
  setRoles: (roles) => { currentRoles = roles; },
  resetRoles: () => { currentRoles = ['nurse']; },
};
