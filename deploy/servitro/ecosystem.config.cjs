module.exports = {
  apps: [
    {
      name: "hearthcroft-api",
      script: "apps/api/dist/index.js",
      cwd: "/var/www/hearthcroft",
      node_args: "--env-file=/var/www/hearthcroft/.env.production",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      max_memory_restart: "512M",
    },
  ],
};
