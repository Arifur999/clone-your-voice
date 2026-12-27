export interface User {
  id: string;
  // Also what the user signs in with.
  name: string;
  // The person who runs the app. Only the owner can add and remove users.
  isOwner: boolean;
  // Set until the user has agreed to the terms, or to their newest version.
  mustAgree?: true;
}

export interface UserSummary {
  id: string;
  name: string;
  status: "active" | "invited" | "expired";
}
