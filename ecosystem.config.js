module.exports = {
  apps: [
    {
      name: "oumischool-server",
      cwd: "/mnt/ssd/code/oumnischool/oumischool-server",
      script: "dist/server.js",
      exec_mode: "fork",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "500M",
      env: {
        NODE_ENV: "production",
        PORT: 3000,
      },
      env_development: {
        NODE_ENV: "development",
        PORT: 3000,
      },
    },
    {
      name: "oumischool-server-dev",
      cwd: "/mnt/ssd/code/oumnischool/oumischool-server",
      script: "npm",
      args: "run dev",
      exec_mode: "fork",
      instances: 1,
      autorestart: true,
      watch: false,
      env: {
        NODE_ENV: "development",
        PORT: 3000,
      },
    },
  ],
};
