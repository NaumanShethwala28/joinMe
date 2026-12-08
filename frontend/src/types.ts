export type Gender = "MALE" | "FEMALE" | "OTHER";
export type GenderPreference = "MALE" | "FEMALE" | "ANY";
export type Category = "FOOD" | "TRAVEL" | "MOVIE" | "OUTDOORS" | "CULTURE" | "SHOPPING" | "OTHER";

export interface Person {
  id: string;
  name: string;
  age?: number;
  city: string;
  avatarUrl?: string;
  verified?: boolean;
  interests?: string[];
  bio?: string;
}

export interface Activity {
  id: string;
  title: string;
  category: Category;
  placeName: string;
  address: string;
  city: string;
  startsAt: string;
  budgetMin?: number;
  budgetMax?: number;
  companionsNeeded: number;
  genderPreference: GenderPreference;
  description: string;
  imageUrl?: string;
  host: Person;
  requests?: { id: string; userId: string; status: string; user?: Person }[];
  joinRequestStatus?: string;
}

export interface JoinRequest {
  id: string;
  userId: string;
  status: string;
  message?: string;
  user: Person;
  activityId: string;
}

export interface ChatMessage {
  id: string;
  content: string;
  createdAt: string;
  sender: { id: string; name: string; avatarUrl?: string };
}

export interface User extends Person {
  email: string;
  gender: Gender;
  genderPreference: GenderPreference;
}
