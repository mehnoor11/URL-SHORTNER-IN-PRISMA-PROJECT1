import argon2 from 'argon2';

//import bcrypt from "bcryptjs";

async function hashPassword(password) {
  return argon2.hash(password);
}

async function verifyPassword(password, hashedPassword) {
  // return argon2.compare(password, hashedPassword);
  return argon2.verify(hashedPassword, password);
}

const Password1 = Array.from({ length: 75 }).fill('x').join('');
const Password2 = Array.from({ length: 75 }).fill('y').join('') + Math.random();

console.log({ Password1, Password2 });

const hashedPassword1 = await hashPassword(Password1);
const hashedPassword2 = await hashPassword(Password2);

console.log('1-1', await verifyPassword(Password1, hashedPassword1));
console.log('2-1', await verifyPassword(Password2, hashedPassword1));
console.log('2-2', await verifyPassword(Password2, hashedPassword2));
console.log('1-2', await verifyPassword(Password1, hashedPassword2));
