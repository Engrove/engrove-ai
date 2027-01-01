// Turn text into a key for comparing or looking up words without regard to capitals.
// Two spellings that Unicode calls canonically equivalent get the same key.
export const key = text => text
  .normalize('NFD')       // split letters from their marks first, because some languages lowercase İ differently when joined
  .toLowerCase()
  .replaceAll('ς', 'σ')   // some languages write the word-final sigma when lowercasing, others do not
  .normalize('NFC')       // join again, so the stored key has one form
