-- CreateTable
CREATE TABLE "GpaSemester" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "studyYear" INTEGER NOT NULL,
    "semester" INTEGER NOT NULL,
    "entries" JSONB NOT NULL,
    "gpa" DOUBLE PRECISION,
    "totalCredits" DOUBLE PRECISION NOT NULL,
    "earnedCredits" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GpaSemester_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GpaSemester_userId_studyYear_semester_key" ON "GpaSemester"("userId", "studyYear", "semester");

-- AddForeignKey
ALTER TABLE "GpaSemester" ADD CONSTRAINT "GpaSemester_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
