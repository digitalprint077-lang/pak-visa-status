/** Demo visa records — swap for a real API/database later */
const VISA_RECORDS = [
  {
    referenceNumber: "88006315928",
    name: "Khan Anas",
    passportNo: "P07175580",
    passportCountry: "Afghanistan",
    visaCategory: "Tourist/Visit",
    visaSubCategory: "Individual (Less Than 3 Months)",
    applicationType: "Entry",
    stayingFacility: "Multiple Entry – Upto 1 Year",
    visaStartDate: "22 Jun 2026",
    visaEndDate: "21 Dec 2026",
    visaDuration: "60 Day(s)",
    photo: "images/applicant.svg",
  },
];

function findVisaRecord(query) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return null;
  return (
    VISA_RECORDS.find(
      (r) =>
        r.referenceNumber.toLowerCase() === q ||
        r.passportNo.toLowerCase() === q
    ) || null
  );
}
