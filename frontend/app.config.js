const fs = require('node:fs');
const path = require('node:path');

// EAS file variables are materialized as paths on the build worker.
// Local config is ignored by Git; exports without Firebase still work in CI.
module.exports = ({ config }) => {
  const localFile = path.join(__dirname, 'google-services.json');
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON || (fs.existsSync(localFile) ? localFile : undefined);
  return {
    ...config,
    android: {
      ...config.android,
      ...(googleServicesFile ? { googleServicesFile } : {}),
    },
  };
};
