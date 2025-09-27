-- AlterTable
ALTER TABLE `shortlink` ADD COLUMN `userId` INTEGER NULL;

-- AddForeignKey
ALTER TABLE `shortLink` ADD CONSTRAINT `shortLink_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
