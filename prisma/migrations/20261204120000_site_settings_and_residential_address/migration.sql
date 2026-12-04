ALTER TABLE "BookingPersonDetails" ADD COLUMN "residentialAddress" TEXT;

ALTER TABLE "AirportShuttle" ADD COLUMN "name" TEXT;

CREATE TABLE "SiteSettings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "airportTransferEnabled" BOOLEAN NOT NULL DEFAULT true,
    "airportTransferName" TEXT NOT NULL DEFAULT 'Launceston Airport Transfers',
    "airportTransferPrice" DOUBLE PRECISION NOT NULL DEFAULT 30,
    "airportTransferDescription" TEXT NOT NULL DEFAULT 'Launceston Airport pickup and drop-off transfer',
    "airportTransferStartTime" TEXT NOT NULL DEFAULT '08:00',
    "airportTransferEndTime" TEXT NOT NULL DEFAULT '22:00',
    "freeCancellationHours" INTEGER NOT NULL DEFAULT 24,
    "cancellationPolicy" TEXT NOT NULL DEFAULT '',
    "termsAcknowledgement" TEXT NOT NULL DEFAULT 'I acknowledge that I have read, understood and agree to the TasDrive Rentals Terms and Conditions',
    "termsAndConditions" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SiteSettings_pkey" PRIMARY KEY ("id")
);
