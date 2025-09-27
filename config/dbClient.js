// import mysql from "mysql2/promise";
// import dotenv from "dotenv";

// dotenv.config();

// const db = await mysql.createConnection({
//   host: process.env.DATABASE_HOST,
//   user: process.env.DATABASE_USERNAME,
//   password: process.env.DATABASE_PASSWORD,
//   database: process.env.DATABASE_NAME,
//   port: process.env.DATABASE_PORT
// });

// config/dbClient.js
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();

// named export
export { db };

// OR if you want default export
// export default db;
