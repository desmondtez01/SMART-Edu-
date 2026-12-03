/* A login username is separate from the person's email address — the email is
   how the school contacts them, the username is how they sign in. Suggested
   from their name, but the admin can set anything unique. */
export function suggestUsername(firstName, lastName, users) {
  const base = `${firstName || ""}.${lastName || ""}`
    .toLowerCase().trim()
    .replace(/[^a-z0-9.]/g, "")
    .replace(/^\.+|\.+$/g, "");
  if (!base || base === ".") return "";
  const taken = (v) => users.some((u) => (u.username || "").toLowerCase() === v);
  if (!taken(base)) return base;
  for (let i = 2; i < 100; i++) if (!taken(`${base}${i}`)) return `${base}${i}`;
  return base;
}

export function validateUsername(username, users, ignoreId) {
  const v = (username || "").trim().toLowerCase();
  if (!v) return "Set a login username.";
  if (v.length < 3) return "The username must be at least 3 characters.";
  if (/\s/.test(v)) return "The username can't contain spaces.";
  if (!/^[a-z0-9._-]+$/.test(v)) return "Use only letters, numbers, dots, dashes or underscores.";
  if (users.some((u) => u.id !== ignoreId && (u.username || "").toLowerCase() === v)) return "That username is already taken.";
  return "";
}

/* Validates a temporary password an admin has typed. Kept deliberately loose —
   it only has to survive until first login, where the user is forced to replace
   it with one meeting the full strength rules. */
export function validateTempPassword(pw) {
  if (!pw) return "Set a temporary password for their first sign-in.";
  if (pw.length < 6) return "The temporary password must be at least 6 characters.";
  return "";
}

/* Picked from a searchable list rather than typed, so the same nationality is
   never stored three different ways. */
export const NATIONALITIES = [
  "Afghan", "Albanian", "Algerian", "American", "Argentine", "Australian", "Austrian",
  "Bangladeshi", "Belgian", "Bhutanese", "Bolivian", "Brazilian", "British", "Bruneian",
  "Bulgarian", "Burmese", "Cambodian", "Cameroonian", "Canadian", "Chilean", "Chinese",
  "Colombian", "Croatian", "Cuban", "Czech", "Danish", "Dutch", "Ecuadorian", "Egyptian",
  "Emirati", "Estonian", "Ethiopian", "Filipino", "Finnish", "French", "German", "Ghanaian",
  "Greek", "Hong Konger", "Hungarian", "Icelandic", "Indian", "Indonesian", "Iranian",
  "Iraqi", "Irish", "Israeli", "Italian", "Ivorian", "Jamaican", "Japanese", "Jordanian",
  "Kazakh", "Kenyan", "Korean", "Kuwaiti", "Laotian", "Latvian", "Lebanese", "Lithuanian",
  "Macanese", "Malaysian", "Maldivian", "Maltese", "Mexican", "Mongolian", "Moroccan",
  "Nepalese", "New Zealander", "Nigerian", "Norwegian", "Omani", "Pakistani", "Palestinian",
  "Panamanian", "Peruvian", "Polish", "Portuguese", "Qatari", "Romanian", "Russian",
  "Saudi", "Scottish", "Senegalese", "Serbian", "Singaporean", "Slovak", "Slovenian",
  "South African", "Spanish", "Sri Lankan", "Sudanese", "Swedish", "Swiss", "Syrian",
  "Taiwanese", "Tanzanian", "Thai", "Timorese", "Tunisian", "Turkish", "Ugandan",
  "Ukrainian", "Uruguayan", "Uzbek", "Venezuelan", "Vietnamese", "Welsh", "Yemeni",
  "Zambian", "Zimbabwean", "Other",
];

export const GUARDIAN_RELATIONSHIPS = ["Mother", "Father", "Grandparent", "Guardian", "Other"];

/* Self-service account deletion (required by both app stores). Returns the dataset without the
   user and without dangling references, or { error } when the account can't be removed.
   The school's only Manager can't delete themselves — that would orphan the school. */
export function removeAccount(data, userId) {
  const user = data.users.find((u) => u.id === userId);
  if (!user) return { error: "notFound" };
  if (user.role === "manager" && data.users.filter((u) => u.role === "manager").length < 2) return { error: "lastManager" };
  return {
    data: {
      ...data,
      users: data.users.filter((u) => u.id !== userId),
      classes: data.classes.map((c) => (c.homeroomTeacherId === userId ? { ...c, homeroomTeacherId: "" } : c)),
      students: data.students.map((s) => ({ ...s, parentIds: (s.parentIds || []).filter((pid) => pid !== userId) })),
    },
  };
}
