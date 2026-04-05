-- AlterTable
ALTER TABLE "DeliveryStop" ADD COLUMN "skipNote" TEXT;

-- Migrate existing freeform skipReason data into skipNote,
-- then set skipReason to 'OTHER' for any stop that had a reason.
UPDATE "DeliveryStop"
SET "skipNote" = "skipReason",
    "skipReason" = 'OTHER'
WHERE "skipReason" IS NOT NULL;
