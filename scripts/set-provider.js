// Switches the Prisma datasource provider between sqlite (dev) and postgresql (production).
// Usage: node scripts/set-provider.js sqlite|postgresql
const fs = require("fs");
const target = process.argv[2];
if (!["sqlite", "postgresql"].includes(target)) {
  console.error("Usage: node scripts/set-provider.js sqlite|postgresql");
  process.exit(1);
}
const file = "prisma/schema.prisma";
let s = fs.readFileSync(file, "utf8");
s = s.replace(/provider\s*=\s*"(sqlite|postgresql)"/, `provider = "${target}"`);
fs.writeFileSync(file, s);
console.log(`Prisma provider set to ${target}`);
