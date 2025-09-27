import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const loadLinks = async (userId) => {
  const links = await prisma.shortLink.findMany({
    where: {
      userId,
    },
  });
  return links;
};

export const getLinkByShortCode = async (shortCode) => {
  const shortLink = await prisma.shortLink.findUnique({
    where: {
      shortCode: shortCode,
    },
  });
  return shortLink;
};

export const insertShortLink = async (shortLink) => {
  const newShortLink = await prisma.shortLink.create({
    data: {
      shortCode: shortLink.shortCode,
      Url: shortLink.Url,
      userId: shortLink.userId,
    },
  });
  return newShortLink;
};

export const updateShortCode = async (shortLink) => {
  const updatedShortLink = await prisma.shortLink.update({
    where: {
      id: Number(shortLink.id),
    },
    data: {
      shortCode: shortLink.shortCode,
      Url: shortLink.url,
    },
  });
  return updatedShortLink;
};

export const findShortLinkById = async (id) => {
  const shortLink = await prisma.shortLink.findUnique({
    where: {
      id: Number(id),
    },
  });
  return shortLink;
};

export const deleteShortLinkByCode = async (id) => {
  const deletedShortLink = await prisma.shortLink.delete({
    where: {
      id: Number(id),
    },
  });
  return deletedShortLink;
};
