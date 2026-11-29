-- PURPOSE: Add PayrollRecord (monthly payroll / payslip) for HR Management.
-- PRECONDITION: Branch, Employee and User tables exist.
-- POST-CHECK: SHOW TABLES LIKE 'PayrollRecord'; DESCRIBE PayrollRecord;
-- ROLLBACK: DROP TABLE `PayrollRecord`;

CREATE TABLE `PayrollRecord` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `branchId` INTEGER NOT NULL,
    `employeeId` INTEGER NOT NULL,
    `payrollMonth` VARCHAR(7) NOT NULL,
    `basicSalary` DECIMAL(12, 2) NOT NULL,
    `allowances` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `overtimeHours` DECIMAL(6, 2) NOT NULL DEFAULT 0,
    `overtimeRate` DECIMAL(3, 2) NOT NULL DEFAULT 1,
    `overtimePay` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `grossSalary` DECIMAL(12, 2) NOT NULL,
    `deductions` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `netSalary` DECIMAL(12, 2) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'UNPAID',
    `paidAt` DATETIME(3) NULL,
    `paymentMethod` VARCHAR(50) NULL,
    `notes` VARCHAR(500) NULL,
    `createdByUserId` INTEGER NULL,
    `deletedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`),
    UNIQUE INDEX `PayrollRecord_branchId_employeeId_payrollMonth_key`(`branchId`, `employeeId`, `payrollMonth`),
    INDEX `PayrollRecord_branchId_idx`(`branchId`),
    INDEX `PayrollRecord_employeeId_idx`(`employeeId`),
    INDEX `PayrollRecord_payrollMonth_idx`(`payrollMonth`),
    INDEX `PayrollRecord_deletedAt_idx`(`deletedAt`),
    INDEX `PayrollRecord_createdByUserId_idx`(`createdByUserId`),
    CONSTRAINT `PayrollRecord_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `Branch`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `PayrollRecord_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `Employee`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `PayrollRecord_createdByUserId_fkey` FOREIGN KEY (`createdByUserId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
