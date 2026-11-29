// The legal feature's one entry point (CODING_STANDARDS.md, "Where code goes"): what routes and
// other features use, named, never `export *`. Files inside import each other by alias path to the
// file, never through here.

export { ChangeLog, LegalContents, legalH3, LegalHeader, LegalLink, legalList, LegalSection } from "@/features/legal/legal/legal";
